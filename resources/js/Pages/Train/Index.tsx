import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, Navigation, Pencil, Play, Plus, Trash2, Trophy, X } from 'lucide-react';
import { AppLayout } from '@/layouts/AppLayout';
import { RouteThumbSvg } from '@/components/RouteThumbSvg';
import { formatDuration, formatPace, type GpsPoint } from '@/lib/runCard';
import { cardVariants, pageVariants, SPRING_SHEET, TACTILE_TAP } from '@/lib/motion';

interface ExerciseItem {
    id: number;
    name: string;
    primary_muscle: string;
    equipment: string;
}

interface RoutineItem {
    id: number;
    name: string;
    muscles_summary: string;
    estimated_minutes: number;
    exercises: { id: number; exercise: ExerciseItem }[];
}

interface WorkoutSummary {
    id: number;
    name: string;
    started_at: string;
    duration_seconds: number;
    total_volume_kg: number;
    pr_count: number;
    photos_count: number;
}

interface RunSummary {
    id: number;
    title: string;
    activity_type: string;
    started_at: string;
    distance_km: number;
    duration_seconds: number;
    avg_pace_sec_per_km: number;
    calories: number;
    route_points: GpsPoint[];
}

interface Props {
    routines: RoutineItem[];
    activeWorkout: { id: number; name: string } | null;
    recentWorkouts: WorkoutSummary[];
    recentRuns: RunSummary[];
    exerciseLibrary: ExerciseItem[];
}

