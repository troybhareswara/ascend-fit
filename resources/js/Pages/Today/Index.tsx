import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { motion } from 'framer-motion';
import { Droplets, Play, Plus, Scale, Settings, Sparkles } from 'lucide-react';
import { AppLayout } from '@/layouts/AppLayout';
import { LogoApex } from '@/components/LogoApex';
import { cardVariants, EASE_ASCEND, pageVariants, TACTILE_TAP } from '@/lib/motion';
import type { SharedProps } from '@/types/ascend';

interface WeekDay {
    date: string;
    dow: string;
    day_num: number;
    is_today: boolean;
    is_scheduled_gym?: boolean;
    has_gym: boolean;
    has_strava: boolean;
}

interface TodayProps {
    todayDateLabel: string;
    isScheduledToday?: boolean;
    gymDays?: number[];
    fuel: {
        calories: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        water_ml: number;
        strava_active_kcal: number;
    };
    nextRoutine: {
        id: number;
        name: string;
        muscles_summary: string;
        estimated_minutes: number;
        exercises_count: number;
    } | null;
    activeWorkout: { id: number; name: string } | null;
    weekStrip: WeekDay[];
    streak: number;
    sessionsThisWeek: number;
    weight: { current: number; delta_7d: number };
    insightLine: string;
    onOpenAsk?: () => void;
}

