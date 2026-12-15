import React, { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import {
    Camera,
    ChevronRight,
    Droplets,
    Navigation,
    Play,
    Plus,
    Scale,
    Settings,
    Sparkles,
    TrendingUp,
    X,
} from 'lucide-react';
import { AppLayout } from '@/layouts/AppLayout';
import { LogoApex } from '@/components/LogoApex';
import { MuscleMapSvg, type MuscleStat } from '@/components/MuscleMapSvg';
import { getCsrfHeaders } from '@/lib/http';
import { cardVariants, EASE_ASCEND, pageVariants, SPRING_SHEET, TACTILE_TAP } from '@/lib/motion';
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
    todayDate: string;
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
    weeklyMuscles: Record<string, MuscleStat>;
    streak: number;
    sessionsThisWeek: number;
    weight: {
        current: number | null;
        profile_baseline: number | null;
        today_logged: boolean;
        today_weight: number | null;
        latest_date: string | null;
        delta_7d: number;
        delta_start: number;
        logs_count: number;
    };
    insightLine: string;
    onOpenAsk?: () => void;
}

function getTimeGreeting(date = new Date()): string {
    const hour = date.getHours();
    if (hour >= 5 && hour < 12) return 'Good morning';
    if (hour >= 12 && hour < 17) return 'Good afternoon';
    if (hour >= 17 && hour < 21) return 'Good evening';
    return 'Good night';
}