function TrainContent({ routines, activeWorkout, recentWorkouts, recentRuns, exerciseLibrary }: Props) {
    const [showNewRoutine, setShowNewRoutine] = useState(false);
    const [editingRoutineId, setEditingRoutineId] = useState<number | null>(null);

    const routineForm = useForm({
        name: '',
        muscles_summary: '',
        estimated_minutes: 50,
        exercise_ids: [] as number[],
    });

    const openCreateRoutine = () => {
        setEditingRoutineId(null);
        routineForm.reset();
        setShowNewRoutine(true);
    };

    const openEditRoutine = (rt: RoutineItem) => {
        setEditingRoutineId(rt.id);
        routineForm.setData({
            name: rt.name,
            muscles_summary: rt.muscles_summary || '',
            estimated_minutes: rt.estimated_minutes || 50,
            exercise_ids: rt.exercises.map((e) => e.exercise.id),
        });
        setShowNewRoutine(true);
    };

    const toggleEx = (id: number) => {
        const exists = routineForm.data.exercise_ids.includes(id);
        routineForm.setData(
            'exercise_ids',
            exists
                ? routineForm.data.exercise_ids.filter((x) => x !== id)
                : [...routineForm.data.exercise_ids, id]
        );
    };

    const submitRoutine = (e: React.FormEvent) => {
        e.preventDefault();
        const opts = {
            onSuccess: () => {
                setShowNewRoutine(false);
                setEditingRoutineId(null);
                routineForm.reset();
            },
        };
        if (editingRoutineId) {
            routineForm.patch(`/train/routines/${editingRoutineId}`, opts);
        } else {
            routineForm.post('/train/routines', opts);
        }
    };

    return (
        <motion.div variants={pageVariants} initial="initial" animate="animate" className="space-y-5 pb-6">
            {/* Header */}
            <motion.header variants={cardVariants} className="flex items-center justify-between pt-2">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-[#FAFAFA]">Train</h1>
                    <p className="font-mono text-[10.5px] text-[#71717A]">
                        Fast Volm-style logging · Progressive overload
                    </p>
                </div>
                <motion.button
                    whileTap={TACTILE_TAP}
                    onClick={openCreateRoutine}
                    className="flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#27272A] bg-[#18181B] px-3.5 text-xs font-medium text-[#FAFAFA] hover:border-[#3F3F46]"
                >
                    <Plus className="h-3.5 w-3.5" />
                    Routine
                </motion.button>
            </motion.header>

            {/* Active Session Banner OR Quick Start */}
            <motion.div variants={cardVariants}>
                {activeWorkout ? (
                    <div className="flex gap-2">
                        <Link
                            href={`/train/active/${activeWorkout.id}`}
                            className="flex h-13 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#22C55E] px-4 text-sm font-semibold text-[#09090B]"
                        >
                            <Play className="h-4 w-4 fill-current" />
                            Resume: {activeWorkout.name}
                        </Link>
                        <motion.button
                            whileTap={TACTILE_TAP}
                            type="button"
                            onClick={() => router.delete(`/train/active/${activeWorkout.id}`)}
                            className="flex h-13 cursor-pointer items-center justify-center rounded-2xl border border-[#EF4444]/40 bg-[#2A1113] px-4 font-mono text-xs font-semibold text-[#FCA5A5]"
                        >
                            Cancel
                        </motion.button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <motion.button
                            whileTap={TACTILE_TAP}
                            onClick={() => router.post('/train/start', { name: 'Quick Workout' })}
                            className="flex h-13 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#FAFAFA] text-sm font-semibold text-[#09090B]"
                        >
                            <Plus className="h-4 w-4" strokeWidth={2.5} />
                            Quick Gym Workout
                        </motion.button>
                        <Link
                            href="/train/run"
                            className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl border border-[#3F3F46] bg-[#18181B] text-sm font-semibold text-[#FAFAFA] transition-colors hover:border-[#FAFAFA]"
                        >
                            <Navigation className="h-4 w-4 text-[#22C55E]" />
                            GPS Run Tracker
                        </Link>
                    </div>
                )}
            </motion.div>

            {/* My Routines */}
            <motion.section variants={cardVariants} className="space-y-2.5">
                <div className="font-mono text-[10px] font-semibold tracking-widest text-[#71717A]">
                    MY ROUTINES ({routines.length})
                </div>

                {routines.map((rt) => (
                    <motion.div
                        key={rt.id}
                        variants={cardVariants}
                        className="rounded-2xl border border-[#27272A] bg-[#111114] p-4 transition-colors hover:border-[#3F3F46]"
                    >
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <h2 className="text-[15px] font-semibold text-[#FAFAFA]">{rt.name}</h2>
                                <p className="mt-0.5 text-xs text-[#A1A1AA]">{rt.muscles_summary}</p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => openEditRoutine(rt)}
                                    aria-label={`Edit ${rt.name}`}
                                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#27272A] bg-[#09090B] text-[#71717A] transition-colors hover:border-[#3F3F46] hover:text-[#FAFAFA]"
                                >
                                    <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (window.confirm(`Delete routine "${rt.name}"?`)) {
                                            router.delete(`/train/routines/${rt.id}`, { preserveScroll: true });
                                        }
                                    }}
                                    aria-label={`Delete ${rt.name}`}
                                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#27272A] bg-[#09090B] text-[#71717A] transition-colors hover:border-[#EF4444]/50 hover:text-[#EF4444]"
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                </button>
                                <motion.button
                                    whileTap={TACTILE_TAP}
                                    onClick={() => router.post('/train/start', { routine_id: rt.id })}
                                    className="flex h-10 shrink-0 cursor-pointer items-center rounded-full border border-[#3F3F46] bg-[#18181B] px-4 text-xs font-semibold text-[#FAFAFA] transition-colors hover:bg-[#FAFAFA] hover:text-[#09090B]"
                                >
                                    Start
                                </motion.button>
                            </div>
                        </div>
                        <div className="mt-3 flex items-center justify-between font-mono text-[10.5px] text-[#71717A]">
                            <span>
                                {rt.exercises.length} exercises · ~{rt.estimated_minutes}m
                            </span>
                            <span className="truncate max-w-[180px]">
                                {rt.exercises
                                    .slice(0, 2)
                                    .map((e) => e.exercise?.name)
                                    .join(', ')}
                            </span>
                        </div>
                    </motion.div>
                ))}
            </motion.section>

            {/* Recent GPS Runs */}
            {recentRuns.length > 0 && (
                <motion.section variants={cardVariants} className="space-y-2.5">
                    <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-semibold tracking-widest text-[#71717A]">
                            RECENT GPS RUNS
                        </span>
                        <Link href="/train/run" className="font-mono text-[10.5px] font-semibold text-[#FAFAFA]">
                            Open Run Tracker →
                        </Link>
                    </div>
                    {recentRuns.map((run) => (
                        <Link
                            key={run.id}
                            href="/train/run"
                            className="flex items-center gap-3 rounded-2xl border border-[#27272A] bg-[#111114] px-3.5 py-3 transition-colors hover:border-[#3F3F46]"
                        >
                            <RouteThumbSvg points={run.route_points || []} size={46} />
                            <div className="min-w-0 flex-1">
                                <div className="truncate text-sm font-semibold text-[#FAFAFA]">{run.title}</div>
                                <div className="mt-0.5 font-mono text-[10.5px] text-[#A1A1AA] tabular-nums">
                                    {run.distance_km.toFixed(2)} km · {formatPace(run.avg_pace_sec_per_km)} /km ·{' '}
                                    {formatDuration(run.duration_seconds)}
                                </div>
                            </div>
                            <span className="rounded-md bg-[#18181B] px-2 py-1 font-mono text-[10px] font-semibold text-[#FC4C02]">
                                {run.calories} kcal
                            </span>
                        </Link>
                    ))}
                </motion.section>
            )}

            {/* Recent Sessions */}
            <motion.section variants={cardVariants} className="space-y-2.5">
                <div className="font-mono text-[10px] font-semibold tracking-widest text-[#71717A]">
                    RECENT SESSIONS
                </div>

                {recentWorkouts.length === 0 ? (
                    <div className="rounded-2xl border border-[#27272A] bg-[#111114] p-5 text-center text-xs text-[#71717A]">
                        No completed workouts yet. Start your first session today!
                    </div>
                ) : (
                    recentWorkouts.map((wk) => (
                        <div
                            key={wk.id}
                            className="flex items-center justify-between rounded-2xl border border-[#27272A] bg-[#111114] px-4 py-3.5"
                        >
                            <div>
                                <div className="text-sm font-semibold text-[#FAFAFA]">{wk.name}</div>
                                <div className="mt-0.5 font-mono text-[10.5px] text-[#A1A1AA] tabular-nums">
                                    {new Date(wk.started_at).toLocaleDateString('en-US', {
                                        weekday: 'short',
                                        day: 'numeric',
                                        month: 'short',
                                    })}{' '}
                                    · {Math.round(wk.duration_seconds / 60)}m ·{' '}
                                    {Math.round(wk.total_volume_kg).toLocaleString()} kg
                                </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                                {wk.pr_count > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-[#0E2618] px-2 py-1 font-mono text-[10px] font-semibold text-[#22C55E]">
                                        <Trophy className="h-3 w-3" />
                                        {wk.pr_count} PR
                                    </span>
                                )}
                                {wk.photos_count > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-[#18181B] px-2 py-1 font-mono text-[10px] text-[#A1A1AA]">
                                        <Camera className="h-3 w-3" />
                                        {wk.photos_count}
                                    </span>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </motion.section>

            {/* Create Custom Routine Sheet */}
            <AnimatePresence>
                {showNewRoutine && (
                    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setShowNewRoutine(false)}
                            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
                        />
                        <motion.form
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={SPRING_SHEET}
                            onSubmit={submitRoutine}
                            className="relative z-10 flex max-h-[85vh] w-full max-w-md flex-col rounded-t-[26px] border-t border-[#3F3F46] bg-[#111114] p-5 sm:rounded-[26px] sm:border"
                        >
                            <div className="mb-4 flex items-center justify-between">
                                <h2 className="text-lg font-semibold text-[#FAFAFA]">
                                    {editingRoutineId ? 'Edit Routine' : 'New Custom Routine'}
                                </h2>
                                <button
                                    type="button"
                                    onClick={() => setShowNewRoutine(false)}
                                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#A1A1AA] hover:bg-[#18181B]"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            <div className="space-y-3">
                                <input
                                    type="text"
                                    required
                                    placeholder="Routine name (e.g. Upper Power)"
                                    value={routineForm.data.name}
                                    onChange={(e) => routineForm.setData('name', e.target.value)}
                                    className="h-11 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#FAFAFA] focus:outline-none"
                                />
                                <input
                                    type="text"
                                    placeholder="Target muscles (e.g. Chest · Back · Arms)"
                                    value={routineForm.data.muscles_summary}
                                    onChange={(e) => routineForm.setData('muscles_summary', e.target.value)}
                                    className="h-11 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#FAFAFA] focus:outline-none"
                                />
                            </div>

                            <div className="mt-4 mb-2 font-mono text-[10px] text-[#71717A]">
                                SELECT EXERCISES ({routineForm.data.exercise_ids.length} SELECTED)
                            </div>
                            <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
                                {exerciseLibrary.map((ex) => {
                                    const picked = routineForm.data.exercise_ids.includes(ex.id);
                                    return (
                                        <button
                                            key={ex.id}
                                            type="button"
                                            onClick={() => toggleEx(ex.id)}
                                            className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                                                picked
                                                    ? 'border-[#FAFAFA] bg-[#18181B] text-[#FAFAFA]'
                                                    : 'border-[#27272A] bg-[#09090B] text-[#A1A1AA]'
                                            }`}
                                        >
                                            <span className="font-medium">{ex.name}</span>
                                            <span className="font-mono text-[10px] text-[#71717A] uppercase">
                                                {ex.primary_muscle.replace('_', ' ')}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            <motion.button
                                whileTap={TACTILE_TAP}
                                type="submit"
                                disabled={routineForm.processing || routineForm.data.exercise_ids.length === 0}
                                className="mt-4 h-12 w-full cursor-pointer rounded-xl bg-[#FAFAFA] text-sm font-semibold text-[#09090B] disabled:opacity-40"
                            >
                                {editingRoutineId ? 'Update Routine' : 'Save Routine'}
                            </motion.button>
                        </motion.form>
                    </div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}

export default function TrainPage(props: Props) {
    return (
        <>
            <Head title="Train" />
            <AppLayout activeTab="train">
                <TrainContent {...props} />
            </AppLayout>
        </>
    );
}
