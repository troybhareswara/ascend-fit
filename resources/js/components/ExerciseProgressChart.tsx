import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Trophy } from 'lucide-react';
import { EASE_ASCEND } from '@/lib/motion';

export interface ExerciseProgressSession {
    workout_id: number;
    workout_name: string;
    date: string;
    best_weight_kg: number;
    best_reps: number;
    best_1rm: number;
    volume_kg: number;
    sets_count: number;
}

interface ExerciseProgressPayload {
    exercise: {
        id: number;
        name: string;
        equipment: string;
        primary_muscle: string;
    };
    all_time_1rm: number;
    all_time_weight_kg: number;
    best_set_label: string | null;
    total_sessions: number;
    sessions: ExerciseProgressSession[];
}

interface ExerciseProgressChartProps {
    exerciseId: number;
    compact?: boolean;
}

export function ExerciseProgressChart({ exerciseId, compact = false }: ExerciseProgressChartProps) {
    const [data, setData] = useState<ExerciseProgressPayload | null>(null);
    const [loading, setLoading] = useState(true);
    const [metric, setMetric] = useState<'best_1rm' | 'best_weight_kg'>('best_1rm');
    const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setSelectedIdx(null);

        fetch(`/train/exercises/${exerciseId}/progress`, {
            credentials: 'same-origin',
            headers: { Accept: 'application/json' },
        })
            .then((r) => (r.ok ? r.json() : null))
            .then((json: ExerciseProgressPayload | null) => {
                if (!cancelled) {
                    setData(json);
                    setLoading(false);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setData(null);
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [exerciseId]);

    const chart = useMemo(() => {
        if (!data || data.sessions.length === 0) return null;

        const width = 340;
        const height = 128;
        const padLeft = 36;
        const padRight = 14;
        const padTop = 14;
        const padBottom = 24;
        const plotW = width - padLeft - padRight;
        const plotH = height - padTop - padBottom;
        const baselineY = padTop + plotH;

        const vals = data.sessions.map((s) => s[metric]);
        const rawMin = Math.min(...vals);
        const rawMax = Math.max(...vals);
        const pad = Math.max(2.5, (rawMax - rawMin) * 0.22);
        const min = Math.max(0, Math.floor(rawMin - pad));
        const max = Math.ceil(rawMax + pad);
        const span = Math.max(1, max - min);

        const points = data.sessions.map((s, i) => {
            const x =
                data.sessions.length === 1
                    ? padLeft + plotW / 2
                    : padLeft + (i / (data.sessions.length - 1)) * plotW;
            const y = padTop + plotH - ((s[metric] - min) / span) * plotH;
            return { ...s, x, y, val: s[metric] };
        });

        const linePath = points
            .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
            .join(' ');
        const areaPath =
            points.length >= 2
                ? `${linePath} L${points[points.length - 1].x.toFixed(1)} ${baselineY} L${points[0].x.toFixed(1)} ${baselineY} Z`
                : null;

        return {
            width,
            height,
            padLeft,
            padRight,
            padTop,
            baselineY,
            min,
            mid: Math.round((min + max) / 2),
            max,
            points,
            linePath,
            areaPath,
        };
    }, [data, metric]);

    const activePt = useMemo(() => {
        if (!chart || chart.points.length === 0) return null;
        if (selectedIdx !== null && chart.points[selectedIdx]) return chart.points[selectedIdx];
        return chart.points[chart.points.length - 1];
    }, [chart, selectedIdx]);

    const formatShortDate = (d: string) =>
        new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    if (loading) {
        return (
            <div className="space-y-2.5 py-2">
                <div className="grid grid-cols-3 gap-2">
                    {[0, 1, 2].map((i) => (
                        <div key={i} className="h-14 animate-pulse rounded-xl bg-[#18181B]" />
                    ))}
                </div>
                <div className="h-32 animate-pulse rounded-xl bg-[#09090B]" />
            </div>
        );
    }

    if (!data || data.sessions.length === 0) {
        return (
            <div className="rounded-xl border border-dashed border-[#27272A] bg-[#09090B] px-4 py-6 text-center font-mono text-xs text-[#71717A]">
                Complete at least 1 finished workout with working sets for this exercise to unlock your 1RM progression chart.
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {/* 3-Column PR Summary */}
            <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-[#27272A] bg-[#09090B] px-3 py-2">
                    <div className="flex items-center gap-1 font-mono text-[8.5px] text-[#22C55E]">
                        <Trophy className="h-2.5 w-2.5" />
                        EST. 1RM PR
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-[#FAFAFA] tabular-nums">
                        {data.all_time_1rm} kg
                    </div>
                </div>
                <div className="rounded-xl border border-[#27272A] bg-[#09090B] px-3 py-2">
                    <div className="font-mono text-[8.5px] text-[#71717A]">BEST SET</div>
                    <div className="mt-0.5 truncate font-mono text-xs font-bold text-[#FAFAFA] tabular-nums">
                        {data.best_set_label ?? '—'}
                    </div>
                </div>
                <div className="rounded-xl border border-[#27272A] bg-[#09090B] px-3 py-2">
                    <div className="font-mono text-[8.5px] text-[#71717A]">SESSIONS</div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-[#D4D4D8] tabular-nums">
                        {data.total_sessions}
                    </div>
                </div>
            </div>

            {/* Metric Switcher */}
            <div className="flex items-center justify-between">
                <span className="font-mono text-[9.5px] font-semibold tracking-widest text-[#71717A]">
                    OVERLOAD TREND
                </span>
                <div className="flex gap-1 rounded-lg border border-[#27272A] bg-[#09090B] p-0.5">
                    {(
                        [
                            ['best_1rm', 'Est. 1RM'],
                            ['best_weight_kg', 'Top Weight'],
                        ] as const
                    ).map(([k, lbl]) => (
                        <button
                            key={k}
                            type="button"
                            onClick={() => setMetric(k)}
                            className={`h-6 cursor-pointer rounded-md px-2 font-mono text-[9.5px] font-semibold transition-colors ${
                                metric === k ? 'bg-[#FAFAFA] text-[#09090B]' : 'text-[#71717A] hover:text-[#D4D4D8]'
                            }`}
                        >
                            {lbl}
                        </button>
                    ))}
                </div>
            </div>

            {/* Interactive SVG Area + Line Chart */}
            {chart && (
                <div className="rounded-xl border border-[#27272A]/80 bg-[#09090B] px-2 pt-2 pb-1.5">
                    <svg viewBox={`0 0 ${chart.width} ${chart.height}`} className="w-full overflow-visible" fill="none">
                        <defs>
                            <linearGradient id={`ex1rmFill-${exerciseId}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#22C55E" stopOpacity="0.22" />
                                <stop offset="100%" stopColor="#22C55E" stopOpacity="0.0" />
                            </linearGradient>
                        </defs>

                        {[
                            { y: chart.padTop, val: chart.max },
                            { y: (chart.padTop + chart.baselineY) / 2, val: chart.mid },
                            { y: chart.baselineY, val: chart.min },
                        ].map((t, idx) => (
                            <g key={idx}>
                                <line
                                    x1={chart.padLeft}
                                    y1={t.y}
                                    x2={chart.width - chart.padRight}
                                    y2={t.y}
                                    stroke="#27272A"
                                    strokeDasharray={idx === 2 ? undefined : '3 3'}
                                    strokeWidth="1"
                                />
                                <text
                                    x={chart.padLeft - 6}
                                    y={t.y + 3}
                                    textAnchor="end"
                                    fill="#71717A"
                                    fontSize="8.5"
                                    fontFamily="Inter, system-ui, sans-serif"
                                >
                                    {t.val}
                                </text>
                            </g>
                        ))}

                        {chart.areaPath && <path d={chart.areaPath} fill={`url(#ex1rmFill-${exerciseId})`} />}

                        {chart.points.length >= 2 && (
                            <motion.path
                                key={`${exerciseId}-${metric}`}
                                initial={{ pathLength: 0 }}
                                animate={{ pathLength: 1 }}
                                transition={{ duration: 0.55, ease: EASE_ASCEND }}
                                d={chart.linePath}
                                stroke="#FAFAFA"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        )}

                        {chart.points.map((pt, idx) => {
                            const active = activePt?.workout_id === pt.workout_id;
                            return (
                                <g
                                    key={pt.workout_id}
                                    className="cursor-pointer"
                                    onClick={() => setSelectedIdx(idx)}
                                >
                                    <circle cx={pt.x} cy={pt.y} r="10" fill="transparent" />
                                    {active && (
                                        <circle cx={pt.x} cy={pt.y} r="6.5" fill="#22C55E" fillOpacity="0.22" />
                                    )}
                                    <circle
                                        cx={pt.x}
                                        cy={pt.y}
                                        r={active ? 4 : 2.8}
                                        fill={active ? '#22C55E' : '#FAFAFA'}
                                        stroke="#09090B"
                                        strokeWidth="1.4"
                                    />
                                </g>
                            );
                        })}

                        {chart.points.length === 1 ? (
                            <text
                                x={chart.points[0].x}
                                y={chart.height - 5}
                                textAnchor="middle"
                                fill="#71717A"
                                fontSize="8.5"
                                fontFamily="Inter, system-ui, sans-serif"
                            >
                                {formatShortDate(chart.points[0].date)}
                            </text>
                        ) : (
                            <>
                                <text
                                    x={chart.points[0].x}
                                    y={chart.height - 5}
                                    textAnchor="start"
                                    fill="#71717A"
                                    fontSize="8.5"
                                    fontFamily="Inter, system-ui, sans-serif"
                                >
                                    {formatShortDate(chart.points[0].date)}
                                </text>
                                <text
                                    x={chart.points[chart.points.length - 1].x}
                                    y={chart.height - 5}
                                    textAnchor="end"
                                    fill="#71717A"
                                    fontSize="8.5"
                                    fontFamily="Inter, system-ui, sans-serif"
                                >
                                    {formatShortDate(chart.points[chart.points.length - 1].date)}
                                </text>
                            </>
                        )}
                    </svg>

                    {activePt && (
                        <div className="mt-1 flex items-center justify-between border-t border-[#27272A]/70 px-1.5 pt-2 font-mono text-[10px]">
                            <span className="truncate text-[#A1A1AA]">
                                {formatShortDate(activePt.date)} ·{' '}
                                <strong className="text-[#FAFAFA] tabular-nums">
                                    {activePt.best_weight_kg} kg × {activePt.best_reps}
                                </strong>
                            </span>
                            <span className="shrink-0 font-semibold text-[#22C55E] tabular-nums">
                                Est. 1RM {activePt.best_1rm} kg
                            </span>
                        </div>
                    )}
                </div>
            )}

            {/* Recent History Rows */}
            {!compact && (
                <div className="space-y-1">
                    <div className="font-mono text-[9.5px] font-semibold tracking-widest text-[#71717A]">
                        RECENT SESSIONS
                    </div>
                    {[...data.sessions]
                        .reverse()
                        .slice(0, 6)
                        .map((s) => (
                            <div
                                key={s.workout_id}
                                className="flex items-center justify-between rounded-xl border border-[#27272A]/80 bg-[#09090B] px-3 py-2"
                            >
                                <div className="min-w-0">
                                    <div className="truncate text-xs font-medium text-[#FAFAFA]">
                                        {formatShortDate(s.date)} · {s.workout_name}
                                    </div>
                                    <div className="font-mono text-[10px] text-[#71717A] tabular-nums">
                                        {s.sets_count} working sets · {s.volume_kg.toLocaleString()} kg vol
                                    </div>
                                </div>
                                <div className="shrink-0 text-right font-mono tabular-nums">
                                    <div className="text-xs font-bold text-[#FAFAFA]">
                                        {s.best_weight_kg} kg × {s.best_reps}
                                    </div>
                                    <div className="text-[9.5px] text-[#22C55E]">1RM {s.best_1rm} kg</div>
                                </div>
                            </div>
                        ))}
                </div>
            )}
        </div>
    );
}