function TodayContent({
    todayDate,
    todayDateLabel,
    isScheduledToday = true,
    fuel,
    nextRoutine,
    activeWorkout,
    weekStrip,
    weeklyMuscles,
    streak,
    sessionsThisWeek,
    weight,
    insightLine,
    onOpenAsk,
}: TodayProps) {
    const { props } = usePage<SharedProps>();
    const profile = props.profile;
    const user = props.auth.user;

    const [greeting, setGreeting] = useState(() => getTimeGreeting());
    const [selectedMuscle, setSelectedMuscle] = useState<string>(() => {
        const list = Object.values(weeklyMuscles || {});
        const topTrained = [...list].sort((a, b) => b.percentage - a.percentage)[0];
        return topTrained && topTrained.percentage > 0 ? topTrained.key : 'chest';
    });
    const [weightSheetOpen, setWeightSheetOpen] = useState(false);
    const [waterMl, setWaterMl] = useState(fuel.water_ml);
    const [displayWeight, setDisplayWeight] = useState(weight);
    const [weightInput, setWeightInput] = useState(
        String(weight.today_weight ?? weight.current ?? weight.profile_baseline ?? 75)
    );
    const [weightDate, setWeightDate] = useState(todayDate);

    useEffect(() => {
        setWaterMl(fuel.water_ml);
    }, [fuel.water_ml]);

    useEffect(() => {
        setDisplayWeight(weight);
    }, [weight]);

    useEffect(() => {
        setWeightInput(String(weight.today_weight ?? weight.current ?? weight.profile_baseline ?? 75));
    }, [weight.today_weight, weight.current, weight.profile_baseline]);

    useEffect(() => {
        const update = () => setGreeting(getTimeGreeting());
        const id = window.setInterval(update, 60_000);
        const onVisible = () => {
            if (document.visibilityState === 'visible') update();
        };
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            window.clearInterval(id);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, []);

    const targetKcal = profile?.target_calories ?? 2100;
    const targetP = profile?.target_protein_g ?? 175;
    const targetC = profile?.target_carbs_g ?? 210;
    const targetF = profile?.target_fat_g ?? 64;
    const targetWater = profile?.target_water_ml ?? 3000;

    const effectiveKcalTarget = targetKcal + fuel.strava_active_kcal;
    const kcalLeft = effectiveKcalTarget - fuel.calories;
    const isOver = kcalLeft < 0;
    const kcalPct = Math.min(100, Math.round((fuel.calories / Math.max(1, effectiveKcalTarget)) * 100));
    const waterPct = Math.min(100, Math.round((waterMl / Math.max(1, targetWater)) * 100));

    const activeMuscle = weeklyMuscles?.[selectedMuscle] ?? Object.values(weeklyMuscles || {})[0] ?? null;

    const addHydration = async (amountMl = 250) => {
        // 0ms optimistic update
        setWaterMl((prev) => prev + amountMl);
        try {
            const res = await fetch('/today/hydration', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...getCsrfHeaders(),
                },
                body: JSON.stringify({ amount_ml: amountMl }),
            });
            if (res.ok) {
                const json = await res.json();
                if (typeof json.water_ml === 'number') {
                    setWaterMl(json.water_ml);
                }
            } else {
                setWaterMl((prev) => Math.max(0, prev - amountMl));
            }
        } catch {
            setWaterMl((prev) => Math.max(0, prev - amountMl));
        }
    };

    const openWeightEditor = () => {
        setWeightInput(String(displayWeight.today_weight ?? displayWeight.current ?? displayWeight.profile_baseline ?? 75));
        setWeightDate(todayDate);
        setWeightSheetOpen(true);
    };

    const submitWeight = (e: React.FormEvent) => {
        e.preventDefault();
        const parsed = parseFloat(weightInput);
        if (Number.isNaN(parsed) || parsed < 30 || parsed > 250) return;

        const targetDate = weightDate || todayDate;
        const rounded = Math.round(parsed * 10) / 10;

        // 0ms optimistic weight readout & instant sheet close
        setWeightSheetOpen(false);
        setDisplayWeight((prev) => {
            const baseline = prev.profile_baseline ?? rounded;
            const isLatest = !prev.latest_date || targetDate >= prev.latest_date;
            const nextCurrent = isLatest ? rounded : prev.current;
            return {
                ...prev,
                current: nextCurrent,
                today_logged: prev.today_logged || targetDate === todayDate,
                today_weight: targetDate === todayDate ? rounded : prev.today_weight,
                latest_date: isLatest ? targetDate : prev.latest_date,
                delta_start: nextCurrent !== null ? Math.round((nextCurrent - baseline) * 10) / 10 : prev.delta_start,
            };
        });

        router.post(
            '/today/weight',
            { weight_kg: rounded, logged_date: targetDate },
            {
                preserveScroll: true,
                onError: () => setDisplayWeight(weight),
            }
        );
    };

    return (
        <>
        <motion.div variants={pageVariants} initial="initial" animate="animate" className="space-y-3.5 pb-6">
            {/* ================================================================ */}
            {/* ZONE 1: HEADER + COMPACT 7-DAY WEEK PULSE                        */}
            {/* ================================================================ */}
            <motion.header variants={cardVariants} className="space-y-3 pt-2">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                        <LogoApex size={26} className="shrink-0 md:hidden" />
                        <div className="min-w-0">
                            <div className="font-mono text-[10px] font-medium tracking-widest text-[#71717A] uppercase">
                                {todayDateLabel} · {(profile?.goal_mode ?? 'cut').toUpperCase()}
                            </div>
                            <h1 className="truncate text-xl font-semibold tracking-tight text-[#FAFAFA]">
                                {greeting}, {user?.name?.split(' ')[0]}
                            </h1>
                        </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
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
                </div>

                {/* Compact Week Consistency Bar */}
                <div className="rounded-2xl border border-[#27272A]/90 bg-[#111114] px-3 py-2.5">
                    <div className="mb-2 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <span className="font-mono text-[9.5px] font-semibold tracking-widest text-[#71717A]">
                                WEEK · {sessionsThisWeek}/{profile?.weekly_gym_days ?? 4} GYM
                            </span>
                            <Link
                                href="/settings#schedule"
                                className="font-mono text-[9.5px] text-[#A1A1AA] underline decoration-[#3F3F46] underline-offset-2 hover:text-[#FAFAFA]"
                            >
                                Schedule
                            </Link>
                        </div>
                        <Link
                            href="/ascend?tab=calendar"
                            className="font-mono text-[10.5px] font-semibold text-[#22C55E] tabular-nums"
                        >
                            {streak}d Streak
                        </Link>
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                        {weekStrip.map((day) => (
                            <Link
                                key={day.date}
                                href="/ascend?tab=calendar"
                                className={`flex flex-col items-center gap-0.5 rounded-xl border py-1.5 transition-colors ${
                                    day.is_today
                                        ? 'border-[#FAFAFA] bg-[#18181B]'
                                        : day.is_scheduled_gym
                                          ? 'border-[#27272A] bg-[#09090B] hover:border-[#3F3F46]'
                                          : 'border-transparent bg-[#09090B]/50 opacity-65 hover:opacity-100'
                                }`}
                            >
                                <span
                                    className={`font-mono text-[8.5px] ${
                                        day.is_today || day.is_scheduled_gym ? 'text-[#A1A1AA]' : 'text-[#52525B]'
                                    }`}
                                >
                                    {day.dow}
                                </span>
                                <span
                                    className={`font-mono text-[11px] font-semibold tabular-nums ${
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
                                    className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                                        day.has_gym
                                            ? 'bg-[#FAFAFA]'
                                            : day.has_strava
                                              ? 'bg-[#FC4C02]'
                                              : day.is_today
                                                ? 'bg-[#22C55E]'
                                                : day.is_scheduled_gym
                                                  ? 'border border-[#71717A] bg-transparent'
                                                  : 'bg-[#27272A]/60'
                                    }`}
                                />
                            </Link>
                        ))}
                    </div>
                </div>
            </motion.header>

            {/* ================================================================ */}
            {/* ZONE 2: COMPACT 1-ROW TODAY'S SESSION STRIP                      */}
            {/* ================================================================ */}
            <motion.section
                variants={cardVariants}
                className={`rounded-2xl border px-3.5 py-3 ${
                    activeWorkout
                        ? 'border-[#22C55E]/50 bg-[#0D1A12]'
                        : isScheduledToday
                          ? 'border-[#3F3F46] bg-[#111114]'
                          : 'border-[#27272A] bg-[#111114]'
                }`}
            >
                <div className="flex items-center justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                            {activeWorkout && (
                                <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[#22C55E]" />
                            )}
                            <span
                                className={`truncate font-mono text-[9.5px] font-semibold tracking-widest ${
                                    activeWorkout
                                        ? 'text-[#22C55E]'
                                        : isScheduledToday
                                          ? 'text-[#A1A1AA]'
                                          : 'text-[#71717A]'
                                }`}
                            >
                                {activeWorkout
                                    ? 'IN PROGRESS'
                                    : isScheduledToday
                                      ? `TODAY${nextRoutine ? ` · ~${nextRoutine.estimated_minutes}M · ${nextRoutine.exercises_count} EX` : ''}`
                                      : 'REST DAY · OPTIONAL'}
                            </span>
                        </div>
                        <h2 className="mt-0.5 truncate text-[15px] font-bold tracking-tight text-[#FAFAFA]">
                            {activeWorkout
                                ? activeWorkout.name
                                : isScheduledToday
                                  ? nextRoutine?.name ?? 'Quick Workout'
                                  : 'Recovery & Mobility'}
                        </h2>
                    </div>

                    {activeWorkout ? (
                        <div className="flex shrink-0 items-center gap-1.5">
                            <Link
                                href={`/train/active/${activeWorkout.id}`}
                                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#22C55E] px-3.5 text-xs font-semibold text-[#09090B]"
                            >
                                <Play className="h-3.5 w-3.5 fill-current" />
                                Resume
                            </Link>
                            <motion.button
                                whileTap={TACTILE_TAP}
                                type="button"
                                aria-label="Cancel workout"
                                onClick={() => {
                                    router.flushAll();
                                    router.post(`/train/active/${activeWorkout.id}/cancel`, {}, { preserveScroll: true });
                                }}
                                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#EF4444]/40 bg-[#2A1113] text-[#FCA5A5]"
                            >
                                <X className="h-4 w-4" />
                            </motion.button>
                        </div>
                    ) : (
                        <div className="flex shrink-0 items-center gap-1.5">
                            <motion.button
                                whileTap={TACTILE_TAP}
                                onClick={() =>
                                    router.post('/train/start', { routine_id: nextRoutine?.id ?? null })
                                }
                                className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-opacity hover:opacity-95 ${
                                    isScheduledToday
                                        ? 'bg-[#FAFAFA] text-[#09090B]'
                                        : 'border border-[#3F3F46] bg-[#18181B] text-[#FAFAFA]'
                                }`}
                            >
                                <Play className="h-3.5 w-3.5 fill-current" />
                                Start
                            </motion.button>
                            <Link
                                href="/train/run"
                                aria-label="GPS Run Tracker"
                                className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#27272A] bg-[#09090B] px-3 font-mono text-[11px] font-semibold text-[#FAFAFA] transition-colors hover:border-[#3F3F46]"
                            >
                                <Navigation className="h-3.5 w-3.5 text-[#22C55E]" />
                                Run
                            </Link>
                        </div>
                    )}
                </div>
            </motion.section>

            {/* ================================================================ */}
            {/* ZONE 3: FRONT & BACK WEEKLY MUSCLE ANATOMY (VISUAL CENTERPIECE)  */}
            {/* ================================================================ */}
            <motion.section
                variants={cardVariants}
                className="rounded-[22px] border border-[#27272A] bg-[#111114] p-4"
            >
                <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold tracking-widest text-[#A1A1AA]">
                        FRONT &amp; BACK ANATOMY · WEEK
                    </span>
                    <Link
                        href="/ascend?tab=muscles"
                        className="inline-flex items-center gap-0.5 font-mono text-[10px] font-semibold text-[#A1A1AA] hover:text-[#FAFAFA]"
                    >
                        Details
                        <ChevronRight className="h-3 w-3" />
                    </Link>
                </div>

                <MuscleMapSvg
                    muscles={weeklyMuscles || {}}
                    selectedKey={selectedMuscle}
                    onSelect={setSelectedMuscle}
                />

                {activeMuscle && (
                    <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-[#27272A] bg-[#09090B] px-3 py-2">
                        <div className="min-w-0">
                            <span className="font-mono text-[10.5px] font-semibold text-[#FAFAFA]">
                                {activeMuscle.label}
                            </span>
                            <span className="ml-2 font-mono text-[10px] text-[#71717A] tabular-nums">
                                {activeMuscle.sets}/{activeMuscle.target_sets} sets · {activeMuscle.recovery}
                            </span>
                        </div>
                        <span
                            className={`shrink-0 font-mono text-xs font-bold tabular-nums ${
                                activeMuscle.percentage >= 100
                                    ? 'text-[#22C55E]'
                                    : activeMuscle.percentage > 0
                                      ? 'text-[#FAFAFA]'
                                      : 'text-[#71717A]'
                            }`}
                        >
                            {activeMuscle.percentage}%
                        </span>
                    </div>
                )}
            </motion.section>

            {/* ================================================================ */}
            {/* ZONE 3: DAILY FUEL & MACROS CARD (PRIORITY #2 + DIRECT ACTIONS)  */}
            {/* ================================================================ */}
            <motion.section
                variants={cardVariants}
                className="rounded-[22px] border border-[#27272A] bg-[#111114] p-4 sm:p-5"
            >
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-semibold tracking-widest text-[#71717A]">
                            DAILY FUEL
                        </span>
                        {fuel.strava_active_kcal > 0 && (
                            <span className="rounded-md bg-[#18181B] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[#FC4C02]">
                                +{fuel.strava_active_kcal} RUN
                            </span>
                        )}
                    </div>
                    <Link
                        href="/fuel"
                        className="inline-flex items-center gap-0.5 font-mono text-[10px] font-semibold text-[#A1A1AA] hover:text-[#FAFAFA]"
                    >
                        Details
                        <ChevronRight className="h-3 w-3" />
                    </Link>
                </div>

                {/* Calorie Readout + Overall Progress Bar */}
                <div className="mt-2.5 flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-1.5">
                        <span className="font-mono text-3xl font-bold tracking-tight text-[#FAFAFA] tabular-nums">
                            {fuel.calories.toLocaleString()}
                        </span>
                        <span className="font-mono text-xs text-[#71717A] tabular-nums">
                            / {effectiveKcalTarget.toLocaleString()} kcal
                        </span>
                    </div>
                    <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                            isOver ? 'text-[#EF4444]' : 'text-[#22C55E]'
                        }`}
                    >
                        {isOver ? `${Math.abs(kcalLeft).toLocaleString()} over` : `${kcalLeft.toLocaleString()} left`}
                    </span>
                </div>

                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#202024]">
                    <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${kcalPct}%` }}
                        transition={{ duration: 0.45, ease: EASE_ASCEND }}
                        className={`h-full rounded-full ${isOver ? 'bg-[#EF4444]' : 'bg-[#FAFAFA]'}`}
                    />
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
                                <div className="flex items-center justify-between font-mono text-[9px] text-[#71717A]">
                                    <span>{label}</span>
                                    <span className="tabular-nums">{pct}%</span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#202024]">
                                    <motion.div
                                        initial={{ width: 0 }}
                                        animate={{ width: `${pct}%` }}
                                        transition={{ duration: 0.45, ease: EASE_ASCEND }}
                                        style={{ backgroundColor: String(barColor) }}
                                        className="h-full rounded-full"
                                    />
                                </div>
                                <div className="font-mono text-[11px] font-semibold text-[#D4D4D8] tabular-nums">
                                    {Math.round(cur as number)}
                                    <span className="font-normal text-[#71717A]">/{max}g</span>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Direct Action Shortcuts into Fuel */}
                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#27272A] pt-3.5">
                    <Link
                        href="/fuel?action=scan"
                        className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#18181B] border border-[#3F3F46] font-mono text-[11px] font-semibold text-[#FAFAFA] transition-colors hover:border-[#FAFAFA]"
                    >
                        <Camera className="h-3.5 w-3.5" />
                        Scan Meal
                    </Link>
                    <Link
                        href="/fuel?action=log"
                        className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#27272A] bg-[#09090B] font-mono text-[11px] font-semibold text-[#D4D4D8] transition-colors hover:border-[#3F3F46] hover:text-[#FAFAFA]"
                    >
                        <Plus className="h-3.5 w-3.5" />
                        Quick Log
                    </Link>
                </div>
            </motion.section>

            {/* ================================================================ */}
            {/* ZONE 4: 2-COLUMN DAILY CHECK-INS BENTO (HYDRATION + WEIGHT)      */}
            {/* ================================================================ */}
            <motion.div variants={cardVariants} className="grid grid-cols-2 gap-3">
                {/* Hydration Bento Card */}
                <section className="flex flex-col justify-between rounded-[20px] border border-[#27272A] bg-[#111114] p-3.5">
                    <div>
                        <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-semibold tracking-widest text-[#71717A]">
                                <Droplets className="h-3 w-3 text-[#FAFAFA]" />
                                HYDRATION
                            </span>
                            <span className="font-mono text-[9.5px] text-[#71717A] tabular-nums">{waterPct}%</span>
                        </div>
                        <div className="mt-2 flex items-baseline gap-1">
                            <span className="font-mono text-xl font-bold text-[#FAFAFA] tabular-nums">
                                {(waterMl / 1000).toFixed(2)}
                            </span>
                            <span className="font-mono text-[10.5px] text-[#71717A] tabular-nums">
                                / {(targetWater / 1000).toFixed(1)} L
                            </span>
                        </div>
                        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#202024]">
                            <motion.div
                                initial={false}
                                animate={{ width: `${waterPct}%` }}
                                transition={{ duration: 0.25, ease: EASE_ASCEND }}
                                className="h-full rounded-full bg-[#FAFAFA]"
                            />
                        </div>
                    </div>

                    <motion.button
                        whileTap={TACTILE_TAP}
                        type="button"
                        onClick={() => addHydration(250)}
                        className="mt-3 flex h-9 w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#27272A] bg-[#18181B] font-mono text-[11px] font-semibold text-[#FAFAFA] transition-colors hover:border-[#3F3F46]"
                    >
                        <Plus className="h-3 w-3" />
                        250 ml
                    </motion.button>
                </section>

                {/* Daily Weight Bento Card */}
                <section className="flex flex-col justify-between rounded-[20px] border border-[#27272A] bg-[#111114] p-3.5">
                    <div>
                        <div className="flex items-center justify-between gap-1">
                            <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-semibold tracking-widest text-[#71717A]">
                                <Scale className="h-3 w-3 text-[#FAFAFA]" />
                                WEIGHT
                            </span>
                            <Link
                                href="/ascend?tab=goals"
                                aria-label="View weight trend graph"
                                className="inline-flex items-center gap-0.5 font-mono text-[9.5px] font-semibold text-[#A1A1AA] hover:text-[#FAFAFA]"
                            >
                                <TrendingUp className="h-3 w-3" />
                                Graph
                            </Link>
                        </div>

                        <div className="mt-2 flex items-baseline gap-1">
                            <span className="font-mono text-xl font-bold text-[#FAFAFA] tabular-nums">
                                {displayWeight.current !== null ? displayWeight.current : '—'}
                            </span>
                            <span className="font-mono text-[10.5px] text-[#71717A]">kg</span>
                        </div>

                        <div className="mt-1 flex items-center gap-1.5 font-mono text-[9.5px] tabular-nums">
                            {displayWeight.today_logged ? (
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#22C55E]" />
                            ) : (
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#52525B]" />
                            )}
                            <span className="truncate text-[#A1A1AA]">
                                {displayWeight.delta_start !== 0
                                    ? `${displayWeight.delta_start > 0 ? `+${displayWeight.delta_start}` : displayWeight.delta_start} kg vs start`
                                    : `Goal ${profile?.target_weight_kg ?? '—'} kg`}
                            </span>
                        </div>
                    </div>

                    <motion.button
                        whileTap={TACTILE_TAP}
                        type="button"
                        onClick={openWeightEditor}
                        className="mt-3 flex h-9 w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#27272A] bg-[#18181B] font-mono text-[11px] font-semibold text-[#FAFAFA] transition-colors hover:border-[#3F3F46]"
                    >
                        <Plus className="h-3 w-3" />
                        {displayWeight.today_logged ? 'Update' : 'Log Today'}
                    </motion.button>
                </section>
            </motion.div>

            {/* Subtle Contextual AI Coach Nudge */}
            <motion.button
                variants={cardVariants}
                whileTap={TACTILE_TAP}
                onClick={onOpenAsk}
                className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-2xl border border-[#27272A]/80 bg-[#111114]/80 px-3.5 py-2.5 text-left transition-colors hover:border-[#3F3F46]"
            >
                <div className="flex min-w-0 items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" />
                    <span className="truncate text-xs text-[#A1A1AA]">{insightLine}</span>
                </div>
                <span className="shrink-0 font-mono text-[10px] font-semibold text-[#FAFAFA]">Ask →</span>
            </motion.button>

            </motion.div>

            {/* Daily Weight Log Bottom Sheet (outside transformed page container for true fixed 60fps) */}
            <AnimatePresence>
                {weightSheetOpen && (
                    <motion.div
                        key="today-weight-sheet"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.16 }}
                        className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
                    >
                        <div
                            onClick={() => setWeightSheetOpen(false)}
                            className="fixed inset-0 bg-black/80"
                        />
                        <motion.form
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={SPRING_SHEET}
                            onSubmit={submitWeight}
                            className="safe-bottom relative z-10 w-full max-w-sm space-y-4 rounded-t-[26px] border-t border-[#3F3F46] bg-[#111114] p-5 will-change-transform sm:rounded-[26px] sm:border"
                        >
                            <div className="mx-auto h-1 w-10 rounded-full bg-[#3F3F46] sm:hidden" />

                            <div className="flex items-start justify-between">
                                <div>
                                    <div className="font-mono text-[10px] font-semibold tracking-widest text-[#71717A]">
                                        DAILY WEIGHT CHECK-IN
                                    </div>
                                    <h3 className="mt-0.5 text-lg font-semibold text-[#FAFAFA]">Log Body Weight</h3>
                                    <p className="mt-0.5 font-mono text-[10px] text-[#A1A1AA] tabular-nums">
                                        Start {weight.profile_baseline ?? '—'} kg · Target{' '}
                                        {profile?.target_weight_kg ?? '—'} kg
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setWeightSheetOpen(false)}
                                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#A1A1AA] hover:bg-[#18181B]"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            <div className="grid grid-cols-2 gap-2.5">
                                <div>
                                    <label className="mb-1 block font-mono text-[9.5px] text-[#71717A]">
                                        WEIGHT (KG)
                                    </label>
                                    <input
                                        type="number"
                                        step="0.1"
                                        min="30"
                                        max="250"
                                        required
                                        autoFocus
                                        value={weightInput}
                                        onChange={(e) => setWeightInput(e.target.value)}
                                        className="h-11 w-full rounded-xl border border-[#3F3F46] bg-[#09090B] px-3 font-mono text-base font-bold text-[#FAFAFA] tabular-nums focus:border-[#FAFAFA] focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block font-mono text-[9.5px] text-[#71717A]">DATE</label>
                                    <input
                                        type="date"
                                        max={todayDate}
                                        value={weightDate}
                                        onChange={(e) => setWeightDate(e.target.value)}
                                        className="h-11 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-2.5 font-mono text-xs text-[#FAFAFA] focus:border-[#FAFAFA] focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="flex gap-2.5 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setWeightSheetOpen(false)}
                                    className="h-12 flex-1 cursor-pointer rounded-xl border border-[#27272A] bg-[#18181B] text-xs font-semibold text-[#A1A1AA]"
                                >
                                    Cancel
                                </button>
                                <motion.button
                                    whileTap={TACTILE_TAP}
                                    type="submit"
                                    className="h-12 flex-1 cursor-pointer rounded-xl bg-[#FAFAFA] text-xs font-semibold text-[#09090B]"
                                >
                                    Save Weight
                                </motion.button>
                            </div>
                        </motion.form>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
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
