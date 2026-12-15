import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Camera, Check, Download, ImagePlus, Plus, StickyNote, Trash2, TrendingUp, Trophy, X } from 'lucide-react';
import { AppLayout } from '@/layouts/AppLayout';
import { ExercisePickerList } from '@/components/ExercisePickerList';
import { ExerciseProgressChart } from '@/components/ExerciseProgressChart';
import { LogoApex } from '@/components/LogoApex';
import { useRestTimer } from '@/contexts/RestTimerContext';
import { getCsrfHeaders } from '@/lib/http';
import { downloadProofCardPng } from '@/lib/proofCard';
import { cardVariants, EASE_ASCEND, pageVariants, SPRING_SHEET, TACTILE_TAP } from '@/lib/motion';
import type { SharedProps } from '@/types/ascend';

interface ExerciseItem {
    id: number;
    name: string;
    equipment?: string;
    primary_muscle: string;
    secondary_muscles: string[];
}

interface WorkoutSetRow {
    id: number;
    exercise_id: number;
    set_number: number;
    set_type: 'warmup' | 'working' | 'drop' | 'failure';
    weight_kg: number;
    reps: number;
    estimated_1rm: number;
    is_pr: boolean;
    completed: boolean;
    exercise: ExerciseItem;
}

interface ProofPhoto {
    id: number;
    url: string;
    caption: string | null;
}

interface Props {
    workout: {
        id: number;
        name: string;
        started_at: string;
        finished_at: string | null;
        duration_seconds: number;
        notes: string | null;
        sets: WorkoutSetRow[];
        photos: ProofPhoto[];
    };
    previousMap: Record<string, string>;
    exerciseNotes?: Record<string, string>;
    exerciseLibrary: ExerciseItem[];
}

const SET_TYPE_CYCLE: Record<WorkoutSetRow['set_type'], WorkoutSetRow['set_type']> = {
    working: 'warmup',
    warmup: 'drop',
    drop: 'failure',
    failure: 'working',
};

function formatDraftNumber(val: number): string {
    return val > 0 ? String(val) : '';
}

