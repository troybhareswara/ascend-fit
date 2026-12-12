import React from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { motion } from 'framer-motion';
import { CheckCircle2, KeyRound, LogOut, Navigation, Sparkles, UserCog } from 'lucide-react';
import { AppLayout } from '@/layouts/AppLayout';
import { cardVariants, pageVariants, TACTILE_TAP } from '@/lib/motion';
import type { SharedProps } from '@/types/ascend';

function SettingsContent() {
    const { props } = usePage<SharedProps>();
    const user = props.auth.user;
    const profile = props.profile;
    const integrations = props.integrations;

    const geminiForm = useForm({
        gemini_api_key: '',
        gemini_vision_model: integrations?.gemini_vision_model ?? '',
        gemini_chat_model: integrations?.gemini_chat_model ?? '',
    });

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
                    Enter your personal Google AI Studio API key (stored encrypted on the server). Ascend automatically detects active models on your account and routes tasks efficiently.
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

                {/* Auto-Detected Dual-Model Slots */}
                {(integrations?.gemini_available_models?.length ?? 0) > 0 && (
                    <div className="grid gap-3 pt-1 sm:grid-cols-2">
                        <label className="space-y-1">
                            <span className="block font-mono text-[9.5px] text-[#A1A1AA]">
                                FOOD VISION SLOT (MAX DETAIL)
                            </span>
                            <select
                                value={geminiForm.data.gemini_vision_model}
                                onChange={(e) => geminiForm.setData('gemini_vision_model', e.target.value)}
                                className="h-10 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3 font-mono text-xs text-[#FAFAFA]"
                            >
                                <option value="">Auto · Best Account Vision</option>
                                {integrations!.gemini_available_models.map((m) => (
                                    <option key={m.id} value={m.id}>
                                        {m.id}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="space-y-1">
                            <span className="block font-mono text-[9.5px] text-[#A1A1AA]">
                                CHAT &amp; INSIGHTS SLOT (EFFICIENT)
                            </span>
                            <select
                                value={geminiForm.data.gemini_chat_model}
                                onChange={(e) => geminiForm.setData('gemini_chat_model', e.target.value)}
                                className="h-10 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3 font-mono text-xs text-[#FAFAFA]"
                            >
                                <option value="">Auto · Cheapest Flash-Lite</option>
                                {integrations!.gemini_available_models.map((m) => (
                                    <option key={m.id} value={m.id}>
                                        {m.id}
                                    </option>
                                ))}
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
                        {geminiForm.processing ? 'Detecting...' : 'Save & Auto-Detect Models'}
                    </motion.button>
                </div>
            </motion.form>

            {/* Built-in Ascend GPS Run Tracker Card (Free, No Paid Strava API) */}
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
                    Built-in GPS route tracing, Haversine distance, live pace &amp; km splits, dark street map, and auto calorie sync to Fuel &amp; Calendar — zero third-party API fees.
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

export default function SettingsPage() {
    return (
        <>
            <Head title="Settings" />
            <AppLayout activeTab="settings">
                <SettingsContent />
            </AppLayout>
        </>
    );
}
