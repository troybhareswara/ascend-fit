import React, { useMemo, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import {
    Activity,
    AlertTriangle,
    ArrowLeft,
    Ban,
    CheckCircle2,
    Database,
    HardDrive,
    KeyRound,
    Pencil,
    RefreshCw,
    Search,
    Shield,
    Sparkles,
    Trash2,
    Users,
    X,
} from 'lucide-react';
import { AppLayout } from '@/layouts/AppLayout';
import { cardVariants, EASE_ASCEND, pageVariants, SPRING_SHEET, SPRING_SNAPPY, TACTILE_TAP } from '@/lib/motion';
import type { SharedProps } from '@/types/ascend';

interface AdminUserRow {
    id: number;
    name: string;
    email: string;
    avatar: string | null;
    provider: 'google' | 'email';
    is_admin: boolean;
    onboarded: boolean;
    suspended: boolean;
    suspended_at: string | null;
    suspended_reason: string | null;
    created_at: string | null;
    last_active_at: string | null;
    gemini_connected: boolean;
    gemini_key_masked: string | null;
    gemini_vision_model: string | null;
    gemini_chat_model: string | null;
    gemini_tokens_month: number;
    workouts_count: number;
    meals_count: number;
    runs_count: number;
    photos_count: number;
    routines_count: number;
    ai_requests_today: number;
    ai_tokens_today: number;
    ai_requests_30d: number;
    ai_tokens_30d: number;
    profile: {
        goal_mode: 'cut' | 'bulk' | 'recomp' | 'maintain';
        target_calories: number;
        target_protein_g: number;
        weekly_gym_days: number;
        current_weight_kg: number;
    } | null;
}

interface AdminProps {
    overview: {
        total_users: number;
        active_7d_users: number;
        suspended_users: number;
        gemini_connected_users: number;
        total_workouts: number;
        total_meals: number;
        total_runs: number;
        total_photos: number;
        ai_requests_today: number;
        ai_tokens_today: number;
        ai_errors_today: number;
        ai_requests_30d: number;
        ai_tokens_30d: number;
        ai_avg_latency_ms: number;
        ai_error_rate_pct: number;
        ai_rate_limited_30d: number;
    };
    aiTelemetry: {
        daily_7d: {
            date: string;
            label: string;
            short_date: string;
            requests: number;
            tokens: number;
            errors: number;
            rate_limited: number;
        }[];
        by_feature: {
            feature: string;
            requests: number;
            tokens: number;
            avg_latency_ms: number;
        }[];
        by_model: {
            model: string;
            requests: number;
            tokens: number;
            avg_latency_ms: number;
        }[];
        recent_errors: {
            id: number;
            user_name: string;
            user_email: string;
            feature: string;
            model: string;
            http_status: number;
            status: string;
            error_message: string;
            created_at: string | null;
        }[];
    };
    users: AdminUserRow[];
    systemHealth: {
        db_driver: string;
        db_size_bytes: number;
        storage_bytes: number;
        storage_files_count: number;
        php_version: string;
        laravel_version: string;
        app_env: string;
        session_driver: string;
        cache_store: string;
        timezone: string;
        allowed_emails: string[];
        admin_emails: string[];
    };
    adminHasGeminiKey: boolean;
}

function formatBytes(bytes: number): string {
    if (bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatCompact(n: number): string {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 10_000) return `${(n / 1_000).toFixed(1)}k`;
    return n.toLocaleString();
}

function formatRelative(iso: string | null): string {
    if (!iso) return 'Never';
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    const days = Math.floor(diffSec / 86400);
    if (days < 30) return `${days}d ago`;
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const FEATURE_LABELS: Record<string, string> = {
    meal_photo: 'Meal Photo Scan',
    meal_label: 'Nutrition Label Scan',
    meal_text: 'Quick Text Meal',
    ask_ascend: 'Ask Ascend Coach',
};

function AdminContent({ overview, aiTelemetry, users, systemHealth, adminHasGeminiKey }: AdminProps) {
    const { props } = usePage<SharedProps>();
    const [tab, setTab] = useState<'overview' | 'users' | 'system'>('overview');
    const [chartMetric, setChartMetric] = useState<'tokens' | 'requests'>('tokens');
    const [search, setSearch] = useState('');
    const [userFilter, setUserFilter] = useState<'all' | 'active' | 'gemini' | 'suspended'>('all');
    const [refreshing, setRefreshing] = useState(false);

    // Modals
    const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
    const [suspendingUser, setSuspendingUser] = useState<AdminUserRow | null>(null);
    const [suspendReason, setSuspendReason] = useState('');
    const [deletingUser, setDeletingUser] = useState<AdminUserRow | null>(null);
    const [actionBusy, setActionBusy] = useState(false);

    const editForm = useForm({
        name: '',
        email: '',
        goal_mode: 'cut' as 'cut' | 'bulk' | 'recomp' | 'maintain',
        target_calories: 2100,
        target_protein_g: 175,
        weekly_gym_days: 4,
        gemini_api_key: '',
        copy_admin_gemini_key: false,
        disconnect_gemini: false,
    });

    const openEditModal = (u: AdminUserRow) => {
        setEditingUser(u);
        editForm.setData({
            name: u.name,
            email: u.email,
            goal_mode: u.profile?.goal_mode ?? 'cut',
            target_calories: u.profile?.target_calories ?? 2100,
            target_protein_g: u.profile?.target_protein_g ?? 175,
            weekly_gym_days: u.profile?.weekly_gym_days ?? 4,
            gemini_api_key: '',
            copy_admin_gemini_key: false,
            disconnect_gemini: false,
        });
        editForm.clearErrors();
    };

    const submitEdit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingUser) return;
        editForm.patch(`/admin/users/${editingUser.id}`, {
            preserveScroll: true,
            onSuccess: () => setEditingUser(null),
        });
    };

    const submitSuspendToggle = (u: AdminUserRow, reason?: string) => {
        if (actionBusy) return;
        setActionBusy(true);
        router.post(
            `/admin/users/${u.id}/suspend`,
            { reason: reason ?? '' },
            {
                preserveScroll: true,
                onFinish: () => {
                    setActionBusy(false);
                    setSuspendingUser(null);
                    setSuspendReason('');
                },
            }
        );
    };

    const confirmDelete = () => {
        if (!deletingUser || actionBusy) return;
        setActionBusy(true);
        router.delete(`/admin/users/${deletingUser.id}`, {
            preserveScroll: true,
            onFinish: () => {
                setActionBusy(false);
                setDeletingUser(null);
            },
        });
    };

    const filteredUsers = useMemo(() => {
        const q = search.trim().toLowerCase();
        return users.filter((u) => {
            if (userFilter === 'suspended' && !u.suspended) return false;
            if (userFilter === 'gemini' && !u.gemini_connected) return false;
            if (userFilter === 'active' && u.suspended) return false;
            if (!q) return true;
            return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
        });
    }, [users, search, userFilter]);

    const maxBarVal = useMemo(() => {
        const vals = aiTelemetry.daily_7d.map((d) => (chartMetric === 'tokens' ? d.tokens : d.requests));
        return Math.max(1, ...vals);
    }, [aiTelemetry.daily_7d, chartMetric]);

    const handleRefresh = () => {
        setRefreshing(true);
        router.reload({
            onFinish: () => setRefreshing(false),
        });
    };

    return (
        <>
            <motion.div variants={pageVariants} initial="initial" animate="animate" className="space-y-4 pb-8">
                {/* Header */}
                <motion.header variants={cardVariants} className="space-y-3 pt-2">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#27272A] bg-[#18181B]">
                                <Shield className="h-4 w-4 text-[#FAFAFA]" />
                            </div>
                            <div>
                                <h1 className="text-xl font-bold tracking-tight text-[#FAFAFA]">Admin Control</h1>
                                <p className="font-mono text-[10px] text-[#71717A]">
                                    {props.auth.user?.email} · {systemHealth.app_env.toUpperCase()}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <motion.button
                                whileTap={TACTILE_TAP}
                                type="button"
                                onClick={handleRefresh}
                                disabled={refreshing}
                                aria-label="Refresh telemetry"
                                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#27272A] bg-[#111114] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#FAFAFA]"
                            >
                                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                            </motion.button>
                            <Link
                                href="/today"
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#27272A] bg-[#111114] px-3 text-xs font-medium text-[#D4D4D8] hover:border-[#FAFAFA] hover:text-[#FAFAFA]"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" />
                                App
                            </Link>
                        </div>
                    </div>

                    {/* 3-Tab Sub-Navigation */}
                    <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#27272A] bg-[#111114] p-1">
                        {(
                            [
                                ['overview', 'Overview'],
                                ['users', `Users (${overview.total_users})`],
                                ['system', 'System'],
                            ] as const
                        ).map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                onClick={() => setTab(key)}
                                className={`relative h-8 cursor-pointer rounded-lg px-2 text-xs font-semibold transition-colors ${
                                    tab === key ? 'text-[#09090B]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                                }`}
                            >
                                {tab === key && (
                                    <motion.span
                                        layoutId="admin-tab-pill"
                                        transition={SPRING_SNAPPY}
                                        className="absolute inset-0 rounded-lg bg-[#FAFAFA]"
                                    />
                                )}
                                <span className="relative z-10">{label}</span>
                            </button>
                        ))}
                    </div>
                </motion.header>

                {/* ========================================================= */}
                {/* TAB 1: OVERVIEW & AI TOKEN / RATE MONITOR                 */}
                {/* ========================================================= */}
                {tab === 'overview' && (
                    <div className="space-y-4">
                        {/* Primary KPI Grid */}
                        <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            <div className="rounded-2xl border border-[#27272A] bg-[#111114] p-3.5">
                                <div className="flex items-center justify-between font-mono text-[9.5px] font-semibold tracking-wider text-[#71717A]">
                                    <span>TOTAL USERS</span>
                                    <Users className="h-3.5 w-3.5 text-[#A1A1AA]" />
                                </div>
                                <div className="mt-1.5 font-mono text-2xl font-bold text-[#FAFAFA] tabular-nums">
                                    {overview.total_users}
                                </div>
                                <div className="mt-1 font-mono text-[10px] text-[#A1A1AA]">
                                    <span className="text-[#22C55E]">{overview.active_7d_users} active 7d</span>
                                    {overview.suspended_users > 0 && (
                                        <span className="text-[#F59E0B]"> · {overview.suspended_users} susp</span>
                                    )}
                                </div>
                            </div>

                            <div className="rounded-2xl border border-[#27272A] bg-[#111114] p-3.5">
                                <div className="flex items-center justify-between font-mono text-[9.5px] font-semibold tracking-wider text-[#71717A]">
                                    <span>AI TOKENS · TODAY</span>
                                    <Sparkles className="h-3.5 w-3.5 text-[#22C55E]" />
                                </div>
                                <div className="mt-1.5 font-mono text-2xl font-bold text-[#FAFAFA] tabular-nums">
                                    {formatCompact(overview.ai_tokens_today)}
                                </div>
                                <div className="mt-1 font-mono text-[10px] text-[#A1A1AA]">
                                    {overview.ai_requests_today} reqs · {formatCompact(overview.ai_tokens_30d)} (30d)
                                </div>
                            </div>

                            <div className="rounded-2xl border border-[#27272A] bg-[#111114] p-3.5">
                                <div className="flex items-center justify-between font-mono text-[9.5px] font-semibold tracking-wider text-[#71717A]">
                                    <span>API LATENCY · 30D</span>
                                    <Activity className="h-3.5 w-3.5 text-[#A1A1AA]" />
                                </div>
                                <div className="mt-1.5 font-mono text-2xl font-bold text-[#FAFAFA] tabular-nums">
                                    {overview.ai_avg_latency_ms > 0
                                        ? `${(overview.ai_avg_latency_ms / 1000).toFixed(2)}s`
                                        : '—'}
                                </div>
                                <div className="mt-1 font-mono text-[10px] text-[#A1A1AA]">
                                    <span
                                        className={
                                            overview.ai_error_rate_pct > 10 ? 'text-[#EF4444]' : 'text-[#22C55E]'
                                        }
                                    >
                                        {overview.ai_error_rate_pct}% err
                                    </span>
                                    {' · '}
                                    {overview.ai_rate_limited_30d} 429s
                                </div>
                            </div>

                            <div className="rounded-2xl border border-[#27272A] bg-[#111114] p-3.5">
                                <div className="flex items-center justify-between font-mono text-[9.5px] font-semibold tracking-wider text-[#71717A]">
                                    <span>PLATFORM LOGS</span>
                                    <Database className="h-3.5 w-3.5 text-[#A1A1AA]" />
                                </div>
                                <div className="mt-1.5 font-mono text-2xl font-bold text-[#FAFAFA] tabular-nums">
                                    {overview.total_workouts}
                                </div>
                                <div className="mt-1 font-mono text-[10px] text-[#A1A1AA]">
                                    {overview.total_meals} meals · {overview.total_runs} runs
                                </div>
                            </div>
                        </section>

                        {/* 7-Day AI Token / Request Rate Chart */}
                        <section className="space-y-3 rounded-2xl border border-[#27272A] bg-[#111114] p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <span className="font-mono text-[10px] font-semibold tracking-widest text-[#A1A1AA]">
                                        GEMINI API USAGE · LAST 7 DAYS
                                    </span>
                                    <p className="mt-0.5 text-[11px] text-[#71717A]">
                                        {overview.gemini_connected_users}/{overview.total_users} accounts have BYOK
                                        Gemini connected
                                    </p>
                                </div>
                                <div className="flex items-center gap-1 rounded-lg border border-[#27272A] bg-[#09090B] p-0.5">
                                    {(
                                        [
                                            ['tokens', 'Tokens'],
                                            ['requests', 'Requests'],
                                        ] as const
                                    ).map(([m, lbl]) => (
                                        <button
                                            key={m}
                                            type="button"
                                            onClick={() => setChartMetric(m)}
                                            className={`h-6 cursor-pointer rounded-md px-2.5 font-mono text-[10px] font-semibold transition-colors ${
                                                chartMetric === m
                                                    ? 'bg-[#FAFAFA] text-[#09090B]'
                                                    : 'text-[#71717A] hover:text-[#FAFAFA]'
                                            }`}
                                        >
                                            {lbl}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-7 gap-2 pt-2">
                                {aiTelemetry.daily_7d.map((day) => {
                                    const val = chartMetric === 'tokens' ? day.tokens : day.requests;
                                    const heightPct = val > 0 ? Math.max(8, Math.round((val / maxBarVal) * 100)) : 4;
                                    return (
                                        <div key={day.date} className="flex flex-col items-center gap-1.5">
                                            <div className="font-mono text-[9.5px] font-semibold text-[#D4D4D8] tabular-nums">
                                                {val > 0 ? formatCompact(val) : '0'}
                                            </div>
                                            <div className="flex h-28 w-full items-end justify-center rounded-lg bg-[#09090B] p-1.5">
                                                <motion.div
                                                    initial={{ height: 0 }}
                                                    animate={{ height: `${heightPct}%` }}
                                                    transition={{ duration: 0.4, ease: EASE_ASCEND }}
                                                    className={`w-full rounded-md ${
                                                        day.rate_limited > 0
                                                            ? 'bg-[#F59E0B]'
                                                            : day.errors > 0
                                                              ? 'bg-[#EF4444]'
                                                              : val > 0
                                                                ? 'bg-[#FAFAFA]'
                                                                : 'bg-[#202024]'
                                                    }`}
                                                />
                                            </div>
                                            <div className="text-center">
                                                <div className="font-mono text-[9.5px] font-semibold text-[#A1A1AA]">
                                                    {day.label}
                                                </div>
                                                <div className="font-mono text-[8.5px] text-[#52525B]">
                                                    {day.short_date}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>

                        {/* Feature & Model Breakdowns */}
                        <section className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-2.5 rounded-2xl border border-[#27272A] bg-[#111114] p-4">
                                <div className="font-mono text-[10px] font-semibold tracking-widest text-[#A1A1AA]">
                                    BY FEATURE (30D)
                                </div>
                                {aiTelemetry.by_feature.length === 0 ? (
                                    <p className="py-4 text-center text-xs text-[#71717A]">
                                        No Gemini API requests logged yet.
                                    </p>
                                ) : (
                                    <div className="space-y-2">
                                        {aiTelemetry.by_feature.map((f) => (
                                            <div
                                                key={f.feature}
                                                className="flex items-center justify-between rounded-xl border border-[#27272A]/80 bg-[#09090B] px-3 py-2"
                                            >
                                                <div>
                                                    <div className="text-xs font-semibold text-[#FAFAFA]">
                                                        {FEATURE_LABELS[f.feature] ?? f.feature}
                                                    </div>
                                                    <div className="font-mono text-[10px] text-[#71717A]">
                                                        {f.requests} reqs · {(f.avg_latency_ms / 1000).toFixed(2)}s avg
                                                    </div>
                                                </div>
                                                <div className="font-mono text-xs font-bold text-[#FAFAFA] tabular-nums">
                                                    {formatCompact(f.tokens)} tok
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="space-y-2.5 rounded-2xl border border-[#27272A] bg-[#111114] p-4">
                                <div className="font-mono text-[10px] font-semibold tracking-widest text-[#A1A1AA]">
                                    BY MODEL (30D)
                                </div>
                                {aiTelemetry.by_model.length === 0 ? (
                                    <p className="py-4 text-center text-xs text-[#71717A]">
                                        Models appear here after the first AI call.
                                    </p>
                                ) : (
                                    <div className="space-y-2">
                                        {aiTelemetry.by_model.map((m) => (
                                            <div
                                                key={m.model}
                                                className="flex items-center justify-between gap-2 rounded-xl border border-[#27272A]/80 bg-[#09090B] px-3 py-2"
                                            >
                                                <div className="min-w-0">
                                                    <div className="truncate font-mono text-xs font-semibold text-[#FAFAFA]">
                                                        {m.model}
                                                    </div>
                                                    <div className="font-mono text-[10px] text-[#71717A]">
                                                        {m.requests} reqs · {(m.avg_latency_ms / 1000).toFixed(2)}s avg
                                                    </div>
                                                </div>
                                                <div className="shrink-0 font-mono text-xs font-bold text-[#22C55E] tabular-nums">
                                                    {formatCompact(m.tokens)} tok
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </section>
                    </div>
                )}

                {/* ========================================================= */}
                {/* TAB 2: USER MANAGEMENT (INSPECT · EDIT · SUSPEND · DELETE)*/}
                {/* ========================================================= */}
                {tab === 'users' && (
                    <div className="space-y-3">
                        {/* Search & Filter Controls */}
                        <div className="space-y-2 rounded-2xl border border-[#27272A] bg-[#111114] p-3">
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search by name or email..."
                                    className="h-9 w-full rounded-xl border border-[#27272A] bg-[#09090B] pr-3 pl-8 text-xs text-[#FAFAFA] placeholder-[#71717A] focus:border-[#FAFAFA] focus:outline-none"
                                />
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {(
                                    [
                                        ['all', `All (${users.length})`],
                                        ['active', 'Active'],
                                        ['gemini', `Gemini BYOK (${overview.gemini_connected_users})`],
                                        ['suspended', `Suspended (${overview.suspended_users})`],
                                    ] as const
                                ).map(([k, lbl]) => (
                                    <button
                                        key={k}
                                        type="button"
                                        onClick={() => setUserFilter(k)}
                                        className={`h-7 cursor-pointer rounded-lg border px-2.5 font-mono text-[10px] font-semibold transition-colors ${
                                            userFilter === k
                                                ? 'border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B]'
                                                : 'border-[#27272A] bg-[#09090B] text-[#A1A1AA] hover:text-[#FAFAFA]'
                                        }`}
                                    >
                                        {lbl}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Users List */}
                        {filteredUsers.length === 0 ? (
                            <div className="rounded-2xl border border-[#27272A] bg-[#111114] p-8 text-center text-xs text-[#71717A]">
                                No matching user accounts found.
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {filteredUsers.map((u) => (
                                    <div
                                        key={u.id}
                                        className={`space-y-3 rounded-2xl border p-3.5 ${
                                            u.suspended
                                                ? 'border-[#F59E0B]/40 bg-[#1A1610]'
                                                : 'border-[#27272A] bg-[#111114]'
                                        }`}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="truncate text-sm font-bold text-[#FAFAFA]">
                                                        {u.name}
                                                    </span>
                                                    {u.is_admin && (
                                                        <span className="rounded-md bg-[#FAFAFA] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#09090B]">
                                                            ADMIN
                                                        </span>
                                                    )}
                                                    {u.suspended && (
                                                        <span className="rounded-md bg-[#2A1F0B] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#F59E0B]">
                                                            SUSPENDED
                                                        </span>
                                                    )}
                                                    <span className="rounded-md border border-[#27272A] bg-[#09090B] px-1.5 py-0.5 font-mono text-[9px] text-[#A1A1AA]">
                                                        {u.provider.toUpperCase()}
                                                    </span>
                                                    {u.gemini_connected && (
                                                        <span className="rounded-md bg-[#0E2618] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#22C55E]">
                                                            GEMINI ON
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="mt-0.5 truncate font-mono text-[11px] text-[#A1A1AA]">
                                                    {u.email}
                                                </div>
                                                <div className="mt-0.5 font-mono text-[9.5px] text-[#71717A]">
                                                    Active {formatRelative(u.last_active_at)} · Joined{' '}
                                                    {u.created_at
                                                        ? new Date(u.created_at).toLocaleDateString('en-US', {
                                                              month: 'short',
                                                              day: 'numeric',
                                                              year: 'numeric',
                                                          })
                                                        : '—'}
                                                    {!u.onboarded && ' · Not onboarded'}
                                                </div>
                                                {u.suspended && u.suspended_reason && (
                                                    <div className="mt-1 font-mono text-[10px] text-[#F59E0B]">
                                                        Reason: {u.suspended_reason}
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Per-User Metrics */}
                                        <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-[#27272A]/80 bg-[#09090B] p-2">
                                            <div>
                                                <div className="font-mono text-[8.5px] text-[#71717A]">WORKOUTS</div>
                                                <div className="font-mono text-xs font-bold text-[#FAFAFA] tabular-nums">
                                                    {u.workouts_count}
                                                </div>
                                            </div>
                                            <div>
                                                <div className="font-mono text-[8.5px] text-[#71717A]">MEALS</div>
                                                <div className="font-mono text-xs font-bold text-[#FAFAFA] tabular-nums">
                                                    {u.meals_count}
                                                </div>
                                            </div>
                                            <div>
                                                <div className="font-mono text-[8.5px] text-[#71717A]">AI TODAY</div>
                                                <div className="font-mono text-xs font-bold text-[#22C55E] tabular-nums">
                                                    {u.ai_requests_today}r · {formatCompact(u.ai_tokens_today)}
                                                </div>
                                            </div>
                                            <div>
                                                <div className="font-mono text-[8.5px] text-[#71717A]">AI 30D</div>
                                                <div className="font-mono text-xs font-bold text-[#D4D4D8] tabular-nums">
                                                    {formatCompact(u.ai_tokens_30d)}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Action Bar */}
                                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                                            <motion.button
                                                whileTap={TACTILE_TAP}
                                                type="button"
                                                onClick={() => openEditModal(u)}
                                                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#27272A] bg-[#18181B] px-2.5 text-[11px] font-semibold text-[#FAFAFA] hover:border-[#FAFAFA]"
                                            >
                                                <Pencil className="h-3 w-3" />
                                                Edit
                                            </motion.button>

                                            {!u.is_admin && (
                                                <>
                                                    <motion.button
                                                        whileTap={TACTILE_TAP}
                                                        type="button"
                                                        onClick={() => {
                                                            if (u.suspended) {
                                                                submitSuspendToggle(u);
                                                            } else {
                                                                setSuspendingUser(u);
                                                                setSuspendReason('');
                                                            }
                                                        }}
                                                        className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold ${
                                                            u.suspended
                                                                ? 'border-[#22C55E]/40 bg-[#0E2618] text-[#22C55E] hover:border-[#22C55E]'
                                                                : 'border-[#F59E0B]/40 bg-[#2A1F0B] text-[#F59E0B] hover:border-[#F59E0B]'
                                                        }`}
                                                    >
                                                        {u.suspended ? (
                                                            <>
                                                                <CheckCircle2 className="h-3 w-3" />
                                                                Unsuspend
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Ban className="h-3 w-3" />
                                                                Suspend
                                                            </>
                                                        )}
                                                    </motion.button>

                                                    <motion.button
                                                        whileTap={TACTILE_TAP}
                                                        type="button"
                                                        onClick={() => setDeletingUser(u)}
                                                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#EF4444]/40 bg-[#2A1113] px-2.5 text-[11px] font-semibold text-[#EF4444] hover:border-[#EF4444]"
                                                    >
                                                        <Trash2 className="h-3 w-3" />
                                                        Delete
                                                    </motion.button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* ========================================================= */}
                {/* TAB 3: SYSTEM HEALTH, STORAGE & RECENT AI ERRORS          */}
                {/* ========================================================= */}
                {tab === 'system' && (
                    <div className="space-y-4">
                        <section className="grid grid-cols-2 gap-2.5">
                            <div className="rounded-2xl border border-[#27272A] bg-[#111114] p-3.5">
                                <div className="flex items-center justify-between font-mono text-[9.5px] text-[#71717A]">
                                    <span>DATABASE SIZE</span>
                                    <Database className="h-3.5 w-3.5 text-[#A1A1AA]" />
                                </div>
                                <div className="mt-1.5 font-mono text-xl font-bold text-[#FAFAFA] tabular-nums">
                                    {formatBytes(systemHealth.db_size_bytes)}
                                </div>
                                <div className="mt-0.5 font-mono text-[10px] text-[#71717A]">
                                    Driver: {systemHealth.db_driver.toUpperCase()} (WAL)
                                </div>
                            </div>

                            <div className="rounded-2xl border border-[#27272A] bg-[#111114] p-3.5">
                                <div className="flex items-center justify-between font-mono text-[9.5px] text-[#71717A]">
                                    <span>MEDIA STORAGE</span>
                                    <HardDrive className="h-3.5 w-3.5 text-[#A1A1AA]" />
                                </div>
                                <div className="mt-1.5 font-mono text-xl font-bold text-[#FAFAFA] tabular-nums">
                                    {formatBytes(systemHealth.storage_bytes)}
                                </div>
                                <div className="mt-0.5 font-mono text-[10px] text-[#71717A]">
                                    {systemHealth.storage_files_count} files ({overview.total_photos} proof photos)
                                </div>
                            </div>
                        </section>

                        {/* Runtime & Access Control */}
                        <section className="space-y-3 rounded-2xl border border-[#27272A] bg-[#111114] p-4">
                            <div className="font-mono text-[10px] font-semibold tracking-widest text-[#A1A1AA]">
                                ENVIRONMENT & ACCESS CONTROL
                            </div>
                            <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                                <div className="rounded-xl border border-[#27272A]/80 bg-[#09090B] px-3 py-2">
                                    <span className="block text-[9px] text-[#71717A]">RUNTIME</span>
                                    <span className="text-[#FAFAFA]">
                                        PHP {systemHealth.php_version} · L{systemHealth.laravel_version.split('.')[0]}
                                    </span>
                                </div>
                                <div className="rounded-xl border border-[#27272A]/80 bg-[#09090B] px-3 py-2">
                                    <span className="block text-[9px] text-[#71717A]">SESSION / CACHE</span>
                                    <span className="text-[#FAFAFA]">
                                        {systemHealth.session_driver} / {systemHealth.cache_store}
                                    </span>
                                </div>
                            </div>

                            <div className="space-y-1.5 rounded-xl border border-[#27272A]/80 bg-[#09090B] p-3">
                                <div className="font-mono text-[9.5px] text-[#71717A]">
                                    REGISTRATION WHITELIST (ASCEND_ALLOWED_EMAILS)
                                </div>
                                {systemHealth.allowed_emails.length === 0 ? (
                                    <div className="font-mono text-xs font-semibold text-[#22C55E]">
                                        Open Registration (any email / Google account allowed)
                                    </div>
                                ) : (
                                    <div className="flex flex-wrap gap-1.5">
                                        {systemHealth.allowed_emails.map((email) => (
                                            <span
                                                key={email}
                                                className="rounded-md border border-[#27272A] bg-[#18181B] px-2 py-0.5 font-mono text-[10.5px] text-[#FAFAFA]"
                                            >
                                                {email}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* Recent Gemini API Errors */}
                        <section className="space-y-3 rounded-2xl border border-[#27272A] bg-[#111114] p-4">
                            <div className="flex items-center justify-between">
                                <span className="font-mono text-[10px] font-semibold tracking-widest text-[#A1A1AA]">
                                    RECENT GEMINI API ERRORS ({aiTelemetry.recent_errors.length})
                                </span>
                                <AlertTriangle className="h-3.5 w-3.5 text-[#F59E0B]" />
                            </div>

                            {aiTelemetry.recent_errors.length === 0 ? (
                                <div className="rounded-xl border border-[#27272A]/80 bg-[#09090B] py-5 text-center font-mono text-xs text-[#22C55E]">
                                    Zero Gemini API errors logged.
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    {aiTelemetry.recent_errors.map((err) => (
                                        <div
                                            key={err.id}
                                            className="space-y-1 rounded-xl border border-[#27272A] bg-[#09090B] p-3"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-1.5">
                                                    <span
                                                        className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                                                            err.status === 'rate_limited'
                                                                ? 'bg-[#2A1F0B] text-[#F59E0B]'
                                                                : 'bg-[#2A1113] text-[#EF4444]'
                                                        }`}
                                                    >
                                                        {err.status === 'rate_limited'
                                                            ? '429 RATE LIMIT'
                                                            : `ERR ${err.http_status || 'TIMEOUT'}`}
                                                    </span>
                                                    <span className="font-mono text-[10px] font-semibold text-[#D4D4D8]">
                                                        {FEATURE_LABELS[err.feature] ?? err.feature}
                                                    </span>
                                                </div>
                                                <span className="font-mono text-[9.5px] text-[#71717A]">
                                                    {formatRelative(err.created_at)}
                                                </span>
                                            </div>
                                            <div className="font-mono text-[10px] text-[#A1A1AA]">
                                                {err.user_email} · {err.model}
                                            </div>
                                            <p className="text-[11px] leading-relaxed text-[#71717A]">
                                                {err.error_message}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>
                )}
            </motion.div>

            {/* ============================================================= */}
            {/* MODALS (Rendered outside transformed pageVariants container)  */}
            {/* ============================================================= */}

            {/* Edit Account Sheet */}
            <AnimatePresence>
                {editingUser && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.16 }}
                        className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 sm:items-center sm:p-4"
                        onClick={() => setEditingUser(null)}
                    >
                        <motion.form
                            onSubmit={submitEdit}
                            initial={{ y: 40, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: 40, opacity: 0 }}
                            transition={SPRING_SHEET}
                            className="w-full max-w-md space-y-3 rounded-t-3xl border border-[#27272A] bg-[#111114] p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:rounded-3xl sm:pb-4"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-center justify-between">
                                <h2 className="text-base font-bold text-[#FAFAFA]">Edit Account</h2>
                                <button
                                    type="button"
                                    onClick={() => setEditingUser(null)}
                                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#27272A] bg-[#18181B] text-[#A1A1AA]"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            <div className="space-y-2.5">
                                <div>
                                    <label className="mb-1 block font-mono text-[9.5px] text-[#71717A]">NAME</label>
                                    <input
                                        type="text"
                                        required
                                        value={editForm.data.name}
                                        onChange={(e) => editForm.setData('name', e.target.value)}
                                        className="h-10 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3 text-xs text-[#FAFAFA] focus:border-[#FAFAFA] focus:outline-none"
                                    />
                                    {editForm.errors.name && (
                                        <p className="mt-1 text-[11px] text-[#EF4444]">{editForm.errors.name}</p>
                                    )}
                                </div>

                                <div>
                                    <label className="mb-1 block font-mono text-[9.5px] text-[#71717A]">EMAIL</label>
                                    <input
                                        type="email"
                                        required
                                        value={editForm.data.email}
                                        onChange={(e) => editForm.setData('email', e.target.value)}
                                        className="h-10 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3 text-xs text-[#FAFAFA] focus:border-[#FAFAFA] focus:outline-none"
                                    />
                                    {editForm.errors.email && (
                                        <p className="mt-1 text-[11px] text-[#EF4444]">{editForm.errors.email}</p>
                                    )}
                                </div>

                                {editingUser.profile && (
                                    <div className="grid grid-cols-2 gap-2">
                                        <div>
                                            <label className="mb-1 block font-mono text-[9.5px] text-[#71717A]">
                                                GOAL MODE
                                            </label>
                                            <select
                                                value={editForm.data.goal_mode}
                                                onChange={(e) =>
                                                    editForm.setData(
                                                        'goal_mode',
                                                        e.target.value as 'cut' | 'bulk' | 'recomp' | 'maintain'
                                                    )
                                                }
                                                className="h-10 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-2.5 text-xs text-[#FAFAFA] focus:border-[#FAFAFA] focus:outline-none"
                                            >
                                                <option value="cut">Cut</option>
                                                <option value="bulk">Bulk</option>
                                                <option value="recomp">Recomp</option>
                                                <option value="maintain">Maintain</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="mb-1 block font-mono text-[9.5px] text-[#71717A]">
                                                GYM DAYS / WK
                                            </label>
                                            <input
                                                type="number"
                                                min={1}
                                                max={7}
                                                value={editForm.data.weekly_gym_days}
                                                onChange={(e) =>
                                                    editForm.setData('weekly_gym_days', Number(e.target.value))
                                                }
                                                className="h-10 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3 font-mono text-xs text-[#FAFAFA] focus:border-[#FAFAFA] focus:outline-none"
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1 block font-mono text-[9.5px] text-[#71717A]">
                                                TARGET KCAL
                                            </label>
                                            <input
                                                type="number"
                                                min={1000}
                                                max={6500}
                                                value={editForm.data.target_calories}
                                                onChange={(e) =>
                                                    editForm.setData('target_calories', Number(e.target.value))
                                                }
                                                className="h-10 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3 font-mono text-xs text-[#FAFAFA] focus:border-[#FAFAFA] focus:outline-none"
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1 block font-mono text-[9.5px] text-[#71717A]">
                                                TARGET PROTEIN (G)
                                            </label>
                                            <input
                                                type="number"
                                                min={40}
                                                max={400}
                                                value={editForm.data.target_protein_g}
                                                onChange={(e) =>
                                                    editForm.setData('target_protein_g', Number(e.target.value))
                                                }
                                                className="h-10 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3 font-mono text-xs text-[#FAFAFA] focus:border-[#FAFAFA] focus:outline-none"
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* Gemini API Key Assignment (BYOK / Admin Provisioning) */}
                                <div className="space-y-2 rounded-xl border border-[#27272A] bg-[#09090B] p-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-semibold text-[#A1A1AA]">
                                            <KeyRound className="h-3 w-3 text-[#22C55E]" />
                                            GEMINI API KEY
                                        </span>
                                        <span
                                            className={`font-mono text-[9.5px] font-semibold ${
                                                editingUser.gemini_connected ? 'text-[#22C55E]' : 'text-[#71717A]'
                                            }`}
                                        >
                                            {editingUser.gemini_connected
                                                ? editingUser.gemini_key_masked ?? 'Connected'
                                                : 'Not connected'}
                                        </span>
                                    </div>

                                    <input
                                        type="password"
                                        autoComplete="off"
                                        disabled={editForm.data.copy_admin_gemini_key || editForm.data.disconnect_gemini}
                                        value={editForm.data.gemini_api_key}
                                        onChange={(e) => editForm.setData('gemini_api_key', e.target.value)}
                                        placeholder={
                                            editingUser.gemini_connected
                                                ? 'Paste new key to replace (or leave blank)'
                                                : 'Paste Google AI Studio key (AIzaSy...)'
                                        }
                                        className="h-9 w-full rounded-lg border border-[#27272A] bg-[#111114] px-2.5 font-mono text-xs text-[#FAFAFA] placeholder-[#52525B] focus:border-[#FAFAFA] focus:outline-none disabled:opacity-40"
                                    />
                                    {editForm.errors.gemini_api_key && (
                                        <p className="text-[11px] text-[#EF4444]">{editForm.errors.gemini_api_key}</p>
                                    )}

                                    {adminHasGeminiKey && !editingUser.is_admin && (
                                        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[#D4D4D8]">
                                            <input
                                                type="checkbox"
                                                checked={editForm.data.copy_admin_gemini_key}
                                                onChange={(e) => {
                                                    const checked = e.target.checked;
                                                    editForm.setData({
                                                        ...editForm.data,
                                                        copy_admin_gemini_key: checked,
                                                        gemini_api_key: checked ? '' : editForm.data.gemini_api_key,
                                                        disconnect_gemini: checked ? false : editForm.data.disconnect_gemini,
                                                    });
                                                }}
                                                className="h-3.5 w-3.5 rounded border-[#3F3F46] accent-[#22C55E]"
                                            />
                                            <span>Copy from my Admin Gemini key (server-side)</span>
                                        </label>
                                    )}

                                    {editingUser.gemini_connected && (
                                        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[#A1A1AA]">
                                            <input
                                                type="checkbox"
                                                checked={editForm.data.disconnect_gemini}
                                                onChange={(e) => {
                                                    const checked = e.target.checked;
                                                    editForm.setData({
                                                        ...editForm.data,
                                                        disconnect_gemini: checked,
                                                        copy_admin_gemini_key: checked
                                                            ? false
                                                            : editForm.data.copy_admin_gemini_key,
                                                        gemini_api_key: checked ? '' : editForm.data.gemini_api_key,
                                                    });
                                                }}
                                                className="h-3.5 w-3.5 rounded border-[#3F3F46] accent-[#EF4444]"
                                            />
                                            <span>Clear &amp; disconnect this user&apos;s Gemini key</span>
                                        </label>
                                    )}
                                </div>
                            </div>

                            <div className="flex gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setEditingUser(null)}
                                    className="h-10 flex-1 cursor-pointer rounded-xl border border-[#27272A] text-xs font-semibold text-[#A1A1AA]"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={editForm.processing}
                                    className="h-10 flex-1 cursor-pointer rounded-xl bg-[#FAFAFA] text-xs font-semibold text-[#09090B] disabled:opacity-50"
                                >
                                    {editForm.processing ? 'Saving...' : 'Save Changes'}
                                </button>
                            </div>
                        </motion.form>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Suspend Account Confirmation Sheet */}
            <AnimatePresence>
                {suspendingUser && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.16 }}
                        className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 sm:items-center sm:p-4"
                        onClick={() => setSuspendingUser(null)}
                    >
                        <motion.div
                            initial={{ y: 40, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: 40, opacity: 0 }}
                            transition={SPRING_SHEET}
                            className="w-full max-w-md space-y-3 rounded-t-3xl border border-[#27272A] bg-[#111114] p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:rounded-3xl sm:pb-4"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h2 className="text-base font-bold text-[#FAFAFA]">
                                Suspend {suspendingUser.name}?
                            </h2>
                            <p className="text-xs text-[#A1A1AA]">
                                They will be logged out immediately and blocked from signing in until unsuspended. All
                                their data stays intact.
                            </p>
                            <div>
                                <label className="mb-1 block font-mono text-[9.5px] text-[#71717A]">
                                    REASON (OPTIONAL)
                                </label>
                                <input
                                    type="text"
                                    value={suspendReason}
                                    onChange={(e) => setSuspendReason(e.target.value)}
                                    placeholder="e.g. Temporary test pause"
                                    className="h-10 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3 text-xs text-[#FAFAFA] placeholder-[#52525B] focus:border-[#F59E0B] focus:outline-none"
                                />
                            </div>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setSuspendingUser(null)}
                                    className="h-10 flex-1 cursor-pointer rounded-xl border border-[#27272A] text-xs font-semibold text-[#A1A1AA]"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={() => submitSuspendToggle(suspendingUser, suspendReason)}
                                    className="h-10 flex-1 cursor-pointer rounded-xl bg-[#F59E0B] text-xs font-semibold text-[#09090B] disabled:opacity-50"
                                >
                                    {actionBusy ? 'Suspending...' : 'Confirm Suspend'}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Delete Account Permanently Confirmation Sheet */}
            <AnimatePresence>
                {deletingUser && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.16 }}
                        className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 sm:items-center sm:p-4"
                        onClick={() => setDeletingUser(null)}
                    >
                        <motion.div
                            initial={{ y: 40, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: 40, opacity: 0 }}
                            transition={SPRING_SHEET}
                            className="w-full max-w-md space-y-3 rounded-t-3xl border border-[#EF4444]/40 bg-[#111114] p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:rounded-3xl sm:pb-4"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h2 className="text-base font-bold text-[#FAFAFA]">
                                Permanently delete {deletingUser.name}?
                            </h2>
                            <p className="text-xs leading-relaxed text-[#A1A1AA]">
                                This permanently erases <strong className="text-[#FAFAFA]">{deletingUser.email}</strong>
                                , including {deletingUser.workouts_count} workouts, {deletingUser.meals_count} meals,{' '}
                                {deletingUser.runs_count} runs, and {deletingUser.photos_count} proof photos. This
                                cannot be undone.
                            </p>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setDeletingUser(null)}
                                    className="h-10 flex-1 cursor-pointer rounded-xl border border-[#27272A] text-xs font-semibold text-[#A1A1AA]"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={confirmDelete}
                                    className="h-10 flex-1 cursor-pointer rounded-xl bg-[#EF4444] text-xs font-semibold text-[#FAFAFA] disabled:opacity-50"
                                >
                                    {actionBusy ? 'Deleting...' : 'Delete Permanently'}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}

export default function AdminPage(props: AdminProps) {
    return (
        <>
            <Head title="Admin Control" />
            <AppLayout activeTab="settings">
                <AdminContent {...props} />
            </AppLayout>
        </>
    );
}
