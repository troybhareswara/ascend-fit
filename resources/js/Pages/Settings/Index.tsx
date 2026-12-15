import React from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { motion } from 'framer-motion';
import { CalendarDays, CheckCircle2, ChevronDown, KeyRound, LogOut, Navigation, Shield, Sparkles, UserCog } from 'lucide-react';
import { AppLayout } from '@/layouts/AppLayout';
import { cardVariants, pageVariants, TACTILE_TAP } from '@/lib/motion';
import type { SharedProps } from '@/types/ascend';

interface RoutineOption {
    id: number;
    name: string;
    muscles_summary: string;
}

interface SettingsProps {
    routines: RoutineOption[];
    weeklySchedule: Record<string, string>;
}

const WEEKDAYS: { key: string; short: string; full: string }[] = [
    { key: '1', short: 'MON', full: 'Monday' },
    { key: '2', short: 'TUE', full: 'Tuesday' },
    { key: '3', short: 'WED', full: 'Wednesday' },
    { key: '4', short: 'THU', full: 'Thursday' },
    { key: '5', short: 'FRI', full: 'Friday' },
    { key: '6', short: 'SAT', full: 'Saturday' },
    { key: '7', short: 'SUN', full: 'Sunday' },
];

const VISION_MODEL_OPTIONS = [
    { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash (Auto: 3.8 → 3.6 → 3.5 Lite)' },
    { id: 'gemini-3.6-flash', label: 'gemini-3.6-flash (Auto: 3.6 → 3.5 Lite)' },
    { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite (High-quota 500 RPD)' },
] as const;

const VALID_VISION_IDS = new Set<string>(VISION_MODEL_OPTIONS.map((m) => m.id));

function SettingsContent({ routines = [], weeklySchedule = {} }: SettingsProps) {
    const { props } = usePage<SharedProps>();
    const user = props.auth.user;
    const profile = props.profile;
    const integrations = props.integrations;

    const initialVision =
        integrations?.gemini_vision_model && VALID_VISION_IDS.has(integrations.gemini_vision_model)
            ? integrations.gemini_vision_model
            : 'gemini-3.8-flash';

    const geminiForm = useForm({
        gemini_api_key: '',
        gemini_vision_model: initialVision,
        gemini_chat_model: 'gemini-3.1-flash-lite',
    });

    const scheduleForm = useForm<{ gym_schedule: Record<string, string> }>({
        gym_schedule: {
            '1': weeklySchedule['1'] ?? 'rest',
            '2': weeklySchedule['2'] ?? 'rest',
            '3': weeklySchedule['3'] ?? 'rest',
            '4': weeklySchedule['4'] ?? 'rest',
            '5': weeklySchedule['5'] ?? 'rest',
            '6': weeklySchedule['6'] ?? 'rest',
            '7': weeklySchedule['7'] ?? 'rest',
        },
    });

    const activeGymDaysCount = Object.values(scheduleForm.data.gym_schedule).filter((v) => v !== 'rest').length;

    const setDayRoutine = (dayKey: string, value: string) => {
        scheduleForm.setData('gym_schedule', {
            ...scheduleForm.data.gym_schedule,
            [dayKey]: value,
        });
    };

    const saveSchedule = (e: React.FormEvent) => {
        e.preventDefault();
        scheduleForm.post('/settings/schedule', { preserveScroll: true });
    };

    const saveGemini = (e: React.FormEvent) => {
        e.preventDefault();
        geminiForm.post('/settings/gemini', {
            preserveScroll: true,
            onSuccess: () => geminiForm.setData('gemini_api_key', ''),
        });
    };

    return (
        <motion.div variants={pageVariants} initial="initial" animate="animate" className="space-y-4 pb-8">
            <motion.header variants={cardVariants} className="flex items-center justify-between pt-2">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-[#FAFAFA]">Settings</h1>
                    <p className="font-mono text-[10.5px] text-[#71717A]">
                        {user?.email} · {user?.google_connected ? 'Google OAuth' : 'Email Account'}
                    </p>
                </div>
                <motion.button
                    whileTap={TACTILE_TAP}
                    onClick={() => router.post('/logout')}
                    className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#27272A] bg-[#111114] px-3.5 text-xs font-medium text-[#A1A1AA] hover:border-[#EF4444] hover:text-[#EF4444]"
                >
                    <LogOut className="h-3.5 w-3.5" />
                    Logout
                </motion.button>
            </motion.header>

            {/* Owner-Only Admin Control Shortcut (hidden for all other users) */}
            {user?.is_admin && (
                <motion.div variants={cardVariants}>
                    <Link
                        href="/admin"
                        className="flex items-center justify-between rounded-2xl border border-[#3F3F46] bg-[#18181B] p-4 transition-colors hover:border-[#FAFAFA]"
                    >
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#27272A] bg-[#09090B]">
                                <Shield className="h-4 w-4 text-[#22C55E]" />
                            </div>
                            <div>
                                <div className="text-sm font-semibold text-[#FAFAFA]">Admin Control Panel</div>
                                <div className="font-mono text-[10.5px] text-[#A1A1AA]">
                                    Users · Gemini Token Telemetry · System Health
                                </div>
                            </div>
                        </div>
                        <span className="font-mono text-xs text-[#FAFAFA]">Open →</span>
                    </Link>
                </motion.div>
            )}

            {/* Body Profile Shortcut */}
            <motion.section
                variants={cardVariants}
                className="flex items-center justify-between rounded-2xl border border-[#27272A] bg-[#111114] p-4"
            >
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#18181B]">
                        <UserCog className="h-5 w-5 text-[#FAFAFA]" />
                    </div>
                    <div>
                        <div className="text-sm font-semibold text-[#FAFAFA]">Body Profile &amp; Goal Mode</div>
                        <div className="font-mono text-[10.5px] text-[#A1A1AA]">
                            {profile?.current_weight_kg} kg · {profile?.height_cm} cm ·{' '}
                            {(profile?.goal_mode ?? 'cut').toUpperCase()} ({profile?.target_calories} kcal)
                        </div>
                    </div>
                </div>
                <Link
                    href="/onboarding"
                    className="flex h-9 items-center rounded-xl border border-[#3F3F46] bg-[#18181B] px-3.5 font-mono text-[11px] font-semibold text-[#FAFAFA]"
                >
                    Edit
                </Link>
            </motion.section>

            {/* Custom Weekly Routine Schedule (Per-Day Routine Assignment) */}
            <motion.form
                id="schedule"
                variants={cardVariants}
                onSubmit={saveSchedule}
                className="space-y-3 rounded-2xl border border-[#27272A] bg-[#111114] p-4 sm:p-5"
            >
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <CalendarDays className="h-4 w-4 text-[#FAFAFA]" />
                        <span className="font-mono text-[10.5px] font-semibold tracking-widest text-[#FAFAFA]">
                            WEEKLY ROUTINE SCHEDULE
                        </span>
                    </div>
                    <span className="font-mono text-[10px] font-semibold text-[#A1A1AA] tabular-nums">
                        {activeGymDaysCount} gym · {7 - activeGymDaysCount} rest
                    </span>
                </div>
                <p className="text-xs leading-relaxed text-[#A1A1AA]">
                    Assign any of your routines to specific days of the week. Today and Calendar automatically load each day&apos;s planned workout.
                </p>

                <div className="space-y-2">
                    {WEEKDAYS.map((day) => {
                        const val = scheduleForm.data.gym_schedule[day.key] ?? 'rest';
                        const isGymDay = val !== 'rest';
                        return (
                            <div
                                key={day.key}
                                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 transition-colors ${
                                    isGymDay
                                        ? 'border-[#3F3F46] bg-[#18181B]/70'
                                        : 'border-[#27272A] bg-[#09090B]'
                                }`}
                            >
                                <span
                                    className={`flex h-8 w-11 shrink-0 items-center justify-center rounded-lg font-mono text-[10px] font-bold tracking-wider ${
                                        isGymDay
                                            ? 'bg-[#FAFAFA] text-[#09090B]'
                                            : 'border border-[#27272A] bg-[#111114] text-[#71717A]'
                                    }`}
                                >
                                    {day.short}
                                </span>

                                <div className="relative flex-1">
                                    <select
                                        aria-label={`${day.full} routine`}
                                        value={val}
                                        onChange={(e) => setDayRoutine(day.key, e.target.value)}
                                        className={`h-9 w-full cursor-pointer appearance-none rounded-lg bg-transparent pr-8 pl-2 text-xs font-medium focus:outline-none ${
                                            isGymDay ? 'text-[#FAFAFA]' : 'text-[#71717A]'
                                        }`}
                                    >
                                        <option value="rest" className="bg-[#111114] text-[#A1A1AA]">
                                            Rest Day
                                        </option>
                                        {routines.map((rt) => (
                                            <option key={rt.id} value={String(rt.id)} className="bg-[#111114] text-[#FAFAFA]">
                                                {rt.name}
                                            </option>
                                        ))}
                                        <option value="quick" className="bg-[#111114] text-[#FAFAFA]">
                                            Quick Workout (Freeform)
                                        </option>
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="flex items-center justify-between pt-1">
                    <Link
                        href="/train"
                        className="font-mono text-[10.5px] font-medium text-[#A1A1AA] underline decoration-[#3F3F46] underline-offset-4 hover:text-[#FAFAFA]"
                    >
                        Manage Routines
                    </Link>
                    <motion.button
                        whileTap={TACTILE_TAP}
                        type="submit"
                        disabled={scheduleForm.processing}
                        className="h-10 cursor-pointer rounded-xl bg-[#FAFAFA] px-4 text-xs font-semibold text-[#09090B] disabled:opacity-50"
                    >
                        {scheduleForm.processing ? 'Saving...' : 'Save Schedule'}
                    </motion.button>
                </div>
            </motion.form>

            {/* Gemini AI Engine (BYOK + Auto-Detect Account Models) */}
            <motion.form
                variants={cardVariants}
                onSubmit={saveGemini}
                className="space-y-3.5 rounded-2xl border border-[#3F3F46] bg-[#111114] p-4 sm:p-5"
            >
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-[#FAFAFA]" />
                        <span className="font-mono text-[10.5px] font-semibold tracking-widest text-[#FAFAFA]">
                            GEMINI AI ENGINE (BYOK)
                        </span>
                    </div>
                    <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[9.5px] font-semibold ${
                            integrations?.gemini_connected
                                ? 'bg-[#0E2618] text-[#22C55E]'
                                : 'bg-[#2A1F0B] text-[#F59E0B]'
                        }`}
                    >
                        {integrations?.gemini_connected ? (
                            <>
                                <CheckCircle2 className="h-3 w-3" /> Synced
                            </>
                        ) : (
                            'Not Connected'
                        )}
                    </span>
                </div>

                <p className="text-xs leading-relaxed text-[#A1A1AA]">
                    Enter your Google AI Studio API key (encrypted at rest). Photo scans automatically fall back on rate limits (<span className="font-mono text-[#D4D4D8]">3.8 Flash → 3.6 Flash → 3.5 Flash Lite</span>) while Ask Ascend runs on dedicated <span className="font-mono text-[#D4D4D8]">3.1 Flash Lite</span>.
                </p>

                <div className="space-y-2">
                    <label className="block font-mono text-[9.5px] text-[#71717A]">
                        GOOGLE GEMINI API KEY {integrations?.gemini_key_masked ? `(${integrations.gemini_key_masked})` : ''}
                    </label>
                    <div className="flex gap-2">
                        <div className="flex flex-1 items-center gap-2 rounded-xl border border-[#27272A] bg-[#09090B] px-3">
                            <KeyRound className="h-3.5 w-3.5 text-[#71717A]" />
                            <input
                                type="password"
                                value={geminiForm.data.gemini_api_key}
                                onChange={(e) => geminiForm.setData('gemini_api_key', e.target.value)}
                                placeholder={
                                    integrations?.gemini_connected
                                        ? 'Leave blank to refresh model detection'
                                        : 'AIzaSy...'
                                }
                                className="h-11 w-full bg-transparent font-mono text-xs text-[#FAFAFA] placeholder-[#71717A] focus:outline-none"
                            />
                        </div>
                    </div>
                </div>

                {/* Curated Dual-Model Routing (Only 4 Approved Models) */}
                {integrations?.gemini_connected && (
                    <div className="grid gap-3 pt-1 sm:grid-cols-2">
                        <label className="space-y-1">
                            <span className="block font-mono text-[9.5px] text-[#A1A1AA]">
                                PHOTO SCAN (AUTO-FALLBACK)
                            </span>
                            <select
                                value={geminiForm.data.gemini_vision_model}
                                onChange={(e) => geminiForm.setData('gemini_vision_model', e.target.value)}
                                className="h-10 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3 font-mono text-xs text-[#FAFAFA]"
                            >
                                {VISION_MODEL_OPTIONS.map((m) => (
                                    <option key={m.id} value={m.id}>
                                        {m.label}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="space-y-1">
                            <span className="block font-mono text-[9.5px] text-[#A1A1AA]">
                                ASK ASCEND (AI COACH)
                            </span>
                            <select
                                value={geminiForm.data.gemini_chat_model}
                                onChange={(e) => geminiForm.setData('gemini_chat_model', e.target.value)}
                                className="h-10 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3 font-mono text-xs text-[#FAFAFA]"
                            >
                                <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (Dedicated Coach)</option>
                            </select>
                        </label>
                    </div>
                )}

                <div className="flex items-center justify-between pt-1">
                    <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
                        Est. usage: {(integrations?.gemini_tokens_month ?? 0).toLocaleString()} tokens
                    </span>
                    <motion.button
                        whileTap={TACTILE_TAP}
                        type="submit"
                        disabled={geminiForm.processing}
                        className="h-10 cursor-pointer rounded-xl bg-[#FAFAFA] px-4 text-xs font-semibold text-[#09090B] disabled:opacity-50"
                    >
                        {geminiForm.processing ? 'Saving...' : 'Save Gemini Settings'}
                    </motion.button>
                </div>
            </motion.form>

            {/* Built-in Ascend GPS Run Tracker Card */}
            <motion.section
                variants={cardVariants}
                className="space-y-3 rounded-2xl border border-[#27272A] bg-[#111114] p-4 sm:p-5"
            >
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Navigation className="h-4 w-4 text-[#22C55E]" />
                        <span className="font-mono text-[10.5px] font-semibold tracking-widest text-[#FAFAFA]">
                            ASCEND NATIVE GPS RUN TRACKER
                        </span>
                    </div>
                    <span className="rounded-md bg-[#0E2618] px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#22C55E]">
                        Active · Free
                    </span>
                </div>
                <p className="text-xs leading-relaxed text-[#A1A1AA]">
                    Built-in GPS route tracing, Haversine distance, live pace &amp; km splits, Obsidian Google Maps, and auto calorie sync to Fuel &amp; Calendar — zero third-party API fees.
                </p>
                <Link
                    href="/train/run"
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#3F3F46] bg-[#18181B] text-xs font-semibold text-[#FAFAFA] transition-colors hover:border-[#FAFAFA]"
                >
                    <Navigation className="h-3.5 w-3.5 text-[#22C55E]" />
                    Open GPS Run Tracker
                </Link>
            </motion.section>
        </motion.div>
    );
}

export default function SettingsPage(props: SettingsProps) {
    return (
        <>
            <Head title="Settings" />
            <AppLayout activeTab="settings">
                <SettingsContent {...props} />
            </AppLayout>
        </>
    );
}
