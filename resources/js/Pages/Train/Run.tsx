import React, { useEffect, useRef, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import {
    ArrowLeft,
    Camera,
    Download,
    MapPin,
    Navigation,
    Pause,
    Play,
    Square,
    Trash2,
    X,
} from 'lucide-react';
import { AppLayout } from '@/layouts/AppLayout';
import { LiveRunMap } from '@/components/LiveRunMap';
import { RouteThumbSvg } from '@/components/RouteThumbSvg';
import { downloadRunCardPng, formatDuration, formatPace, type GpsPoint } from '@/lib/runCard';
import { cardVariants, EASE_ASCEND, pageVariants, slideHorizontalVariants, SPRING_SHEET, SPRING_SNAPPY, TACTILE_TAP } from '@/lib/motion';
import type { SharedProps } from '@/types/ascend';

interface RunRecord {
    id: number;
    title: string;
    activity_type: 'run' | 'walk' | 'cycle' | 'trail';
    started_at: string;
    distance_km: number;
    duration_seconds: number;
    avg_pace_sec_per_km: number;
    calories: number;
    elevation_gain_m: number;
    route_points: GpsPoint[];
    splits: { km: number; pace_sec: number }[];
    photo_url: string | null;
}

interface Props {
    runs: RunRecord[];
    stats: {
        total_runs: number;
        total_km: number;
        total_kcal: number;
    };
}

function haversineKm(a: GpsPoint, b: GpsPoint): number {
    const R = 6371;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const sinLat = Math.sin(dLat / 2);
    const sinLng = Math.sin(dLng / 2);
    const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function RunTrackerContent({ runs, stats }: Props) {
    const { props } = usePage<SharedProps>();
    const weightKg = props.profile?.current_weight_kg ?? 75;

    const [mode, setMode] = useState<'gps' | 'manual' | 'history'>('gps');
    const [modeDir, setModeDir] = useState(1);

    const switchRunMode = (next: 'gps' | 'manual' | 'history') => {
        const order = { gps: 0, manual: 1, history: 2 };
        setModeDir(order[next] >= order[mode] ? 1 : -1);
        setMode(next);
    };
    const [activityType, setActivityType] = useState<'run' | 'walk' | 'cycle' | 'trail'>('run');
    const [trackingState, setTrackingState] = useState<'idle' | 'running' | 'paused'>('idle');

    // Live GPS Telemetry
    const [points, setPoints] = useState<GpsPoint[]>([]);
    const [currentPos, setCurrentPos] = useState<GpsPoint | null>(null);
    const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
    const [gpsError, setGpsError] = useState<string | null>(null);
    const [distanceKm, setDistanceKm] = useState(0);
    const [durationSec, setDurationSec] = useState(0);
    const [elevationGainM, setElevationGainM] = useState(0);
    const [splits, setSplits] = useState<{ km: number; pace_sec: number }[]>([]);
    const [startedAtIso, setStartedAtIso] = useState<string | null>(null);

    // Finish & Discard sheets
    const [showFinish, setShowFinish] = useState(false);
    const [showDiscard, setShowDiscard] = useState(false);
    const [runTitle, setRunTitle] = useState('Morning Run');
    const [runNotes, setRunNotes] = useState('');
    const [photoFile, setPhotoFile] = useState<File | null>(null);
    const [photoPreview, setPhotoPreview] = useState<string | null>(null);
    const [savingRun, setSavingRun] = useState(false);
    const [inspectRun, setInspectRun] = useState<RunRecord | null>(null);

    const watchIdRef = useRef<number | null>(null);
    const lastSplitSecRef = useRef(0);
    const lastSplitKmRef = useRef(0);
    const pointsRef = useRef<GpsPoint[]>([]);
    const durationRef = useRef(0);
    const photoInputRef = useRef<HTMLInputElement | null>(null);

    const manualForm = useForm({
        title: 'Treadmill / Outdoor Run',
        activity_type: 'run' as 'run' | 'walk' | 'cycle' | 'trail',
        distance_km: 5.0,
        duration_minutes: 28,
        elevation_gain_m: 0,
        notes: '',
    });

    // Acquire initial user position on mount so map centers immediately
    useEffect(() => {
        if (!navigator.geolocation) {
            setGpsError('Geolocation is not supported on this browser.');
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setCurrentPos({
                    lat: pos.coords.latitude,
                    lng: pos.coords.longitude,
                    alt: pos.coords.altitude,
                    ts: pos.timestamp,
                });
                setGpsAccuracy(Math.round(pos.coords.accuracy));
                setGpsError(null);
            },
            () => {
                setGpsError('Allow location access to trace your live GPS route (or use Manual Log).');
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    }, []);

    // Timer ticker when running
    useEffect(() => {
        if (trackingState !== 'running') return;
        const id = window.setInterval(() => {
            setDurationSec((s) => {
                durationRef.current = s + 1;
                return s + 1;
            });
        }, 1000);
        return () => window.clearInterval(id);
    }, [trackingState]);

    // GPS watchPosition when running
    useEffect(() => {
        if (trackingState !== 'running' || !navigator.geolocation) {
            if (watchIdRef.current !== null) {
                navigator.geolocation.clearWatch(watchIdRef.current);
                watchIdRef.current = null;
            }
            return;
        }

        watchIdRef.current = navigator.geolocation.watchPosition(
            (pos) => {
                const acc = pos.coords.accuracy;
                setGpsAccuracy(Math.round(acc));
                setGpsError(null);

                // Filter out noisy GPS jumps (> 40m inaccuracy)
                if (acc > 40) return;

                const nextPt: GpsPoint = {
                    lat: pos.coords.latitude,
                    lng: pos.coords.longitude,
                    alt: pos.coords.altitude,
                    ts: pos.timestamp,
                };
                setCurrentPos(nextPt);

                const prevPts = pointsRef.current;
                const lastPt = prevPts[prevPts.length - 1];

                if (!lastPt) {
                    pointsRef.current = [nextPt];
                    setPoints([nextPt]);
                    return;
                }

                const deltaKm = haversineKm(lastPt, nextPt);
                // Ignore micro-jitter (< 4 meters) or impossible GPS teleports (> 150m in 1 tick)
                if (deltaKm < 0.004 || deltaKm > 0.15) return;

                const updatedPts = [...prevPts, nextPt];
                pointsRef.current = updatedPts;
                setPoints(updatedPts);

                // Elevation gain
                if (
                    typeof nextPt.alt === 'number' &&
                    typeof lastPt.alt === 'number' &&
                    nextPt.alt - lastPt.alt > 0.8
                ) {
                    setElevationGainM((e) => e + Math.round(nextPt.alt! - lastPt.alt!));
                }

                setDistanceKm((prevDist) => {
                    const nextDist = prevDist + deltaKm;
                    const completedKm = Math.floor(nextDist);
                    if (completedKm > lastSplitKmRef.current) {
                        const splitTime = durationRef.current - lastSplitSecRef.current;
                        lastSplitKmRef.current = completedKm;
                        lastSplitSecRef.current = durationRef.current;
                        setSplits((sp) => [...sp, { km: completedKm, pace_sec: splitTime }]);
                    }
                    return nextDist;
                });
            },
            (err) => {
                setGpsError(err.message || 'Unable to read GPS signal.');
            },
            { enableHighAccuracy: true, maximumAge: 1500, timeout: 10000 }
        );

        return () => {
            if (watchIdRef.current !== null) {
                navigator.geolocation.clearWatch(watchIdRef.current);
                watchIdRef.current = null;
            }
        };
    }, [trackingState]);

    const startRun = () => {
        const hour = new Date().getHours();
        const label =
            hour < 11 ? 'Morning' : hour < 16 ? 'Afternoon' : 'Evening';
        const typeLabel = activityType.charAt(0).toUpperCase() + activityType.slice(1);
        setRunTitle(`${label} ${typeLabel}`);
        setStartedAtIso(new Date().toISOString());
        if (currentPos && pointsRef.current.length === 0) {
            pointsRef.current = [currentPos];
            setPoints([currentPos]);
        }
        setTrackingState('running');
    };

    const resetSession = () => {
        setTrackingState('idle');
        pointsRef.current = [];
        durationRef.current = 0;
        lastSplitKmRef.current = 0;
        lastSplitSecRef.current = 0;
        setPoints([]);
        setDistanceKm(0);
        setDurationSec(0);
        setElevationGainM(0);
        setSplits([]);
        setPhotoFile(null);
        setPhotoPreview(null);
        setShowDiscard(false);
        setShowFinish(false);
    };

    /**
     * Local Dev Simulator so the live route polyline, pace, splits & Proof Card can be tested on desktop.
     */
    const simulateDemoRoute = () => {
        const baseLat = currentPos?.lat ?? -6.2185;
        const baseLng = currentPos?.lng ?? 106.8025;
        const loop: GpsPoint[] = [];
        const steps = 36;
        for (let i = 0; i <= steps; i++) {
            const angle = (i / steps) * Math.PI * 2;
            loop.push({
                lat: baseLat + Math.sin(angle) * 0.0024 + Math.sin(angle * 2) * 0.0004,
                lng: baseLng + Math.cos(angle) * 0.0028,
                ts: Date.now() - (steps - i) * 12000,
            });
        }
        let dist = 0;
        for (let i = 1; i < loop.length; i++) dist += haversineKm(loop[i - 1], loop[i]);
        pointsRef.current = loop;
        setPoints(loop);
        setCurrentPos(loop[loop.length - 1]);
        setDistanceKm(dist);
        setDurationSec(Math.round(dist * 320));
        durationRef.current = Math.round(dist * 320);
        setElevationGainM(18);
        setSplits([{ km: 1, pace_sec: 318 }]);
        setTrackingState('paused');
        setStartedAtIso(new Date(Date.now() - Math.round(dist * 320) * 1000).toISOString());
        setRunTitle('Demo Tempo Loop');
    };

    const avgPaceSec = distanceKm > 0.01 ? Math.round(durationSec / distanceKm) : 0;
    const kcalFactor = { walk: 0.72, cycle: 0.45, trail: 1.15, run: 1.036 }[activityType];
    const estCalories = Math.round(weightKg * distanceKm * kcalFactor);

    const saveGpsRun = () => {
        if (distanceKm < 0.01 || savingRun) return;
        setSavingRun(true);
        router.post(
            '/train/run',
            {
                title: runTitle || 'Ascend Run',
                activity_type: activityType,
                started_at: startedAtIso,
                distance_km: Number(distanceKm.toFixed(3)),
                duration_seconds: Math.max(10, durationSec),
                elevation_gain_m: elevationGainM,
                route_points: points,
                splits,
                notes: runNotes || null,
                photo: photoFile,
            },
            {
                forceFormData: true,
                onFinish: () => setSavingRun(false),
                onSuccess: () => {
                    resetSession();
                    setMode('history');
                },
            }
        );
    };

    const submitManual = (e: React.FormEvent) => {
        e.preventDefault();
        router.post(
            '/train/run',
            {
                title: manualForm.data.title,
                activity_type: manualForm.data.activity_type,
                distance_km: manualForm.data.distance_km,
                duration_seconds: Math.max(60, Math.round(manualForm.data.duration_minutes * 60)),
                elevation_gain_m: manualForm.data.elevation_gain_m,
                notes: manualForm.data.notes || null,
            },
            {
                onSuccess: () => {
                    manualForm.reset();
                    setMode('history');
                },
            }
        );
    };

    return (
        <motion.div variants={pageVariants} initial="initial" animate="animate" className="space-y-4 pb-8">
            {/* Header */}
            <motion.header variants={cardVariants} className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-2.5">
                    <Link
                        href="/train"
                        aria-label="Back to Train"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#27272A] bg-[#111114] text-[#A1A1AA] hover:text-[#FAFAFA]"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </Link>
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-[#FAFAFA]">Run Tracker</h1>
                        <p className="font-mono text-[10px] text-[#71717A]">
                            Built-in GPS Route · {stats.total_km} km logged
                        </p>
                    </div>
                </div>

                {/* Live GPS Accuracy Pill */}
                <div className="flex items-center gap-1.5 rounded-full border border-[#27272A] bg-[#111114] px-3 py-1.5 font-mono text-[10px]">
                    <span
                        className={`h-2 w-2 rounded-full ${
                            gpsAccuracy !== null && gpsAccuracy <= 25
                                ? 'bg-[#22C55E]'
                                : gpsError
                                  ? 'bg-[#F59E0B]'
                                  : 'animate-pulse bg-[#A1A1AA]'
                        }`}
                    />
                    <span className="text-[#D4D4D8] tabular-nums">
                        {gpsAccuracy !== null ? `GPS ±${gpsAccuracy}m` : 'GPS'}
                    </span>
                </div>
            </motion.header>

            {/* Sub-mode Switcher */}
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#27272A] bg-[#111114] p-1">
                {(
                    [
                        ['gps', 'Live GPS'],
                        ['manual', 'Manual Log'],
                        ['history', `History (${runs.length})`],
                    ] as const
                ).map(([k, label]) => (
                    <button
                        key={k}
                        onClick={() => switchRunMode(k)}
                        className={`relative h-9 cursor-pointer rounded-lg font-mono text-[11px] font-semibold transition-colors ${
                            mode === k ? 'text-[#09090B]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                        }`}
                    >
                        {mode === k && (
                            <motion.span
                                layoutId="run-mode-pill"
                                transition={SPRING_SNAPPY}
                                className="absolute inset-0 rounded-lg bg-[#FAFAFA]"
                            />
                        )}
                        <span className="relative z-10">{label}</span>
                    </button>
                ))}
            </div>

            <AnimatePresence mode="wait" custom={modeDir}>
                {/* ========================================================= */}
                {/* MODE 1: LIVE GPS TRACKER                                  */}
                {/* ========================================================= */}
                {mode === 'gps' && (
                    <motion.div
                        key="run-gps"
                        custom={modeDir}
                        variants={slideHorizontalVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        className="space-y-3.5"
                    >
                        {/* Dark Street Map with Live GPS Route Polyline */}
                        <LiveRunMap
                            points={points}
                            currentPosition={currentPos}
                            followUser={trackingState === 'running'}
                        />

                        {gpsError && (
                            <div className="rounded-xl border border-[#F59E0B]/40 bg-[#2A1F0B] px-3.5 py-2 text-xs text-[#FCD34D]">
                                {gpsError}
                            </div>
                        )}

                        {/* Activity Type Pills (locked while active) with spring pill */}
                        {trackingState === 'idle' && (
                            <div className="grid grid-cols-4 gap-1 rounded-2xl border border-[#27272A] bg-[#111114] p-1">
                                {(['run', 'walk', 'cycle', 'trail'] as const).map((t) => (
                                    <button
                                        key={t}
                                        type="button"
                                        onClick={() => setActivityType(t)}
                                        className={`relative h-8 cursor-pointer rounded-xl font-mono text-[10.5px] font-semibold uppercase transition-colors ${
                                            activityType === t ? 'text-[#FAFAFA]' : 'text-[#71717A] hover:text-[#D4D4D8]'
                                        }`}
                                    >
                                        {activityType === t && (
                                            <motion.span
                                                layoutId="run-activity-pill"
                                                transition={SPRING_SNAPPY}
                                                className="absolute inset-0 rounded-xl border border-[#FAFAFA]/80 bg-[#18181B]"
                                            />
                                        )}
                                        <span className="relative z-10">{t}</span>
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* Hero Telemetry Panel */}
                        <section className="rounded-[22px] border border-[#27272A] bg-[#111114] p-5">
                            <div className="text-center">
                                <div className="font-mono text-[10px] font-semibold tracking-widest text-[#71717A]">
                                    DISTANCE
                                </div>
                                <div className="mt-1 font-mono text-5xl font-bold tracking-tight text-[#FAFAFA] tabular-nums">
                                    {distanceKm.toFixed(2)}
                                    <span className="ml-1.5 text-lg font-normal text-[#A1A1AA]">km</span>
                                </div>
                            </div>

                            <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[#27272A] pt-4 text-center">
                                <div>
                                    <div className="font-mono text-[9px] text-[#71717A]">DURATION</div>
                                    <div className="mt-0.5 font-mono text-base font-bold text-[#FAFAFA] tabular-nums">
                                        {formatDuration(durationSec)}
                                    </div>
                                </div>
                                <div>
                                    <div className="font-mono text-[9px] text-[#71717A]">AVG PACE</div>
                                    <div className="mt-0.5 font-mono text-base font-bold text-[#FAFAFA] tabular-nums">
                                        {formatPace(avgPaceSec)}
                                        <span className="text-[10px] font-normal text-[#71717A]"> /km</span>
                                    </div>
                                </div>
                                <div>
                                    <div className="font-mono text-[9px] text-[#71717A]">EST. KCAL</div>
                                    <div className="mt-0.5 font-mono text-base font-bold text-[#22C55E] tabular-nums">
                                        {estCalories}
                                    </div>
                                </div>
                            </div>

                            {splits.length > 0 && (
                                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#27272A] pt-3">
                                    {splits.map((sp) => (
                                        <span
                                            key={sp.km}
                                            className="rounded-md bg-[#18181B] px-2 py-1 font-mono text-[10px] text-[#D4D4D8] tabular-nums"
                                        >
                                            KM {sp.km}: {formatPace(sp.pace_sec)}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </section>

                        {/* Primary Run Controls */}
                        {trackingState === 'idle' ? (
                            <div className="space-y-2.5">
                                <motion.button
                                    whileTap={TACTILE_TAP}
                                    onClick={startRun}
                                    className="flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#FAFAFA] text-sm font-semibold text-[#09090B]"
                                >
                                    <Navigation className="h-4 w-4 fill-current" />
                                    Start GPS {activityType.charAt(0).toUpperCase() + activityType.slice(1)}
                                </motion.button>

                                {props.appMeta.isLocal && (
                                    <button
                                        type="button"
                                        onClick={simulateDemoRoute}
                                        className="flex h-10 w-full cursor-pointer items-center justify-center rounded-xl border border-dashed border-[#3F3F46] font-mono text-[10.5px] text-[#A1A1AA] hover:border-[#FAFAFA] hover:text-[#FAFAFA]"
                                    >
                                        Simulate 1.5 km GPS Route (Desktop Test)
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div className="flex gap-2.5">
                                <motion.button
                                    whileTap={TACTILE_TAP}
                                    onClick={() =>
                                        setTrackingState(trackingState === 'running' ? 'paused' : 'running')
                                    }
                                    className="flex h-13 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#3F3F46] bg-[#18181B] text-sm font-semibold text-[#FAFAFA]"
                                >
                                    {trackingState === 'running' ? (
                                        <>
                                            <Pause className="h-4 w-4" /> Pause
                                        </>
                                    ) : (
                                        <>
                                            <Play className="h-4 w-4 fill-current" /> Resume
                                        </>
                                    )}
                                </motion.button>

                                <motion.button
                                    whileTap={TACTILE_TAP}
                                    onClick={() => {
                                        setTrackingState('paused');
                                        setShowFinish(true);
                                    }}
                                    className="flex h-13 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#22C55E] text-sm font-semibold text-[#09090B]"
                                >
                                    <Square className="h-4 w-4 fill-current" /> Finish
                                </motion.button>

                                <motion.button
                                    whileTap={TACTILE_TAP}
                                    onClick={() => setShowDiscard(true)}
                                    className="flex h-13 cursor-pointer items-center justify-center rounded-2xl border border-[#EF4444]/40 bg-[#2A1113] px-4 font-mono text-xs font-semibold text-[#FCA5A5]"
                                >
                                    Cancel
                                </motion.button>
                            </div>
                        )}
                    </motion.div>
                )}

                {/* ========================================================= */}
                {/* MODE 2: MANUAL RUN LOG (Treadmill / Indoor)               */}
                {/* ========================================================= */}
                {mode === 'manual' && (
                    <motion.form
                        key="run-manual"
                        custom={modeDir}
                        variants={slideHorizontalVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        onSubmit={submitManual}
                        className="space-y-3.5 rounded-2xl border border-[#27272A] bg-[#111114] p-5"
                    >
                        <div className="font-mono text-[10px] font-semibold tracking-widest text-[#A1A1AA]">
                            MANUAL CARDIO / TREADMILL LOG
                        </div>

                        <input
                            type="text"
                            required
                            value={manualForm.data.title}
                            onChange={(e) => manualForm.setData('title', e.target.value)}
                            placeholder="Session title (e.g. Easy 5K Treadmill)"
                            className="h-11 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 text-sm text-[#FAFAFA]"
                        />

                        <div className="grid grid-cols-4 gap-1.5">
                            {(['run', 'walk', 'cycle', 'trail'] as const).map((t) => (
                                <button
                                    key={t}
                                    type="button"
                                    onClick={() => manualForm.setData('activity_type', t)}
                                    className={`h-9 cursor-pointer rounded-xl border font-mono text-[10px] font-semibold uppercase ${
                                        manualForm.data.activity_type === t
                                            ? 'border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B]'
                                            : 'border-[#27272A] bg-[#09090B] text-[#A1A1AA]'
                                    }`}
                                >
                                    {t}
                                </button>
                            ))}
                        </div>

                        <div className="grid grid-cols-3 gap-2.5">
                            <label className="rounded-xl border border-[#27272A] bg-[#09090B] p-3">
                                <span className="block font-mono text-[8.5px] text-[#71717A]">DISTANCE (KM)</span>
                                <input
                                    type="number"
                                    step="0.01"
                                    required
                                    value={manualForm.data.distance_km}
                                    onChange={(e) =>
                                        manualForm.setData('distance_km', parseFloat(e.target.value) || 0)
                                    }
                                    className="mt-1 w-full bg-transparent font-mono text-lg font-bold text-[#FAFAFA] focus:outline-none"
                                />
                            </label>
                            <label className="rounded-xl border border-[#27272A] bg-[#09090B] p-3">
                                <span className="block font-mono text-[8.5px] text-[#71717A]">DURATION (MIN)</span>
                                <input
                                    type="number"
                                    step="0.5"
                                    required
                                    value={manualForm.data.duration_minutes}
                                    onChange={(e) =>
                                        manualForm.setData('duration_minutes', parseFloat(e.target.value) || 0)
                                    }
                                    className="mt-1 w-full bg-transparent font-mono text-lg font-bold text-[#FAFAFA] focus:outline-none"
                                />
                            </label>
                            <label className="rounded-xl border border-[#27272A] bg-[#09090B] p-3">
                                <span className="block font-mono text-[8.5px] text-[#71717A]">ELEV (+M)</span>
                                <input
                                    type="number"
                                    value={manualForm.data.elevation_gain_m}
                                    onChange={(e) =>
                                        manualForm.setData('elevation_gain_m', parseInt(e.target.value, 10) || 0)
                                    }
                                    className="mt-1 w-full bg-transparent font-mono text-lg font-bold text-[#FAFAFA] focus:outline-none"
                                />
                            </label>
                        </div>

                        <div className="flex items-center justify-between rounded-xl bg-[#18181B] px-3.5 py-2.5 font-mono text-xs text-[#D4D4D8]">
                            <span>
                                Pace:{' '}
                                {manualForm.data.distance_km > 0
                                    ? formatPace((manualForm.data.duration_minutes * 60) / manualForm.data.distance_km)
                                    : '--:--'}{' '}
                                /km
                            </span>
                            <span className="text-[#22C55E]">
                                ~{Math.round(weightKg * manualForm.data.distance_km * 1.036)} kcal
                            </span>
                        </div>

                        <motion.button
                            whileTap={TACTILE_TAP}
                            type="submit"
                            className="h-12 w-full cursor-pointer rounded-xl bg-[#FAFAFA] text-sm font-semibold text-[#09090B]"
                        >
                            Save Run Session
                        </motion.button>
                    </motion.form>
                )}

                {/* ========================================================= */}
                {/* MODE 3: RUN HISTORY + ROUTE THUMBNAILS                    */}
                {/* ========================================================= */}
                {mode === 'history' && (
                    <motion.div
                        key="run-history"
                        custom={modeDir}
                        variants={slideHorizontalVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        className="space-y-2.5"
                    >
                        {runs.length === 0 ? (
                            <div className="rounded-2xl border border-[#27272A] bg-[#111114] p-6 text-center text-xs text-[#71717A]">
                                No runs logged yet. Tap <strong>Live GPS</strong> to record your first route!
                            </div>
                        ) : (
                            runs.map((r) => (
                                <div
                                    key={r.id}
                                    className="flex items-center gap-3 rounded-2xl border border-[#27272A] bg-[#111114] p-3.5"
                                >
                                    <button
                                        type="button"
                                        onClick={() => setInspectRun(r)}
                                        className="cursor-pointer"
                                        aria-label={`Inspect ${r.title}`}
                                    >
                                        <RouteThumbSvg points={r.route_points || []} size={56} />
                                    </button>
                                    <div
                                        onClick={() => setInspectRun(r)}
                                        className="min-w-0 flex-1 cursor-pointer"
                                    >
                                        <div className="flex items-center gap-1.5">
                                            <span className="truncate text-sm font-semibold text-[#FAFAFA]">
                                                {r.title}
                                            </span>
                                            <span className="rounded bg-[#18181B] px-1.5 py-0.5 font-mono text-[8.5px] text-[#A1A1AA] uppercase">
                                                {r.activity_type}
                                            </span>
                                        </div>
                                        <div className="mt-1 font-mono text-[11px] text-[#D4D4D8] tabular-nums">
                                            {r.distance_km.toFixed(2)} km · {formatPace(r.avg_pace_sec_per_km)} /km ·{' '}
                                            {formatDuration(r.duration_seconds)}
                                        </div>
                                        <div className="mt-0.5 font-mono text-[9.5px] text-[#71717A]">
                                            {new Date(r.started_at).toLocaleDateString('en-US', {
                                                weekday: 'short',
                                                month: 'short',
                                                day: 'numeric',
                                            })}{' '}
                                            · {r.calories} kcal · +{r.elevation_gain_m}m
                                        </div>
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                downloadRunCardPng({
                                                    title: r.title,
                                                    activityType: r.activity_type,
                                                    distanceKm: r.distance_km,
                                                    durationSeconds: r.duration_seconds,
                                                    avgPaceSec: r.avg_pace_sec_per_km,
                                                    calories: r.calories,
                                                    elevationGainM: r.elevation_gain_m,
                                                    routePoints: r.route_points || [],
                                                    photoUrl: r.photo_url,
                                                })
                                            }
                                            aria-label="Download Run Card PNG"
                                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#27272A] bg-[#09090B] text-[#A1A1AA] hover:text-[#FAFAFA]"
                                        >
                                            <Download className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.delete(`/train/run/${r.id}`, { preserveScroll: true })
                                            }
                                            aria-label="Delete run"
                                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#27272A] bg-[#09090B] text-[#52525B] hover:text-[#EF4444]"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Finish Run Modal (Save + Download Strava-Style PNG Card) */}
            <AnimatePresence>
                {showFinish && (
                    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setShowFinish(false)}
                            className="fixed inset-0 bg-black/80 backdrop-blur-xs"
                        />
                        <motion.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={SPRING_SHEET}
                            className="safe-bottom relative z-10 max-h-[88dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-[26px] border-t border-[#3F3F46] bg-[#111114] p-5 sm:rounded-[26px] sm:border"
                        >
                            <div className="flex items-center justify-between">
                                <h2 className="text-lg font-bold text-[#FAFAFA]">Finish Run</h2>
                                <button onClick={() => setShowFinish(false)} className="cursor-pointer text-[#A1A1AA]">
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            <input
                                type="text"
                                value={runTitle}
                                onChange={(e) => setRunTitle(e.target.value)}
                                placeholder="Run title"
                                className="h-11 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 text-sm text-[#FAFAFA]"
                            />

                            <div className="grid grid-cols-3 gap-2 text-center">
                                {[
                                    ['DISTANCE', `${distanceKm.toFixed(2)} km`],
                                    ['PACE', `${formatPace(avgPaceSec)} /km`],
                                    ['CALORIES', `${estCalories} kcal`],
                                ].map(([k, v]) => (
                                    <div key={k} className="rounded-xl bg-[#09090B] p-2.5">
                                        <div className="font-mono text-[8.5px] text-[#71717A]">{k}</div>
                                        <div className="mt-0.5 font-mono text-sm font-bold text-[#FAFAFA]">{v}</div>
                                    </div>
                                ))}
                            </div>

                            <div className="flex items-center justify-between rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 py-2.5">
                                <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
                                    <Camera className="h-4 w-4" />
                                    <span>{photoFile ? photoFile.name : 'Add optional Run Proof Photo'}</span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => photoInputRef.current?.click()}
                                    className="cursor-pointer font-mono text-[11px] font-semibold text-[#FAFAFA]"
                                >
                                    Choose
                                </button>
                                <input
                                    ref={photoInputRef}
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                        const f = e.target.files?.[0];
                                        if (f) {
                                            setPhotoFile(f);
                                            setPhotoPreview(URL.createObjectURL(f));
                                        }
                                    }}
                                />
                            </div>

                            <input
                                type="text"
                                value={runNotes}
                                onChange={(e) => setRunNotes(e.target.value)}
                                placeholder="Notes (optional)"
                                className="h-10 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 text-xs text-[#FAFAFA]"
                            />

                            <div className="flex gap-2.5">
                                <button
                                    type="button"
                                    onClick={() =>
                                        downloadRunCardPng({
                                            title: runTitle,
                                            activityType,
                                            distanceKm,
                                            durationSeconds: Math.max(10, durationSec),
                                            avgPaceSec,
                                            calories: estCalories,
                                            elevationGainM,
                                            routePoints: points,
                                            photoUrl: photoPreview,
                                        })
                                    }
                                    className="inline-flex h-12 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#27272A] bg-[#18181B] text-xs font-semibold text-[#FAFAFA]"
                                >
                                    <Download className="h-3.5 w-3.5" />
                                    Save Card PNG
                                </button>
                                <motion.button
                                    whileTap={TACTILE_TAP}
                                    type="button"
                                    disabled={savingRun || distanceKm < 0.01}
                                    onClick={saveGpsRun}
                                    className="h-12 flex-1 cursor-pointer rounded-xl bg-[#FAFAFA] text-xs font-semibold text-[#09090B] disabled:opacity-40"
                                >
                                    {savingRun ? 'Saving...' : 'Save Run'}
                                </motion.button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Discard Run Confirmation */}
            <AnimatePresence>
                {showDiscard && (
                    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setShowDiscard(false)}
                            className="fixed inset-0 bg-black/80 backdrop-blur-xs"
                        />
                        <motion.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={SPRING_SHEET}
                            className="safe-bottom relative z-10 w-full max-w-sm space-y-4 rounded-t-[26px] border-t border-[#3F3F46] bg-[#111114] p-5 sm:rounded-[26px] sm:border"
                        >
                            <div>
                                <div className="font-mono text-[10px] font-semibold tracking-widest text-[#EF4444]">
                                    DISCARD RUN
                                </div>
                                <h3 className="mt-1 text-lg font-semibold text-[#FAFAFA]">Cancel this run?</h3>
                                <p className="mt-1 text-xs text-[#A1A1AA]">
                                    Recorded GPS route and distance will be cleared.
                                </p>
                            </div>
                            <div className="flex gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setShowDiscard(false)}
                                    className="h-11 flex-1 cursor-pointer rounded-xl border border-[#27272A] bg-[#18181B] text-xs font-semibold text-[#FAFAFA]"
                                >
                                    Keep Going
                                </button>
                                <button
                                    type="button"
                                    onClick={resetSession}
                                    className="h-11 flex-1 cursor-pointer rounded-xl bg-[#EF4444] text-xs font-semibold text-white"
                                >
                                    Discard
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Route Inspector Modal for Past Runs */}
            <AnimatePresence>
                {inspectRun && (
                    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setInspectRun(null)}
                            className="fixed inset-0 bg-black/80 backdrop-blur-xs"
                        />
                        <motion.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={SPRING_SHEET}
                            className="safe-bottom relative z-10 w-full max-w-md space-y-3 rounded-t-[26px] border-t border-[#3F3F46] bg-[#111114] p-5 sm:rounded-[26px] sm:border"
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <MapPin className="h-4 w-4 text-[#22C55E]" />
                                    <h3 className="text-base font-semibold text-[#FAFAFA]">{inspectRun.title}</h3>
                                </div>
                                <button onClick={() => setInspectRun(null)} className="cursor-pointer text-[#A1A1AA]">
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            <LiveRunMap
                                points={inspectRun.route_points || []}
                                currentPosition={null}
                                followUser={false}
                                heightClass="h-60"
                            />

                            <div className="grid grid-cols-3 gap-2 text-center font-mono">
                                <div className="rounded-xl bg-[#09090B] p-2.5">
                                    <div className="text-[8.5px] text-[#71717A]">DISTANCE</div>
                                    <div className="text-sm font-bold text-[#FAFAFA]">
                                        {inspectRun.distance_km.toFixed(2)} km
                                    </div>
                                </div>
                                <div className="rounded-xl bg-[#09090B] p-2.5">
                                    <div className="text-[8.5px] text-[#71717A]">AVG PACE</div>
                                    <div className="text-sm font-bold text-[#FAFAFA]">
                                        {formatPace(inspectRun.avg_pace_sec_per_km)} /km
                                    </div>
                                </div>
                                <div className="rounded-xl bg-[#09090B] p-2.5">
                                    <div className="text-[8.5px] text-[#71717A]">CALORIES</div>
                                    <div className="text-sm font-bold text-[#22C55E]">{inspectRun.calories}</div>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}

export default function RunTrackerPage(props: Props) {
    return (
        <>
            <Head title="Run Tracker" />
            <AppLayout activeTab="train">
                <RunTrackerContent {...props} />
            </AppLayout>
        </>
    );
}
