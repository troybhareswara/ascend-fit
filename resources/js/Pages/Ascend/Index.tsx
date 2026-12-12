import React, { useMemo, useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, ChevronLeft, ChevronRight, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { AppLayout } from '@/layouts/AppLayout';
import { MuscleMapSvg, type MuscleStat } from '@/components/MuscleMapSvg';
import { cardVariants, EASE_ASCEND, pageVariants, slideHorizontalVariants, SPRING_SNAPPY, TACTILE_TAP } from '@/lib/motion';
import type { SharedProps } from '@/types/ascend';

interface CalendarDay {
    date: string;
    day_num: number;
    dow?: string;
    is_today: boolean;
    is_scheduled_gym?: boolean;
    scheduled_routine_name?: string | null;
    has_gym: boolean;
    has_strava: boolean;
    photos_count?: number;
    workouts: { id: number; name: string; duration_min: number; volume_kg: number; pr_count: number; photos_count: number }[];
    strava: { name: string; sport_type: string; distance_km: number; calories: number }[];
    calories: number;
    protein_g: number;
}

interface HeatmapCell {
    date: string;
    label: string;
    in_year: boolean;
    is_today: boolean;
    is_scheduled_gym?: boolean;
    level: number;
    volume_kg: number;
    sessions_count: number;
    summary: string | null;
}

interface Props {
    initialTab: 'muscles' | 'calendar' | 'goals';
    muscleMap: {
        range: 'week' | 'month' | 'year' | 'all';
        mode: 'target' | 'distribution';
        muscles: Record<string, MuscleStat>;
    };
    calendar: {
        month_label: string;
        month_param: string;
        gym_days?: number[];
        week: CalendarDay[];
        month_days: (CalendarDay | null)[];
        heatmap: HeatmapCell[];
        year_heatmap: {
            year: number;
            months: {
                month: number;
                label: string;
                leading_blanks: number;
                active_count: number;
                days: HeatmapCell[];
            }[];
            weeks: HeatmapCell[][];
            month_markers: { label: string; col: number }[];
            available_years: number[];
            total_sessions: number;
            total_tonnage: number;
            active_days: number;
            total_prs: number;
        };
        all_time: {
            total_workouts: number;
            total_tonnage: number;
            current_streak: number;
            longest_streak: number;
            avg_per_week: number;
            total_prs: number;
        };
    };
    weightLogs: { id: number; logged_date: string; weight_kg: number }[];
    strengthGoals: { id: number; exercise_name: string; current_kg: number; target_kg: number }[];
    proofPhotos: { id: number; url: string; created_at: string; workout?: { name: string; total_volume_kg: number } }[];
}

const HEAT_LEVELS = ['#18181B', '#27272A', '#52525B', '#A1A1AA', '#FAFAFA'];

function AscendContent({ initialTab, muscleMap, calendar, weightLogs, strengthGoals, proofPhotos }: Props) {
    const { props } = usePage<SharedProps>();
    const [tab, setTab] = useState<'muscles' | 'calendar' | 'goals'>(initialTab || 'muscles');
    const [tabDir, setTabDir] = useState(1);
    const [yearDir, setYearDir] = useState(1);
    const [selectedMuscle, setSelectedMuscle] = useState('chest');

    const switchMainTab = (next: 'muscles' | 'calendar' | 'goals') => {
        const order = { muscles: 0, calendar: 1, goals: 2 };
        setTabDir(order[next] >= order[tab] ? 1 : -1);
        setTab(next);
    };
    const [calMode, setCalMode] = useState<'week' | 'month' | 'year' | 'all'>('month');
    const [selectedDay, setSelectedDay] = useState<CalendarDay | null>(
        () => calendar.month_days.find((d) => d?.is_today) ?? calendar.week[calendar.week.length - 1] ?? null
    );
    const [selectedHeatCell, setSelectedHeatCell] = useState<HeatmapCell | null>(
        () => calendar.heatmap.find((c) => c.is_today) ?? calendar.heatmap.find((c) => c.sessions_count > 0) ?? null
    );
    const [addingGoal, setAddingGoal] = useState(false);

    const goalForm = useForm({
        exercise_name: '',
        current_kg: 80,
        target_kg: 100,
    });

    const activeMuscle = muscleMap.muscles[selectedMuscle] ?? Object.values(muscleMap.muscles)[0];
    const sortedMuscles = useMemo(
        () => Object.values(muscleMap.muscles).sort((a, b) => b.percentage - a.percentage),
        [muscleMap.muscles]
    );

    const switchMuscleRange = (range: 'week' | 'month' | 'year' | 'all') => {
        router.get('/ascend', { tab: 'muscles', range }, { preserveState: true, preserveScroll: true });
    };

    const switchHeatmapYear = (year: number) => {
        setYearDir(year >= calendar.year_heatmap.year ? 1 : -1);
        router.get(
            '/ascend',
            { tab: 'calendar', year, month: calendar.month_param },
            {
                preserveState: true,
                preserveScroll: true,
                onSuccess: () => setSelectedHeatCell(null),
            }
        );
    };

    // Weight SVG polyline points
    const weightPath = useMemo(() => {
        if (weightLogs.length < 2) return null;
        const vals = weightLogs.map((w) => w.weight_kg);
        const min = Math.min(...vals) - 0.8;
        const max = Math.max(...vals) + 0.8;
        const span = Math.max(0.5, max - min);
        return weightLogs
            .map((w, i) => {
                const x = 8 + (i / (weightLogs.length - 1)) * 308;
                const y = 56 - ((w.weight_kg - min) / span) * 46;
                return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
            })
            .join(' ');
    }, [weightLogs]);

    return (
        <motion.div variants={pageVariants} initial="initial" animate="animate" className="space-y-4 pb-6">
            {/* Header + 3-way Sub-Nav */}
            <motion.header variants={cardVariants} className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <h1 className="text-2xl font-bold tracking-tight text-[#FAFAFA]">Ascend</h1>
                <div className="flex items-center gap-1 rounded-xl border border-[#27272A] bg-[#111114] p-1">
                    {(
                        [
                            ['muscles', 'Muscles'],
                            ['calendar', 'Calendar'],
                            ['goals', 'Goals'],
                        ] as const
                    ).map(([k, label]) => (
                        <button
                            key={k}
                            onClick={() => switchMainTab(k)}
                            className={`relative h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold transition-colors ${
                                tab === k ? 'text-[#09090B]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                            }`}
                        >
                            {tab === k && (
                                <motion.span
                                    layoutId="ascend-subtab"
                                    transition={SPRING_SNAPPY}
                                    className="absolute inset-0 rounded-lg bg-[#FAFAFA]"
                                />
                            )}
                            <span className="relative z-10">{label}</span>
                        </button>
                    ))}
                </div>
            </motion.header>

            <AnimatePresence mode="wait" custom={tabDir}>
                {/* ========================================================= */}
                {/* TAB A: INTERACTIVE MUSCLE MAP (%)                         */}
                {/* ========================================================= */}
                {tab === 'muscles' && (
                    <motion.div
                        key="tab-muscles"
                        custom={tabDir}
                        variants={slideHorizontalVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        className="space-y-3.5"
                    >
                        {/* Range Filter Pills */}
                        <div className="flex gap-1.5 overflow-x-auto pb-1">
                            {(
                                [
                                    ['week', 'This Week (% Target)'],
                                    ['month', 'Month'],
                                    ['year', 'Year'],
                                    ['all', 'All-Time (% Share)'],
                                ] as const
                            ).map(([r, label]) => (
                                <button
                                    key={r}
                                    onClick={() => switchMuscleRange(r)}
                                    className={`h-8 shrink-0 cursor-pointer rounded-full border px-3 font-mono text-[10px] font-semibold transition-colors ${
                                        muscleMap.range === r
                                            ? 'border-[#FAFAFA] bg-[#18181B] text-[#FAFAFA]'
                                            : 'border-[#27272A] bg-[#111114] text-[#A1A1AA]'
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>

                        {/* Front & Back SVG Muscle Map Card */}
                        <section className="rounded-[20px] border border-[#27272A] bg-[#111114] p-4">
                            <div className="mb-3 flex items-center justify-between">
                                <span className="font-mono text-[10px] font-semibold tracking-widest text-[#A1A1AA]">
                                    FRONT &amp; BACK ANATOMY
                                </span>
                                <div className="flex items-center gap-1 font-mono text-[9px] text-[#71717A]">
                                    <span>0%</span>
                                    {['#27272A', '#52525B', '#A1A1AA', '#FAFAFA'].map((c) => (
                                        <span key={c} style={{ backgroundColor: c }} className="h-2.5 w-2.5 rounded-[2px]" />
                                    ))}
                                    <span className="text-[#FAFAFA]">100%</span>
                                </div>
                            </div>

                            <MuscleMapSvg
                                muscles={muscleMap.muscles}
                                selectedKey={selectedMuscle}
                                onSelect={setSelectedMuscle}
                            />
                        </section>

                        {/* Selected Muscle Detail Card */}
                        {activeMuscle && (
                            <motion.section
                                key={activeMuscle.key}
                                initial={{ opacity: 0, scale: 0.98 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ duration: 0.22 }}
                                className="rounded-2xl border border-[#22C55E]/70 bg-[#18181B] p-4"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[#22C55E] uppercase">
                                        SELECTED · {activeMuscle.label}
                                    </span>
                                    <span className="font-mono text-lg font-bold text-[#22C55E] tabular-nums">
                                        {activeMuscle.percentage}%
                                    </span>
                                </div>
                                <div className="mt-1 font-mono text-[11px] text-[#FAFAFA] tabular-nums">
                                    {activeMuscle.sets} / {activeMuscle.target_sets} sets ·{' '}
                                    {activeMuscle.volume_kg.toLocaleString()} kg vol · {activeMuscle.recovery}
                                </div>
                                {activeMuscle.exercises.length > 0 && (
                                    <div className="mt-2 flex flex-wrap gap-1.5">
                                        {activeMuscle.exercises.map((ex) => (
                                            <span
                                                key={ex}
                                                className="rounded-md bg-[#09090B] px-2 py-0.5 font-mono text-[9.5px] text-[#A1A1AA]"
                                            >
                                                {ex}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </motion.section>
                        )}

                        {/* Accessible Direct Percentage Breakdown */}
                        <section className="space-y-2.5 rounded-2xl border border-[#27272A] bg-[#111114] p-4">
                            <div className="font-mono text-[10px] font-semibold tracking-widest text-[#71717A]">
                                MUSCLE BREAKDOWN ({muscleMap.mode === 'target' ? '% WEEKLY TARGET' : '% WORKOUT SHARE'})
                            </div>
                            {sortedMuscles.slice(0, 8).map((m) => {
                                const low = muscleMap.mode === 'target' && m.percentage > 0 && m.percentage <= 35;
                                const done = muscleMap.mode === 'target' && m.percentage >= 100;
                                return (
                                    <button
                                        key={m.key}
                                        onClick={() => setSelectedMuscle(m.key)}
                                        className="block w-full cursor-pointer space-y-1.5 text-left"
                                    >
                                        <div className="flex items-center justify-between text-xs">
                                            <span className={low ? 'font-medium text-[#F59E0B]' : 'font-medium text-[#FAFAFA]'}>
                                                {m.label} {low ? '(Under-trained)' : ''}
                                            </span>
                                            <span
                                                className={`font-mono text-[11px] font-semibold tabular-nums ${
                                                    done
                                                        ? 'text-[#22C55E]'
                                                        : low
                                                          ? 'text-[#F59E0B]'
                                                          : 'text-[#A1A1AA]'
                                                }`}
                                            >
                                                {m.sets}
                                                {muscleMap.mode === 'target' ? `/${m.target_sets}` : ''} sets · {m.percentage}%
                                            </span>
                                        </div>
                                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#202024]">
                                            <motion.div
                                                initial={{ width: 0 }}
                                                animate={{ width: `${Math.max(2, m.percentage)}%` }}
                                                transition={{ duration: 0.5, ease: EASE_ASCEND }}
                                                className={`h-full rounded-full ${
                                                    done
                                                        ? 'bg-[#22C55E]'
                                                        : low
                                                          ? 'bg-[#F59E0B]'
                                                          : m.percentage >= 70
                                                            ? 'bg-[#FAFAFA]'
                                                            : 'bg-[#71717A]'
                                                }`}
                                            />
                                        </div>
                                    </button>
                                );
                            })}
                        </section>
                    </motion.div>
                )}

                {/* ========================================================= */}
                {/* TAB B: WORKOUT CALENDAR (WEEK · MONTH · YEAR · ALL-TIME)  */}
                {/* ========================================================= */}
                {tab === 'calendar' && (
                    <motion.div
                        key="tab-calendar"
                        custom={tabDir}
                        variants={slideHorizontalVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        className="space-y-3.5"
                    >
                        {/* Period Switcher with spring sliding pill */}
                        <div className="grid grid-cols-4 gap-1 rounded-2xl border border-[#27272A] bg-[#111114] p-1">
                            {(
                                [
                                    ['week', 'Week'],
                                    ['month', 'Month'],
                                    ['year', 'Year'],
                                    ['all', 'All-Time'],
                                ] as const
                            ).map(([m, label]) => (
                                <button
                                    key={m}
                                    onClick={() => setCalMode(m)}
                                    className={`relative h-9 cursor-pointer rounded-xl font-mono text-[11px] font-semibold transition-colors ${
                                        calMode === m ? 'text-[#09090B]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                                    }`}
                                >
                                    {calMode === m && (
                                        <motion.span
                                            layoutId="cal-mode-pill"
                                            transition={SPRING_SNAPPY}
                                            className="absolute inset-0 rounded-xl bg-[#FAFAFA]"
                                        />
                                    )}
                                    <span className="relative z-10">{label}</span>
                                </button>
                            ))}
                        </div>

                        {/* Week Detail View */}
                        {calMode === 'week' && (
                            <section className="space-y-2 rounded-2xl border border-[#27272A] bg-[#111114] p-4">
                                <div className="font-mono text-[10px] font-semibold tracking-widest text-[#71717A]">
                                    CURRENT WEEK BREAKDOWN
                                </div>
                                {calendar.week.map((day) => (
                                    <div
                                        key={day.date}
                                        className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                                            day.is_today
                                                ? 'border-[#FAFAFA] bg-[#18181B]'
                                                : 'border-[#27272A] bg-[#09090B]'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className="w-9 font-mono text-xs font-bold text-[#FAFAFA]">
                                                {day.dow} {day.day_num}
                                            </span>
                                            <div className="text-xs">
                                                {day.workouts.length > 0 ? (
                                                    <span className="font-semibold text-[#FAFAFA]">
                                                        {day.workouts.map((w) => w.name).join(', ')}
                                                    </span>
                                                ) : day.strava.length > 0 ? (
                                                    <span className="font-medium text-[#FC4C02]">
                                                        Cardio · {day.strava[0].name}
                                                    </span>
                                                ) : day.is_scheduled_gym ? (
                                                    <span className="font-mono text-[11px] text-[#A1A1AA]">
                                                        Scheduled · {day.scheduled_routine_name ?? 'Gym Day'}
                                                    </span>
                                                ) : (
                                                    <span className="text-[#71717A]">Planned Rest Day</span>
                                                )}
                                            </div>
                                        </div>
                                        <span className="font-mono text-[10.5px] text-[#A1A1AA] tabular-nums">
                                            {day.calories > 0 ? `${day.calories} kcal` : '—'}
                                        </span>
                                    </div>
                                ))}
                            </section>
                        )}

                        {/* Month Interactive Grid */}
                        {(calMode === 'month' || calMode === 'all') && (
                            <section className="rounded-2xl border border-[#27272A] bg-[#111114] p-4">
                                <div className="mb-3 flex items-center justify-between">
                                    <span className="text-sm font-semibold text-[#FAFAFA]">
                                        {calendar.month_label}
                                    </span>
                                    <span className="font-mono text-[10px] text-[#A1A1AA]">
                                        White = Gym · Orange = GPS Run
                                    </span>
                                </div>
                                <div className="mb-1.5 grid grid-cols-7 text-center font-mono text-[9.5px] text-[#71717A]">
                                    {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                                        <span key={i}>{d}</span>
                                    ))}
                                </div>
                                <div className="grid grid-cols-7 gap-1.5">
                                    {calendar.month_days.map((day, idx) =>
                                        day === null ? (
                                            <div key={`blank-${idx}`} />
                                        ) : (
                                            <button
                                                key={day.date}
                                                onClick={() => setSelectedDay(day)}
                                                className={`flex flex-col items-center gap-1 rounded-xl border py-2 transition-colors cursor-pointer ${
                                                    selectedDay?.date === day.date
                                                        ? 'border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B]'
                                                        : day.has_gym
                                                          ? 'border-[#3F3F46] bg-[#18181B] text-[#FAFAFA]'
                                                          : 'border-transparent bg-[#09090B] text-[#71717A] hover:border-[#27272A]'
                                                }`}
                                            >
                                                <span className="font-mono text-[11px] font-semibold tabular-nums">
                                                    {day.day_num}
                                                </span>
                                                <div className="flex items-center gap-0.5">
                                                    {day.has_gym && (
                                                        <span
                                                            className={`h-1.5 w-1.5 rounded-full ${
                                                                selectedDay?.date === day.date
                                                                    ? 'bg-[#22C55E]'
                                                                    : 'bg-[#FAFAFA]'
                                                            }`}
                                                        />
                                                    )}
                                                    {day.has_strava && (
                                                        <span className="h-1.5 w-1.5 rounded-full bg-[#FC4C02]" />
                                                    )}
                                                    {!day.has_gym && !day.has_strava && day.is_scheduled_gym && (
                                                        <span
                                                            className={`h-1.5 w-1.5 rounded-full border ${
                                                                selectedDay?.date === day.date
                                                                    ? 'border-[#09090B]/50'
                                                                    : 'border-[#52525B]'
                                                            }`}
                                                        />
                                                    )}
                                                    {(day.photos_count ?? 0) > 0 && (
                                                        <Camera className="h-2.5 w-2.5 opacity-75" />
                                                    )}
                                                </div>
                                            </button>
                                        )
                                    )}
                                </div>

                                {/* Selected Day Detail Drawer */}
                                {selectedDay && (
                                    <div className="mt-3 rounded-xl border border-[#3F3F46] bg-[#18181B] px-3.5 py-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-semibold text-[#FAFAFA]">
                                                {selectedDay.date} ·{' '}
                                                {selectedDay.workouts[0]?.name ??
                                                    selectedDay.strava[0]?.name ??
                                                    (selectedDay.is_scheduled_gym
                                                        ? `Scheduled: ${selectedDay.scheduled_routine_name ?? 'Gym Day'}`
                                                        : 'Planned Rest Day')}
                                            </span>
                                            <span className="font-mono text-[10px] text-[#A1A1AA]">
                                                {selectedDay.calories > 0 ? `${selectedDay.calories} kcal` : 'No meals'}
                                            </span>
                                        </div>
                                        {selectedDay.workouts.map((w) => (
                                            <div key={w.id} className="mt-1 font-mono text-[10.5px] text-[#A1A1AA]">
                                                {w.duration_min}m · {Math.round(w.volume_kg).toLocaleString()} kg ·{' '}
                                                {w.pr_count} PR · {w.photos_count} Proof Photo
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </section>
                        )}

                        {/* Full-Year Aesthetic 365-Day Heatmap (2026, 2027, 2028...) */}
                        <section className="space-y-3 rounded-2xl border border-[#27272A] bg-[#111114] p-4">
                            {/* Year Selector Header */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <div className="font-mono text-[10px] font-semibold tracking-widest text-[#71717A]">
                                        ANNUAL CONSISTENCY HEATMAP
                                    </div>
                                    <div className="mt-0.5 font-mono text-xs text-[#A1A1AA] tabular-nums">
                                        {calendar.year_heatmap.total_sessions} sessions ·{' '}
                                        {calendar.year_heatmap.total_tonnage} tons ·{' '}
                                        {calendar.year_heatmap.active_days} active days
                                    </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-1 rounded-xl border border-[#27272A] bg-[#09090B] p-0.5">
                                    <button
                                        type="button"
                                        aria-label="Previous year"
                                        onClick={() => switchHeatmapYear(calendar.year_heatmap.year - 1)}
                                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#A1A1AA] transition-colors hover:bg-[#18181B] hover:text-[#FAFAFA]"
                                    >
                                        <ChevronLeft className="h-3.5 w-3.5" />
                                    </button>
                                    <span className="min-w-[48px] text-center font-mono text-[11px] font-bold text-[#FAFAFA] tabular-nums">
                                        {calendar.year_heatmap.year}
                                    </span>
                                    <button
                                        type="button"
                                        aria-label="Next year"
                                        onClick={() => switchHeatmapYear(calendar.year_heatmap.year + 1)}
                                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#A1A1AA] transition-colors hover:bg-[#18181B] hover:text-[#FAFAFA]"
                                    >
                                        <ChevronRight className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            </div>

                            {/* All 12 Months Visible At Once with Directional Year Slide */}
                            <AnimatePresence mode="wait" custom={yearDir}>
                                <motion.div
                                    key={calendar.year_heatmap.year}
                                    custom={yearDir}
                                    variants={slideHorizontalVariants}
                                    initial="initial"
                                    animate="animate"
                                    exit="exit"
                                    className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-2.5"
                                >
                                    {calendar.year_heatmap.months.map((m) => (
                                        <div
                                            key={m.month}
                                            className="rounded-xl border border-[#27272A]/80 bg-[#09090B] p-2"
                                        >
                                            <div className="mb-1.5 flex items-center justify-between">
                                                <span className="font-mono text-[9.5px] font-bold tracking-wider text-[#D4D4D8]">
                                                    {m.label}
                                                </span>
                                                {m.active_count > 0 && (
                                                    <span className="font-mono text-[8.5px] font-semibold text-[#71717A] tabular-nums">
                                                        {m.active_count}d
                                                    </span>
                                                )}
                                            </div>

                                            <div className="grid grid-cols-7 gap-[2.5px]">
                                                {Array.from({ length: m.leading_blanks }).map((_, bIdx) => (
                                                    <div key={`b-${m.month}-${bIdx}`} className="aspect-square w-full" />
                                                ))}
                                                {m.days.map((cell) => (
                                                    <button
                                                        key={cell.date}
                                                        type="button"
                                                        onClick={() => setSelectedHeatCell(cell)}
                                                        title={`${cell.label}${cell.summary ? ` · ${cell.summary}` : ''}`}
                                                        style={{ backgroundColor: HEAT_LEVELS[cell.level] }}
                                                        className={`aspect-square w-full cursor-pointer rounded-[2px] transition-transform hover:scale-125 ${
                                                            selectedHeatCell?.date === cell.date
                                                                ? 'ring-1 ring-[#FAFAFA]'
                                                                : cell.is_today
                                                                  ? 'ring-1 ring-[#22C55E]'
                                                                  : cell.level === 4
                                                                    ? 'shadow-[0_0_5px_rgba(250,250,250,0.45)]'
                                                                    : ''
                                                        }`}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </motion.div>
                            </AnimatePresence>

                            {/* Footer Legend + Tapped Day Detail */}
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#27272A]/80 pt-2.5">
                                <div className="font-mono text-[10px] text-[#A1A1AA]">
                                    {selectedHeatCell ? (
                                        <span>
                                            <strong className="text-[#FAFAFA]">{selectedHeatCell.label}</strong>
                                            {' · '}
                                            {selectedHeatCell.summary
                                                ? `${selectedHeatCell.summary}${
                                                      selectedHeatCell.volume_kg > 0
                                                          ? ` (${selectedHeatCell.volume_kg.toLocaleString()} kg)`
                                                          : ''
                                                  }`
                                                : selectedHeatCell.is_scheduled_gym
                                                  ? 'Scheduled Gym Day'
                                                  : 'Rest Day'}
                                        </span>
                                    ) : (
                                        <span>Tap any square to inspect day details</span>
                                    )}
                                </div>

                                <div className="flex items-center gap-1 font-mono text-[9px] text-[#71717A]">
                                    <span>Less</span>
                                    {HEAT_LEVELS.map((c) => (
                                        <span
                                            key={c}
                                            style={{ backgroundColor: c }}
                                            className="h-2.5 w-2.5 rounded-[2px] border border-[#27272A]"
                                        />
                                    ))}
                                    <span className="text-[#FAFAFA]">More</span>
                                </div>
                            </div>
                        </section>

                        {/* All-Time Overall Statistics */}
                        <section className="grid grid-cols-2 gap-2.5">
                            {[
                                ['ALL-TIME WORKOUTS', `${calendar.all_time.total_workouts} sessions`],
                                ['TOTAL TONNAGE', `${calendar.all_time.total_tonnage} tons`],
                                ['LONGEST STREAK', `${calendar.all_time.longest_streak} days`],
                                ['AVG FREQUENCY', `${calendar.all_time.avg_per_week}x / week`],
                            ].map(([k, v]) => (
                                <div key={k} className="rounded-2xl border border-[#27272A] bg-[#111114] p-3.5">
                                    <div className="font-mono text-[9px] text-[#71717A]">{k}</div>
                                    <div className="mt-1 font-mono text-base font-bold text-[#FAFAFA] tabular-nums">
                                        {v}
                                    </div>
                                </div>
                            ))}
                        </section>
                    </motion.div>
                )}

                {/* ========================================================= */}
                {/* TAB C: GOALS, WEIGHT TREND & PROOF PHOTO GALLERY          */}
                {/* ========================================================= */}
                {tab === 'goals' && (
                    <motion.div
                        key="tab-goals"
                        custom={tabDir}
                        variants={slideHorizontalVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        className="space-y-4"
                    >
                        {/* Weight Trend Card */}
                        <section className="rounded-2xl border border-[#27272A] bg-[#111114] p-4">
                            <div className="mb-3 flex items-center justify-between">
                                <span className="font-mono text-[10px] font-semibold tracking-widest text-[#A1A1AA]">
                                    BODY WEIGHT · {(props.profile?.goal_mode ?? 'cut').toUpperCase()} GOAL
                                </span>
                                <span className="font-mono text-xs font-bold text-[#22C55E] tabular-nums">
                                    {props.profile?.current_weight_kg} → {props.profile?.target_weight_kg} kg
                                </span>
                            </div>

                            {weightPath ? (
                                <svg viewBox="0 0 324 68" className="w-full" fill="none">
                                    <line x1="0" y1="58" x2="324" y2="58" stroke="#3F3F46" strokeDasharray="4 4" />
                                    <motion.path
                                        initial={{ pathLength: 0 }}
                                        animate={{ pathLength: 1 }}
                                        transition={{ duration: 0.9, ease: EASE_ASCEND }}
                                        d={weightPath}
                                        stroke="#FAFAFA"
                                        strokeWidth="2.2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            ) : (
                                <div className="py-5 text-center font-mono text-xs text-[#71717A]">
                                    Log at least 2 days of body weight to see your trend chart.
                                </div>
                            )}
                        </section>

                        {/* Strength PR Milestones */}
                        <section className="space-y-3 rounded-2xl border border-[#27272A] bg-[#111114] p-4">
                            <div className="flex items-center justify-between">
                                <span className="font-mono text-[10px] font-semibold tracking-widest text-[#A1A1AA]">
                                    STRENGTH PR MILESTONES
                                </span>
                                <button
                                    onClick={() => setAddingGoal(!addingGoal)}
                                    className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10.5px] font-semibold text-[#FAFAFA]"
                                >
                                    <Plus className="h-3 w-3" /> Add Goal
                                </button>
                            </div>

                            {addingGoal && (
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        goalForm.post('/ascend/strength-goals', {
                                            onSuccess: () => {
                                                setAddingGoal(false);
                                                goalForm.reset();
                                            },
                                        });
                                    }}
                                    className="grid grid-cols-3 gap-2 rounded-xl border border-[#27272A] bg-[#09090B] p-3"
                                >
                                    <input
                                        type="text"
                                        required
                                        placeholder="Exercise"
                                        value={goalForm.data.exercise_name}
                                        onChange={(e) => goalForm.setData('exercise_name', e.target.value)}
                                        className="col-span-3 h-9 rounded-lg border border-[#27272A] bg-[#111114] px-2.5 text-xs text-[#FAFAFA]"
                                    />
                                    <input
                                        type="number"
                                        step="0.5"
                                        placeholder="Now kg"
                                        value={goalForm.data.current_kg}
                                        onChange={(e) => goalForm.setData('current_kg', parseFloat(e.target.value) || 0)}
                                        className="h-9 rounded-lg border border-[#27272A] bg-[#111114] px-2.5 font-mono text-xs text-[#FAFAFA]"
                                    />
                                    <input
                                        type="number"
                                        step="0.5"
                                        placeholder="Target kg"
                                        value={goalForm.data.target_kg}
                                        onChange={(e) => goalForm.setData('target_kg', parseFloat(e.target.value) || 0)}
                                        className="h-9 rounded-lg border border-[#27272A] bg-[#111114] px-2.5 font-mono text-xs text-[#FAFAFA]"
                                    />
                                    <button
                                        type="submit"
                                        className="h-9 cursor-pointer rounded-lg bg-[#FAFAFA] text-xs font-semibold text-[#09090B]"
                                    >
                                        Save
                                    </button>
                                </form>
                            )}

                            {strengthGoals.map((g) => {
                                const pct = Math.min(100, Math.round((g.current_kg / Math.max(1, g.target_kg)) * 100));
                                return (
                                    <div key={g.id} className="space-y-1.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-medium text-[#FAFAFA]">{g.exercise_name}</span>
                                            <div className="flex items-center gap-2">
                                                <span className="font-mono font-semibold text-[#FAFAFA] tabular-nums">
                                                    {g.current_kg} / {g.target_kg} kg
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        router.patch(
                                                            `/ascend/strength-goals/${g.id}`,
                                                            { current_kg: Math.round((g.current_kg + 2.5) * 10) / 10 },
                                                            { preserveScroll: true }
                                                        )
                                                    }
                                                    className="cursor-pointer rounded-md border border-[#27272A] bg-[#18181B] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#FAFAFA]"
                                                >
                                                    +2.5
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        router.delete(`/ascend/strength-goals/${g.id}`, {
                                                            preserveScroll: true,
                                                        })
                                                    }
                                                    aria-label={`Delete ${g.exercise_name} goal`}
                                                    className="cursor-pointer p-0.5 text-[#52525B] hover:text-[#EF4444]"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#202024]">
                                            <motion.div
                                                initial={{ width: 0 }}
                                                animate={{ width: `${pct}%` }}
                                                transition={{ duration: 0.6, ease: EASE_ASCEND }}
                                                className="h-full rounded-full bg-[#FAFAFA]"
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </section>

                        {/* Workout Proof Photo Gallery Timeline */}
                        <section className="space-y-3 rounded-2xl border border-[#27272A] bg-[#111114] p-4">
                            <div className="flex items-center justify-between">
                                <span className="font-mono text-[10px] font-semibold tracking-widest text-[#A1A1AA]">
                                    PROOF PHOTO GALLERY ({proofPhotos.length})
                                </span>
                                <RefreshCw className="h-3.5 w-3.5 text-[#71717A]" />
                            </div>
                            {proofPhotos.length === 0 ? (
                                <div className="py-5 text-center text-xs text-[#71717A]">
                                    Workout proof photos uploaded at Finish Workout will appear chronologically here.
                                </div>
                            ) : (
                                <div className="grid grid-cols-3 gap-2">
                                    {proofPhotos.map((ph) => (
                                        <div
                                            key={ph.id}
                                            className="group relative aspect-square overflow-hidden rounded-xl border border-[#27272A]"
                                        >
                                            <img src={ph.url} alt="Workout proof" className="h-full w-full object-cover" />
                                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-1.5 font-mono text-[8.5px] text-[#FAFAFA]">
                                                {ph.workout?.name ?? 'Workout'}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}

export default function AscendPage(props: Props) {
    return (
        <>
            <Head title="Ascend" />
            <AppLayout activeTab="ascend">
                <AscendContent {...props} />
            </AppLayout>
        </>
    );
}