function ActiveWorkoutContent({ workout, previousMap, exerciseNotes = {}, exerciseLibrary }: Props) {
    const { props } = usePage<SharedProps>();
    const rest = useRestTimer();
    const isEditing = Boolean(workout.finished_at);

    const [sessionName, setSessionName] = useState(workout.name);
    const [durationMin, setDurationMin] = useState(() =>
        Math.max(1, Math.round((workout.duration_seconds || 60) / 60))
    );
    const [notes, setNotes] = useState(workout.notes ?? '');
    const [sets, setSets] = useState<WorkoutSetRow[]>(workout.sets);
    const [library, setLibrary] = useState<ExerciseItem[]>(exerciseLibrary);
    const [exNotes, setExNotes] = useState<Record<number, string>>(() => {
        const init: Record<number, string> = {};
        for (const [k, v] of Object.entries(exerciseNotes || {})) {
            init[Number(k)] = v;
        }
        return init;
    });
    const [savedNoteId, setSavedNoteId] = useState<number | null>(null);
    const [progressExercise, setProgressExercise] = useState<ExerciseItem | null>(null);
    const [drafts, setDrafts] = useState<Record<number, { weight: string; reps: string }>>(() => {
        const init: Record<number, { weight: string; reps: string }> = {};
        for (const s of workout.sets) {
            init[s.id] = {
                weight: formatDraftNumber(s.weight_kg),
                reps: formatDraftNumber(s.reps),
            };
        }
        return init;
    });
    const [photos, setPhotos] = useState<ProofPhoto[]>(workout.photos);
    const [elapsedSec, setElapsedSec] = useState(() =>
        isEditing
            ? Math.max(60, workout.duration_seconds || 60)
            : Math.max(0, Math.floor((Date.now() - new Date(workout.started_at).getTime()) / 1000))
    );
    const [showAddEx, setShowAddEx] = useState(false);
    const [showFinish, setShowFinish] = useState(false);
    const [showCancelConfirm, setShowCancelConfirm] = useState(false);
    const [cancelling, setCancelling] = useState(false);
    const [uploadingPhoto, setUploadingPhoto] = useState(false);
    const galleryInputRef = useRef<HTMLInputElement | null>(null);
    const cameraInputRef = useRef<HTMLInputElement | null>(null);
    const saveTimersRef = useRef<Record<number, number>>({});

    useEffect(() => {
        return () => {
            Object.values(saveTimersRef.current).forEach((t) => window.clearTimeout(t));
        };
    }, []);

    useEffect(() => {
        if (isEditing) return;
        const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
        return () => window.clearInterval(id);
    }, [isEditing]);

    const grouped = useMemo(() => {
        const map = new Map<number, { exercise: ExerciseItem; sets: WorkoutSetRow[] }>();
        for (const s of sets) {
            if (!map.has(s.exercise_id)) {
                map.set(s.exercise_id, { exercise: s.exercise, sets: [] });
            }
            map.get(s.exercise_id)!.sets.push(s);
        }
        return Array.from(map.values());
    }, [sets]);

    const totalVolume = useMemo(
        () =>
            sets
                .filter((s) => s.completed && s.set_type !== 'warmup')
                .reduce((acc, s) => acc + s.weight_kg * s.reps, 0),
        [sets]
    );
    const prCount = useMemo(() => sets.filter((s) => s.completed && s.is_pr).length, [sets]);
    const completedCount = useMemo(() => sets.filter((s) => s.completed).length, [sets]);

    const formatElapsed = (sec: number) => {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    const persistSet = async (setRow: WorkoutSetRow, patch: Partial<WorkoutSetRow>) => {
        const optimistic = { ...setRow, ...patch };
        setSets((prev) => prev.map((s) => (s.id === setRow.id ? optimistic : s)));

        if (!isEditing && patch.completed === true) {
            rest.start(90);
        }

        const res = await fetch(`/train/active/${workout.id}/sets/${setRow.id}`, {
            method: 'PATCH',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                ...getCsrfHeaders(),
            },
            body: JSON.stringify({
                weight_kg: optimistic.weight_kg,
                reps: optimistic.reps,
                set_type: optimistic.set_type,
                completed: optimistic.completed,
            }),
        });

        if (res.ok) {
            const updated: WorkoutSetRow = await res.json();
            setSets((prev) => prev.map((s) => (s.id === updated.id ? { ...s, estimated_1rm: updated.estimated_1rm, is_pr: updated.is_pr } : s)));
        }
    };

    const handleNumericDraftChange = (
        row: WorkoutSetRow,
        field: 'weight' | 'reps',
        rawValue: string
    ) => {
        const cleaned =
            field === 'weight'
                ? rawValue.replace(',', '.').replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')
                : rawValue.replace(/[^0-9]/g, '');

        setDrafts((prev) => ({
            ...prev,
            [row.id]: {
                weight: field === 'weight' ? cleaned : (prev[row.id]?.weight ?? formatDraftNumber(row.weight_kg)),
                reps: field === 'reps' ? cleaned : (prev[row.id]?.reps ?? formatDraftNumber(row.reps)),
            },
        }));

        const num = field === 'weight' ? parseFloat(cleaned) || 0 : parseInt(cleaned, 10) || 0;
        const patch: Partial<WorkoutSetRow> = field === 'weight' ? { weight_kg: num } : { reps: num };
        const updatedRow = { ...row, ...patch };
        setSets((prev) => prev.map((s) => (s.id === row.id ? updatedRow : s)));

        if (saveTimersRef.current[row.id]) {
            window.clearTimeout(saveTimersRef.current[row.id]);
        }
        saveTimersRef.current[row.id] = window.setTimeout(() => {
            persistSet(updatedRow, patch);
        }, 350);
    };

    const flushNumericDraft = (row: WorkoutSetRow) => {
        if (saveTimersRef.current[row.id]) {
            window.clearTimeout(saveTimersRef.current[row.id]);
            delete saveTimersRef.current[row.id];
            persistSet(row, {});
        }
    };

    const addSet = async (exerciseId: number) => {
        const res = await fetch(`/train/active/${workout.id}/sets`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                ...getCsrfHeaders(),
            },
            body: JSON.stringify({ exercise_id: exerciseId }),
        });
        if (res.ok) {
            const created: WorkoutSetRow = await res.json();
            setSets((prev) => [...prev, created]);
            setDrafts((prev) => ({
                ...prev,
                [created.id]: {
                    weight: formatDraftNumber(created.weight_kg),
                    reps: formatDraftNumber(created.reps),
                },
            }));
            setShowAddEx(false);
        }
    };

    const removeSet = async (setId: number) => {
        if (saveTimersRef.current[setId]) {
            window.clearTimeout(saveTimersRef.current[setId]);
            delete saveTimersRef.current[setId];
        }
        setSets((prev) => prev.filter((s) => s.id !== setId));
        await fetch(`/train/active/${workout.id}/sets/${setId}`, {
            method: 'DELETE',
            credentials: 'same-origin',
            headers: { Accept: 'application/json', ...getCsrfHeaders() },
        });
    };

    const handleProofUpload = async (files: FileList | File[]) => {
        const remainingSlots = Math.max(0, 4 - photos.length);
        const list = Array.from(files).slice(0, remainingSlots);
        if (list.length === 0) return;

        setUploadingPhoto(true);
        try {
            for (const file of list) {
                const formData = new FormData();
                formData.append('photo', file);
                const res = await fetch(`/train/active/${workout.id}/photos`, {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: { Accept: 'application/json', ...getCsrfHeaders() },
                    body: formData,
                });
                if (res.ok) {
                    const uploaded: ProofPhoto = await res.json();
                    setPhotos((prev) => [...prev, uploaded]);
                }
            }
        } finally {
            setUploadingPhoto(false);
        }
    };

    const saveExerciseNote = async (exerciseId: number, noteText: string) => {
        try {
            const res = await fetch(`/train/exercises/${exerciseId}/note`, {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...getCsrfHeaders(),
                },
                body: JSON.stringify({ note: noteText }),
            });
            if (res.ok) {
                setSavedNoteId(exerciseId);
                window.setTimeout(() => setSavedNoteId((curr) => (curr === exerciseId ? null : curr)), 1400);
            }
        } catch {
            // Silent ignore on offline blur
        }
    };

    const removePhoto = async (photoId: number) => {
        setPhotos((prev) => prev.filter((p) => p.id !== photoId));
        await fetch(`/train/active/${workout.id}/photos/${photoId}`, {
            method: 'DELETE',
            credentials: 'same-origin',
            headers: { Accept: 'application/json', ...getCsrfHeaders() },
        });
    };

    const effectiveDurationMinutes = isEditing
        ? Math.max(1, durationMin)
        : Math.max(1, Math.round(elapsedSec / 60));

    const finishSession = () => {
        rest.skip();
        if (isEditing) {
            router.patch(`/train/sessions/${workout.id}`, {
                name: sessionName.trim() || workout.name,
                duration_minutes: Math.max(1, durationMin),
                notes: notes.trim() || null,
            });
            return;
        }
        router.post(`/train/active/${workout.id}/finish`, {
            name: sessionName.trim() || workout.name,
            notes: notes.trim() || null,
        });
    };

    const cancelSession = () => {
        if (cancelling) return;
        setCancelling(true);
        Object.values(saveTimersRef.current).forEach((t) => window.clearTimeout(t));
        saveTimersRef.current = {};
        rest.skip();
        router.flushAll();

        if (isEditing) {
            router.delete(`/train/sessions/${workout.id}`, {
                replace: true,
                onFinish: () => setCancelling(false),
            });
            return;
        }
        router.post(
            `/train/active/${workout.id}/cancel`,
            {},
            {
                replace: true,
                onFinish: () => setCancelling(false),
            }
        );
    };

    return (
        <>
        <motion.div variants={pageVariants} initial="initial" animate="animate" className="space-y-4 pb-8">
            {/* Sticky Workout Header */}
            <header className="flex items-center justify-between gap-2 pt-2">
                <div className="min-w-0">
                    {isEditing && (
                        <div className="font-mono text-[9.5px] font-semibold tracking-widest text-[#22C55E]">
                            EDIT SESSION ·{' '}
                            {new Date(workout.started_at)
                                .toLocaleDateString('en-US', {
                                    weekday: 'short',
                                    day: 'numeric',
                                    month: 'short',
                                })
                                .toUpperCase()}
                        </div>
                    )}
                    <h1 className="truncate text-lg font-semibold text-[#FAFAFA]">{sessionName || workout.name}</h1>
                    <p className="font-mono text-xs text-[#A1A1AA] tabular-nums">
                        {isEditing ? `${effectiveDurationMinutes}m` : formatElapsed(elapsedSec)} ·{' '}
                        {Math.round(totalVolume).toLocaleString()} kg vol
                    </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                    {isEditing ? (
                        <Link
                            href="/train"
                            className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#27272A] bg-[#111114] px-3 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#3F3F46] hover:text-[#FAFAFA]"
                        >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            Back
                        </Link>
                    ) : (
                        <motion.button
                            whileTap={TACTILE_TAP}
                            onClick={() => setShowCancelConfirm(true)}
                            className="h-10 cursor-pointer rounded-xl border border-[#27272A] bg-[#111114] px-3.5 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#EF4444]/60 hover:text-[#EF4444]"
                        >
                            Cancel
                        </motion.button>
                    )}
                    <motion.button
                        whileTap={TACTILE_TAP}
                        onClick={() => setShowFinish(true)}
                        className="h-10 cursor-pointer rounded-xl bg-[#22C55E] px-5 text-xs font-semibold text-[#09090B]"
                    >
                        {isEditing ? 'Save' : 'Finish'}
                    </motion.button>
                </div>
            </header>

            {/* Editable Session Details Card (shown when editing a completed session) */}
            {isEditing && (
                <section className="space-y-2.5 rounded-2xl border border-[#27272A] bg-[#111114] p-3.5">
                    <div className="font-mono text-[9.5px] font-semibold tracking-widest text-[#71717A]">
                        SESSION DETAILS
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_110px]">
                        <div>
                            <label className="mb-1 block font-mono text-[9.5px] text-[#71717A]">NAME</label>
                            <input
                                type="text"
                                value={sessionName}
                                onChange={(e) => setSessionName(e.target.value)}
                                placeholder="Session name"
                                className="h-10 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3 text-sm font-medium text-[#FAFAFA] focus:border-[#FAFAFA] focus:outline-none"
                            />
                        </div>
                        <div>
                            <label className="mb-1 block font-mono text-[9.5px] text-[#71717A]">MINUTES</label>
                            <input
                                type="number"
                                min={1}
                                max={480}
                                value={durationMin}
                                onChange={(e) => setDurationMin(Math.max(1, parseInt(e.target.value, 10) || 1))}
                                className="h-10 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3 text-center font-mono text-sm font-semibold text-[#FAFAFA] tabular-nums focus:border-[#FAFAFA] focus:outline-none"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="mb-1 block font-mono text-[9.5px] text-[#71717A]">NOTES (OPTIONAL)</label>
                        <input
                            type="text"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="How did the session feel?"
                            className="h-10 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3 text-xs text-[#FAFAFA] placeholder-[#52525B] focus:border-[#FAFAFA] focus:outline-none"
                        />
                    </div>
                </section>
            )}

            {/* Exercise Cards */}
            <div className="space-y-3.5">
                {grouped.map(({ exercise, sets: exSets }) => {
                    const best1rm = Math.max(0, ...exSets.map((s) => s.estimated_1rm));
                    return (
                        <motion.section
                            key={exercise.id}
                            variants={cardVariants}
                            className="rounded-2xl border border-[#27272A] bg-[#111114] p-3.5"
                        >
                            <div className="mb-2.5 flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <h2 className="truncate text-sm font-semibold text-[#FAFAFA]">{exercise.name}</h2>
                                    <p className="font-mono text-[10px] text-[#71717A] uppercase">
                                        {exercise.primary_muscle.replace('_', ' ')} 1.0x
                                        {best1rm > 0 ? ` · Est 1RM ${best1rm} kg` : ''}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setProgressExercise(exercise)}
                                    className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#27272A] bg-[#18181B] px-2.5 font-mono text-[10px] font-semibold text-[#A1A1AA] transition-colors hover:border-[#3F3F46] hover:text-[#FAFAFA]"
                                >
                                    <TrendingUp className="h-3 w-3 text-[#22C55E]" />
                                    1RM
                                </button>
                            </div>

                            {/* Persistent Seat / Pin / Form Cue (auto-restored every session) */}
                            <div className="mb-3 flex items-center gap-2 rounded-xl border border-[#27272A]/80 bg-[#09090B] px-2.5 py-1.5 focus-within:border-[#3F3F46]">
                                <StickyNote className="h-3 w-3 shrink-0 text-[#71717A]" />
                                <input
                                    type="text"
                                    maxLength={200}
                                    value={exNotes[exercise.id] ?? ''}
                                    onChange={(e) =>
                                        setExNotes((prev) => ({ ...prev, [exercise.id]: e.target.value }))
                                    }
                                    onBlur={(e) => saveExerciseNote(exercise.id, e.target.value)}
                                    placeholder="Pin / seat / form cue (saved for next session)..."
                                    className="w-full bg-transparent text-[11px] text-[#D4D4D8] placeholder-[#52525B] focus:outline-none"
                                />
                                {savedNoteId === exercise.id && (
                                    <span className="shrink-0 font-mono text-[9px] font-semibold text-[#22C55E]">
                                        Saved
                                    </span>
                                )}
                            </div>

                            {/* Table Columns */}
                            <div className="mb-1.5 grid grid-cols-[36px_1fr_72px_62px_36px] items-center gap-1.5 px-1.5 font-mono text-[9px] font-semibold tracking-wider text-[#71717A]">
                                <span>SET</span>
                                <span>PREVIOUS</span>
                                <span className="text-center">KG</span>
                                <span className="text-center">REPS</span>
                                <span className="text-center">DONE</span>
                            </div>

                            <div className="space-y-1.5">
                                {exSets.map((row) => {
                                    const tag =
                                        row.set_type === 'warmup'
                                            ? 'W'
                                            : row.set_type === 'drop'
                                              ? 'D'
                                              : row.set_type === 'failure'
                                                ? 'F'
                                                : String(row.set_number);
                                    const tagColor =
                                        row.set_type === 'warmup'
                                            ? 'text-[#F59E0B]'
                                            : row.set_type === 'failure'
                                              ? 'text-[#EF4444]'
                                              : 'text-[#FAFAFA]';

                                    return (
                                        <motion.div
                                            key={row.id}
                                            layout
                                            transition={{ duration: 0.2, ease: EASE_ASCEND }}
                                            className={`grid grid-cols-[36px_1fr_72px_62px_36px] items-center gap-1.5 rounded-xl px-1.5 py-1.5 transition-colors ${
                                                row.completed
                                                    ? 'bg-[#0E2618]'
                                                    : 'bg-[#09090B]'
                                            }`}
                                        >
                                            <button
                                                type="button"
                                                title="Tap to cycle set type (Working / Warmup / Drop / Failure)"
                                                onClick={() =>
                                                    persistSet(row, { set_type: SET_TYPE_CYCLE[row.set_type] })
                                                }
                                                className={`h-8 cursor-pointer rounded-lg font-mono text-xs font-bold ${tagColor}`}
                                            >
                                                {tag}
                                            </button>

                                            <div className="flex items-center justify-between pr-1">
                                                <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                                                    {previousMap[`${row.exercise_id}:${row.set_number}`] ?? '—'}
                                                </span>
                                                <button
                                                    onClick={() => removeSet(row.id)}
                                                    aria-label="Delete set"
                                                    className="cursor-pointer p-1 text-[#52525B] hover:text-[#EF4444]"
                                                >
                                                    <Trash2 className="h-3 w-3" />
                                                </button>
                                            </div>

                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                placeholder="—"
                                                value={drafts[row.id]?.weight ?? formatDraftNumber(row.weight_kg)}
                                                onChange={(e) => handleNumericDraftChange(row, 'weight', e.target.value)}
                                                onBlur={() => flushNumericDraft(row)}
                                                className="h-9 w-full rounded-lg border border-[#27272A] bg-[#111114] text-center font-mono text-xs font-semibold text-[#FAFAFA] placeholder-[#52525B] tabular-nums focus:border-[#FAFAFA] focus:outline-none"
                                            />

                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                placeholder="—"
                                                value={drafts[row.id]?.reps ?? formatDraftNumber(row.reps)}
                                                onChange={(e) => handleNumericDraftChange(row, 'reps', e.target.value)}
                                                onBlur={() => flushNumericDraft(row)}
                                                className="h-9 w-full rounded-lg border border-[#27272A] bg-[#111114] text-center font-mono text-xs font-semibold text-[#FAFAFA] placeholder-[#52525B] tabular-nums focus:border-[#FAFAFA] focus:outline-none"
                                            />

                                            <motion.button
                                                whileTap={{ scale: 0.86 }}
                                                animate={row.completed ? { scale: [1, 1.15, 1] } : { scale: 1 }}
                                                transition={{ duration: 0.24, ease: EASE_ASCEND }}
                                                type="button"
                                                onClick={() => {
                                                    if (saveTimersRef.current[row.id]) {
                                                        window.clearTimeout(saveTimersRef.current[row.id]);
                                                        delete saveTimersRef.current[row.id];
                                                    }
                                                    persistSet(row, { completed: !row.completed });
                                                }}
                                                className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg font-mono text-[10px] font-bold transition-colors ${
                                                    row.completed
                                                        ? 'bg-[#22C55E] text-[#09090B]'
                                                        : 'bg-[#202024] text-[#71717A] hover:text-[#FAFAFA]'
                                                }`}
                                            >
                                                {row.is_pr ? 'PR' : <Check className="h-4 w-4" strokeWidth={2.6} />}
                                            </motion.button>
                                        </motion.div>
                                    );
                                })}
                            </div>

                            <button
                                onClick={() => addSet(exercise.id)}
                                className="mt-2.5 flex h-9 w-full cursor-pointer items-center justify-center rounded-xl font-mono text-[11px] font-medium text-[#A1A1AA] transition-colors hover:bg-[#18181B] hover:text-[#FAFAFA]"
                            >
                                + Add Set
                            </button>
                        </motion.section>
                    );
                })}
            </div>

            {/* Add Exercise + Cancel Workout Actions */}
            <div className="space-y-2.5">
                <motion.button
                    whileTap={TACTILE_TAP}
                    onClick={() => setShowAddEx(true)}
                    className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#27272A] bg-[#18181B] text-sm font-semibold text-[#FAFAFA] hover:border-[#3F3F46]"
                >
                    <Plus className="h-4 w-4" />
                    Add Exercise
                </motion.button>

                <motion.button
                    whileTap={TACTILE_TAP}
                    onClick={() => setShowCancelConfirm(true)}
                    className="flex h-11 w-full cursor-pointer items-center justify-center rounded-2xl border border-[#EF4444]/30 bg-[#2A1113]/50 font-mono text-xs font-semibold text-[#FCA5A5] transition-colors hover:border-[#EF4444]/60 hover:bg-[#2A1113]"
                >
                    {isEditing ? 'Delete Session' : 'Cancel Workout'}
                </motion.button>
            </div>
        </motion.div>

            {/* Cancel / Delete Confirmation Sheet */}
            <AnimatePresence>
                {showCancelConfirm && (
                    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setShowCancelConfirm(false)}
                            className="fixed inset-0 bg-black/80"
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
                                    {isEditing ? 'DELETE SESSION' : 'DISCARD SESSION'}
                                </div>
                                <h3 className="mt-1 text-lg font-semibold text-[#FAFAFA]">
                                    {isEditing ? `Delete "${sessionName || workout.name}"?` : `Cancel ${workout.name}?`}
                                </h3>
                                <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
                                    {isEditing
                                        ? 'All sets, volume stats, and proof photos from this session will be permanently removed from your history and Muscle Map.'
                                        : 'This session will be discarded and will not be saved to your history or Muscle Map.'}
                                </p>
                            </div>
                            <div className="flex gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setShowCancelConfirm(false)}
                                    className="h-12 flex-1 cursor-pointer rounded-xl border border-[#27272A] bg-[#18181B] text-xs font-semibold text-[#FAFAFA]"
                                >
                                    {isEditing ? 'Keep Session' : 'Keep Training'}
                                </button>
                                <motion.button
                                    whileTap={TACTILE_TAP}
                                    type="button"
                                    disabled={cancelling}
                                    onClick={cancelSession}
                                    className="h-12 flex-1 cursor-pointer rounded-xl bg-[#EF4444] text-xs font-semibold text-white disabled:opacity-50"
                                >
                                    {cancelling
                                        ? 'Discarding...'
                                        : isEditing
                                          ? 'Delete Session'
                                          : 'Discard Session'}
                                </motion.button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Exercise Picker Modal */}
            <AnimatePresence>
                {showAddEx && (
                    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setShowAddEx(false)}
                            className="fixed inset-0 bg-black/80"
                        />
                        <motion.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={SPRING_SHEET}
                            className="safe-bottom relative z-10 flex h-[84dvh] max-h-[84dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[26px] border-t border-[#3F3F46] bg-[#111114] px-5 pt-3 sm:h-[78vh] sm:rounded-[26px] sm:border"
                        >
                            <div className="mx-auto mb-2.5 h-1 w-10 shrink-0 rounded-full bg-[#3F3F46] sm:hidden" />

                            <div className="mb-3 flex shrink-0 items-center justify-between">
                                <h3 className="text-base font-semibold text-[#FAFAFA]">Add Exercise</h3>
                                <button
                                    type="button"
                                    onClick={() => setShowAddEx(false)}
                                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#A1A1AA] hover:bg-[#18181B]"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                            <ExercisePickerList
                                exercises={library}
                                onSelect={(id) => addSet(id)}
                                onExerciseCreated={(created) =>
                                    setLibrary((prev) => [
                                        { ...created, secondary_muscles: [] },
                                        ...prev,
                                    ])
                                }
                            />
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Exercise 1RM & Overload History Sheet */}
            <AnimatePresence>
                {progressExercise && (
                    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setProgressExercise(null)}
                            className="fixed inset-0 bg-black/80"
                        />
                        <motion.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={SPRING_SHEET}
                            className="safe-bottom relative z-10 max-h-[86dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-[26px] border-t border-[#3F3F46] bg-[#111114] p-5 sm:rounded-[26px] sm:border"
                        >
                            <div className="mx-auto -mt-2 h-1 w-10 rounded-full bg-[#3F3F46] sm:hidden" />
                            <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <div className="font-mono text-[9.5px] font-semibold tracking-widest text-[#22C55E]">
                                        EXERCISE PROGRESSION
                                    </div>
                                    <h3 className="truncate text-base font-semibold text-[#FAFAFA]">
                                        {progressExercise.name}
                                    </h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setProgressExercise(null)}
                                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#A1A1AA] hover:bg-[#18181B]"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                            <ExerciseProgressChart exerciseId={progressExercise.id} />
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Finish Session + Workout Proof Photo Card Sheet (Figma 05B) */}
            <AnimatePresence>
                {showFinish && (
                    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setShowFinish(false)}
                            className="fixed inset-0 bg-black/80"
                        />
                        <motion.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={SPRING_SHEET}
                            className="safe-bottom relative z-10 max-h-[92vh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-[28px] border-t border-[#3F3F46] bg-[#09090B] p-5 sm:rounded-[28px] sm:border"
                        >
                            <div className="flex items-center justify-between">
                                <h2 className="text-xl font-bold text-[#FAFAFA]">
                                    {isEditing ? 'Save Session Changes' : 'Session Complete'}
                                </h2>
                                {prCount > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-[#22C55E] bg-[#0E2618] px-3 py-1 font-mono text-[10px] font-semibold text-[#22C55E]">
                                        <Trophy className="h-3 w-3" />
                                        {prCount} NEW PRs
                                    </span>
                                )}
                            </div>

                            {/* Monochrome Shareable Proof Photo Card */}
                            <div
                                className="relative flex h-60 flex-col justify-between overflow-hidden rounded-2xl border border-[#3F3F46] bg-gradient-to-br from-[#232328] via-[#111114] to-[#09090B] p-5"
                                style={
                                    photos[0]
                                        ? {
                                              backgroundImage: `linear-gradient(180deg, rgba(9,9,11,0.55) 0%, rgba(9,9,11,0.25) 45%, rgba(9,9,11,0.88) 100%), url(${photos[0].url})`,
                                              backgroundSize: 'cover',
                                              backgroundPosition: 'center',
                                          }
                                        : undefined
                                }
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <LogoApex size={20} />
                                        <span className="text-[11px] font-bold tracking-[0.25em] text-[#FAFAFA]">
                                            ASCEND
                                        </span>
                                    </div>
                                    <span className="font-mono text-[10px] text-[#D4D4D8]">
                                        {new Date(workout.started_at)
                                            .toLocaleDateString('en-US', {
                                                weekday: 'short',
                                                month: 'short',
                                                day: 'numeric',
                                                year: 'numeric',
                                            })
                                            .toUpperCase()}
                                    </span>
                                </div>

                                {!photos[0] && (
                                    <div className="flex flex-col items-center gap-1.5 text-[#A1A1AA]">
                                        <Camera className="h-7 w-7" strokeWidth={1.5} />
                                        <span className="font-mono text-[10px] tracking-widest">
                                            ADD WORKOUT PROOF PHOTO BELOW
                                        </span>
                                    </div>
                                )}

                                <div>
                                    <div className="text-xl font-bold text-[#FAFAFA]">
                                        {sessionName || workout.name}
                                    </div>
                                    <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-[#D4D4D8] tabular-nums">
                                        <span>
                                            {effectiveDurationMinutes}m ·{' '}
                                            {Math.round(totalVolume).toLocaleString()} kg · {completedCount} sets
                                        </span>
                                        <span className="text-[10px] text-[#A1A1AA]">Ascend</span>
                                    </div>
                                </div>
                            </div>

                            {/* Proof Photo Upload Strip (1-4 photos) */}
                            <div>
                                <div className="mb-2 flex items-center justify-between font-mono text-[10px] text-[#71717A]">
                                    <span>PROOF PHOTOS ({photos.length} / 4)</span>
                                    <span>Proof photos · Saved to Calendar &amp; Gallery</span>
                                </div>
                                <div className="flex gap-2.5">
                                    {photos.map((ph) => (
                                        <div key={ph.id} className="relative">
                                            <img
                                                src={ph.url}
                                                alt="Workout proof"
                                                className="h-17 w-17 rounded-xl border border-[#FAFAFA] object-cover"
                                            />
                                            <button
                                                type="button"
                                                aria-label="Remove proof photo"
                                                onClick={() => removePhoto(ph.id)}
                                                className="absolute -top-1.5 -right-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-[#27272A] bg-[#09090B] text-[#FAFAFA] hover:bg-[#EF4444]"
                                            >
                                                <X className="h-3 w-3" />
                                            </button>
                                        </div>
                                    ))}
                                    {photos.length < 4 && (
                                        <>
                                            <button
                                                type="button"
                                                disabled={uploadingPhoto}
                                                onClick={() => galleryInputRef.current?.click()}
                                                className="flex h-17 w-17 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#3F3F46] bg-[#111114] text-[#A1A1AA] hover:border-[#FAFAFA] hover:text-[#FAFAFA]"
                                            >
                                                <ImagePlus className="h-4 w-4" />
                                                <span className="font-mono text-[9px]">
                                                    {uploadingPhoto ? '...' : 'Gallery'}
                                                </span>
                                            </button>
                                            <button
                                                type="button"
                                                disabled={uploadingPhoto}
                                                onClick={() => cameraInputRef.current?.click()}
                                                className="flex h-17 w-17 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#3F3F46] bg-[#111114] text-[#A1A1AA] hover:border-[#FAFAFA] hover:text-[#FAFAFA]"
                                            >
                                                <Camera className="h-4 w-4" />
                                                <span className="font-mono text-[9px]">
                                                    {uploadingPhoto ? '...' : 'Camera'}
                                                </span>
                                            </button>
                                        </>
                                    )}
                                    <input
                                        ref={galleryInputRef}
                                        type="file"
                                        accept="image/*"
                                        multiple
                                        className="hidden"
                                        onChange={(e) => {
                                            if (e.target.files?.length) {
                                                handleProofUpload(e.target.files);
                                                e.target.value = '';
                                            }
                                        }}
                                    />
                                    <input
                                        ref={cameraInputRef}
                                        type="file"
                                        accept="image/*"
                                        capture="environment"
                                        className="hidden"
                                        onChange={(e) => {
                                            if (e.target.files?.length) {
                                                handleProofUpload(e.target.files);
                                                e.target.value = '';
                                            }
                                        }}
                                    />
                                </div>
                            </div>

                            <div className="flex gap-2.5 pt-1">
                                <motion.button
                                    whileTap={TACTILE_TAP}
                                    type="button"
                                    onClick={() =>
                                        downloadProofCardPng({
                                            workoutName: sessionName || workout.name,
                                            durationMinutes: effectiveDurationMinutes,
                                            volumeKg: totalVolume,
                                            completedSets: completedCount,
                                            prCount,
                                            photoUrl: photos[0]?.url ?? null,
                                        })
                                    }
                                    className="inline-flex h-12 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#27272A] bg-[#18181B] text-xs font-semibold text-[#FAFAFA] hover:border-[#3F3F46]"
                                >
                                    <Download className="h-3.5 w-3.5" />
                                    Save Card PNG
                                </motion.button>
                                <motion.button
                                    whileTap={TACTILE_TAP}
                                    type="button"
                                    onClick={finishSession}
                                    className="h-12 flex-1 cursor-pointer rounded-xl bg-[#FAFAFA] text-xs font-semibold text-[#09090B]"
                                >
                                    {isEditing ? 'Save Changes' : 'Done & Save'}
                                </motion.button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </>
    );
}

export default function ActiveWorkoutPage(props: Props) {
    return (
        <>
            <Head title={props.workout.name} />
            <AppLayout activeTab="train" hideBottomNav>
                <ActiveWorkoutContent {...props} />
            </AppLayout>
        </>
    );
}