function TodayContent({
    todayDateLabel,
    isScheduledToday = true,
    fuel,
    nextRoutine,
    activeWorkout,
    weekStrip,
    streak,
    sessionsThisWeek,
    weight,
    insightLine,
    onOpenAsk,
}: TodayProps) {
    const { props } = usePage<SharedProps>();
    const profile = props.profile;
    const user = props.auth.user;

    const [editingWeight, setEditingWeight] = useState(false);
    const [weightInput, setWeightInput] = useState(String(weight.current ?? 75));

    const targetKcal = profile?.target_calories ?? 2100;
    const targetP = profile?.target_protein_g ?? 175;
    const targetC = profile?.target_carbs_g ?? 210;
    const targetF = profile?.target_fat_g ?? 64;
    const targetWater = profile?.target_water_ml ?? 3000;

    const kcalLeft = targetKcal + fuel.strava_active_kcal - fuel.calories;
    const isOver = kcalLeft < 0;

    const submitWeight = (e: React.FormEvent) => {
        e.preventDefault();
        router.post(
            '/today/weight',
            { weight_kg: parseFloat(weightInput) },
            {
                preserveScroll: true,
                onSuccess: () => setEditingWeight(false),
            }
        );
    };

    return (
        <motion.div variants={pageVariants} initial="initial" animate="animate" className="space-y-4 pb-4">
            {/* Top Header */}
            <motion.header variants={cardVariants} className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-3">
                    <LogoApex size={26} className="md:hidden" />
                    <div>
                        <div className="font-mono text-[10px] font-medium tracking-widest text-[#71717A] uppercase">
                            {todayDateLabel} · {(profile?.goal_mode ?? 'cut').toUpperCase()} PHASE
                        </div>
                        <h1 className="text-xl font-semibold tracking-tight text-[#FAFAFA]">
                            Good morning, {user?.name?.split(' ')[0]}
                        </h1>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <motion.button
                        whileTap={TACTILE_TAP}
                        onClick={onOpenAsk}
                        className="flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-[#3F3F46] bg-[#18181B] px-3.5 font-mono text-[11px] font-semibold text-[#FAFAFA] transition-colors hover:bg-[#202024]"
                    >
                        <Sparkles className="h-3.5 w-3.5" />
                        Ask
                    </motion.button>
                    <Link
                        href="/settings"
                        aria-label="Settings"
                        className="flex h-10 w-10 items-center justify-center rounded-full border border-[#27272A] bg-[#111114] text-[#A1A1AA] transition-colors hover:border-[#3F3F46] hover:text-[#FAFAFA]"
                    >
                        <Settings className="h-4 w-4" />
                    </Link>
                </div>
            </motion.header>

            {/* 1-Line Contextual AI Insight */}
            <motion.button
                variants={cardVariants}
                whileTap={TACTILE_TAP}
                onClick={onOpenAsk}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border border-[#27272A] bg-[#111114] px-4 py-3 text-left transition-colors hover:border-[#3F3F46]"
            >
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#FAFAFA]" />
                <span className="text-xs text-[#D4D4D8]">{insightLine}</span>
            </motion.button>

            {/* Daily Fuel Summary Card */}
            <motion.section
                variants={cardVariants}
                className="rounded-[20px] border border-[#27272A] bg-[#111114] p-4 sm:p-5"
            >
                <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-semibold tracking-widest text-[#71717A]">
                        DAILY FUEL
                    </span>
                    {fuel.strava_active_kcal > 0 && (
                        <span className="rounded-md bg-[#18181B] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#FC4C02]">
                            +{fuel.strava_active_kcal} RUN
                        </span>
                    )}
                </div>

                <div className="mt-2.5 flex items-baseline justify-between">
                    <div className="flex items-baseline gap-2">
                        <span className="font-mono text-3xl font-bold text-[#FAFAFA] tabular-nums">
                            {fuel.calories.toLocaleString()}
                        </span>
                        <span className="font-mono text-xs text-[#71717A] tabular-nums">
                            / {targetKcal.toLocaleString()} kcal
                        </span>
                    </div>
                    <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                            isOver ? 'text-[#EF4444]' : 'text-[#22C55E]'
                        }`}
                    >
                        {isOver ? `${Math.abs(kcalLeft)} over` : `${kcalLeft} left`}
                    </span>
                </div>

                {/* Monochrome Contrast Macro Bars */}
                <div className="mt-4 grid grid-cols-3 gap-3">
                    {[
                        ['PROTEIN', fuel.protein_g, targetP, '#FFFFFF'],
                        ['CARBS', fuel.carbs_g, targetC, '#A1A1AA'],
                        ['FAT', fuel.fat_g, targetF, '#71717A'],
                    ].map(([label, cur, max, barColor]) => {
                        const pct = Math.min(100, Math.round(((cur as number) / Math.max(1, max as number)) * 100));
                        return (
                            <div key={String(label)} className="space-y-1.5">
                                <div className="font-mono text-[9.5px] font-medium text-[#71717A]">{label}</div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#202024]">
                                    <motion.div
                                        initial={{ width: 0 }}
                                        animate={{ width: `${pct}%` }}
                                        transition={{ duration: 0.6, ease: EASE_ASCEND }}
                                        style={{ backgroundColor: String(barColor) }}
                                        className="h-full rounded-full"
                                    />
                                </div>
                                <div className="font-mono text-[11px] font-semibold text-[#D4D4D8] tabular-nums">
                                    {Math.round(cur as number)}/{max}g
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Hydration Quick Strip */}
                <div className="mt-4 flex items-center justify-between border-t border-[#27272A] pt-3.5">
                    <div className="flex items-center gap-2 font-mono text-xs text-[#A1A1AA] tabular-nums">
                        <Droplets className="h-3.5 w-3.5 text-[#FAFAFA]" />
                        <span>
                            Hydration · {(fuel.water_ml / 1000).toFixed(2)} / {(targetWater / 1000).toFixed(1)} L
                        </span>
                    </div>
                    <motion.button
                        whileTap={TACTILE_TAP}
                        onClick={() =>
                            router.post('/today/hydration', { amount_ml: 250 }, { preserveScroll: true })
                        }
                        className="flex h-9 cursor-pointer items-center gap-1 rounded-xl border border-[#27272A] bg-[#18181B] px-3 font-mono text-[11px] font-semibold text-[#FAFAFA] transition-colors hover:border-[#3F3F46]"
                    >
                        <Plus className="h-3 w-3" />
                        250 ml
                    </motion.button>
                </div>
            </motion.section>

            {/* Scheduled / Active Workout Card */}
            <motion.section
                variants={cardVariants}
                className="rounded-[20px] border border-[#3F3F46] bg-[#111114] p-4 sm:p-5"
            >
                <div className="flex items-center justify-between">
                    <span
                        className={`font-mono text-[10px] font-semibold tracking-widest ${
                            activeWorkout
                                ? 'text-[#22C55E]'
                                : isScheduledToday
                                  ? 'text-[#FAFAFA]'
                                  : 'text-[#71717A]'
                        }`}
                    >
                        {activeWorkout
                            ? 'SESSION IN PROGRESS'
                            : isScheduledToday
                              ? 'SCHEDULED GYM DAY'
                              : 'PLANNED REST DAY · OPTIONAL'}
                    </span>
                    {nextRoutine && !activeWorkout && (
                        <span className="font-mono text-[10.5px] text-[#A1A1AA]">
                            ~{nextRoutine.estimated_minutes} min · {nextRoutine.exercises_count} exercises
                        </span>
                    )}
                </div>

                <h2 className="mt-2 text-lg font-semibold text-[#FAFAFA]">
                    {activeWorkout
                        ? activeWorkout.name
                        : isScheduledToday
                          ? nextRoutine?.name ?? 'Quick Workout'
                          : 'Recovery & Mobility Day'}
                </h2>
                <p className="text-xs text-[#A1A1AA]">
                    {activeWorkout
                        ? 'Tap to resume logging sets and rest timer'
                        : isScheduledToday
                          ? nextRoutine?.muscles_summary ?? 'Custom strength training session'
                          : `Optional session available: ${nextRoutine?.name ?? 'Quick Workout'}`}
                </p>

                {activeWorkout ? (
                    <div className="mt-4 flex gap-2">
                        <Link
                            href={`/train/active/${activeWorkout.id}`}
                            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#22C55E] text-sm font-semibold text-[#09090B]"
                        >
                            <Play className="h-4 w-4 fill-current" />
                            Resume Session
                        </Link>
                        <motion.button
                            whileTap={TACTILE_TAP}
                            type="button"
                            onClick={() => router.delete(`/train/active/${activeWorkout.id}`)}
                            className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-[#EF4444]/40 bg-[#2A1113] px-4 font-mono text-xs font-semibold text-[#FCA5A5]"
                        >
                            Cancel
                        </motion.button>
                    </div>
                ) : (
                    <motion.button
                        whileTap={TACTILE_TAP}
                        onClick={() =>
                            router.post('/train/start', { routine_id: nextRoutine?.id ?? null })
                        }
                        className="mt-4 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FAFAFA] text-sm font-semibold text-[#09090B] transition-opacity hover:opacity-95"
                    >
                        <Play className="h-4 w-4 fill-current" />
                        Start Workout
                    </motion.button>
                )}
            </motion.section>

            {/* Week Consistency Strip */}
            <motion.section
                variants={cardVariants}
                className="rounded-[20px] border border-[#27272A] bg-[#111114] p-4"
            >
                <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-semibold tracking-widest text-[#71717A]">
                            THIS WEEK · {sessionsThisWeek}/{profile?.weekly_gym_days ?? 4} SESSIONS
                        </span>
                        <Link
                            href="/settings#schedule"
                            className="font-mono text-[9.5px] text-[#A1A1AA] underline decoration-[#3F3F46] underline-offset-2 hover:text-[#FAFAFA]"
                        >
                            Edit schedule
                        </Link>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-[#22C55E]">
                        {streak}d Streak
                    </span>
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                    {weekStrip.map((day) => (
                        <Link
                            key={day.date}
                            href="/ascend?tab=calendar"
                            className={`flex flex-col items-center gap-1 rounded-xl border py-2.5 transition-colors ${
                                day.is_today
                                    ? 'border-[#FAFAFA] bg-[#18181B]'
                                    : day.is_scheduled_gym
                                      ? 'border-[#3F3F46]/80 bg-[#09090B] hover:border-[#FAFAFA]/60'
                                      : 'border-[#27272A]/60 bg-[#09090B]/60 opacity-70 hover:opacity-100'
                            }`}
                        >
                            <span
                                className={`font-mono text-[9.5px] ${
                                    day.is_scheduled_gym ? 'text-[#A1A1AA]' : 'text-[#52525B]'
                                }`}
                            >
                                {day.dow}
                            </span>
                            <span
                                className={`font-mono text-xs font-semibold tabular-nums ${
                                    day.is_today || day.has_gym
                                        ? 'text-[#FAFAFA]'
                                        : day.is_scheduled_gym
                                          ? 'text-[#D4D4D8]'
                                          : 'text-[#52525B]'
                                }`}
                            >
                                {day.day_num}
                            </span>
                            <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                    day.has_gym
                                        ? 'bg-[#FAFAFA]'
                                        : day.has_strava
                                          ? 'bg-[#FC4C02]'
                                          : day.is_today
                                            ? 'bg-[#22C55E]'
                                            : day.is_scheduled_gym
                                              ? 'border border-[#71717A] bg-transparent'
                                              : 'bg-[#27272A]/50'
                                }`}
                            />
                        </Link>
                    ))}
                </div>
            </motion.section>

            {/* Quick Weight Log Strip */}
            <motion.section
                variants={cardVariants}
                className="rounded-2xl border border-[#27272A] bg-[#111114] px-4 py-3.5"
            >
                {!editingWeight ? (
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <Scale className="h-4 w-4 text-[#71717A]" />
                            <span className="font-mono text-[10px] tracking-wider text-[#71717A]">WEIGHT</span>
                            <span className="font-mono text-sm font-bold text-[#FAFAFA] tabular-nums">
                                {weight.current} kg
                            </span>
                            <span className="font-mono text-[11px] font-medium text-[#22C55E] tabular-nums">
                                {weight.delta_7d > 0 ? `+${weight.delta_7d}` : weight.delta_7d} kg (7d)
                            </span>
                        </div>
                        <button
                            onClick={() => setEditingWeight(true)}
                            className="cursor-pointer font-mono text-xs font-semibold text-[#A1A1AA] hover:text-[#FAFAFA]"
                        >
                            + Log
                        </button>
                    </div>
                ) : (
                    <form onSubmit={submitWeight} className="flex items-center gap-2">
                        <input
                            type="number"
                            step="0.1"
                            value={weightInput}
                            onChange={(e) => setWeightInput(e.target.value)}
                            className="h-10 w-28 rounded-xl border border-[#3F3F46] bg-[#09090B] px-3 font-mono text-sm font-bold text-[#FAFAFA] focus:border-[#FAFAFA] focus:outline-none"
                        />
                        <span className="font-mono text-xs text-[#71717A]">kg</span>
                        <div className="ml-auto flex gap-2">
                            <button
                                type="button"
                                onClick={() => setEditingWeight(false)}
                                className="h-10 cursor-pointer rounded-xl border border-[#27272A] px-3 text-xs text-[#A1A1AA]"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="h-10 cursor-pointer rounded-xl bg-[#FAFAFA] px-4 text-xs font-semibold text-[#09090B]"
                            >
                                Save
                            </button>
                        </div>
                    </form>
                )}
            </motion.section>
        </motion.div>
    );
}

export default function TodayPage(props: TodayProps) {
    return (
        <>
            <Head title="Today" />
            <AppLayout activeTab="today">
                <TodayContent {...props} />
            </AppLayout>
        </>
    );
}
