import React, { useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import { Dumbbell, Flame, LayoutGrid, Settings, Sparkles, TrendingUp } from 'lucide-react';
import { LogoApex } from '@/components/LogoApex';
import { AskAscendDrawer } from '@/components/AskAscendDrawer';
import { useRestTimer } from '@/contexts/RestTimerContext';
import { EASE_ASCEND, SPRING_SNAPPY, TACTILE_TAP } from '@/lib/motion';
import type { SharedProps } from '@/types/ascend';

interface AppLayoutProps {
    activeTab: 'today' | 'train' | 'fuel' | 'ascend' | 'settings';
    hideBottomNav?: boolean;
    children: React.ReactNode;
}

const NAV_ITEMS = [
    { key: 'today', label: 'Today', href: '/today', icon: LayoutGrid },
    { key: 'train', label: 'Train', href: '/train', icon: Dumbbell },
    { key: 'fuel', label: 'Fuel', href: '/fuel', icon: Flame },
    { key: 'ascend', label: 'Ascend', href: '/ascend', icon: TrendingUp },
] as const;

export function AppLayout({ activeTab, hideBottomNav = false, children }: AppLayoutProps) {
    const { props } = usePage<SharedProps>();
    const [askOpen, setAskOpen] = useState(false);
    const rest = useRestTimer();

    const formatTimer = (sec: number) => {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    return (
        <div className="min-h-dvh bg-[#09090B] text-[#FAFAFA]">
            {/* iOS Notch / Dynamic Island Status Bar Solid Shield (no GPU backdrop-blur on fixed layer) */}
            <div className="status-bar-shield pointer-events-none fixed top-0 right-0 left-0 z-50 bg-[#09090B] md:hidden" />

            {/* Desktop Left Sidebar + Mobile Top Safe Shell */}
            <div className="mx-auto flex min-h-dvh max-w-5xl flex-col md:flex-row">
                {/* Desktop Minimalist Sidebar */}
                <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-[#27272A] bg-[#09090B] px-4 py-6 md:flex">
                    <div className="space-y-6">
                        <Link href="/today" className="flex items-center gap-2.5 px-2">
                            <LogoApex size={26} />
                            <div>
                                <div className="text-sm font-bold tracking-[0.22em] text-[#FAFAFA]">ASCEND</div>
                                <div className="font-mono text-[10px] text-[#71717A]">ascend.bhareswara.site</div>
                            </div>
                        </Link>

                        <nav className="space-y-1">
                            {NAV_ITEMS.map((item) => {
                                const Icon = item.icon;
                                const isActive = activeTab === item.key;
                                return (
                                    <Link
                                        key={item.key}
                                        href={item.href}
                                        prefetch={isActive ? false : ['hover', 'click']}
                                        cacheFor={['15s', '60s']}
                                        className={`relative flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                                            isActive ? 'text-[#FAFAFA]' : 'text-[#71717A] hover:text-[#D4D4D8]'
                                        }`}
                                    >
                                        {isActive && (
                                            <motion.span
                                                layoutId="desktop-nav-pill"
                                                transition={SPRING_SNAPPY}
                                                className="absolute inset-0 rounded-xl border border-[#27272A] bg-[#111114]"
                                            />
                                        )}
                                        <Icon className="relative z-10 h-[18px] w-[18px]" strokeWidth={isActive ? 2 : 1.75} />
                                        <span className="relative z-10">{item.label}</span>
                                    </Link>
                                );
                            })}
                        </nav>
                    </div>

                    <div className="space-y-2">
                        <motion.button
                            whileTap={TACTILE_TAP}
                            onClick={() => setAskOpen(true)}
                            className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#3F3F46] bg-[#18181B] text-xs font-semibold text-[#FAFAFA] transition-colors hover:bg-[#202024]"
                        >
                            <Sparkles className="h-3.5 w-3.5" />
                            Ask Ascend
                        </motion.button>
                        <Link
                            href="/settings"
                            prefetch={activeTab === 'settings' ? false : ['hover', 'click']}
                            cacheFor="20s"
                            className={`flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                                activeTab === 'settings'
                                    ? 'border border-[#27272A] bg-[#111114] text-[#FAFAFA]'
                                    : 'text-[#71717A] hover:text-[#D4D4D8]'
                            }`}
                        >
                            <Settings className="h-[18px] w-[18px]" />
                            Settings & Sync
                        </Link>
                    </div>
                </aside>

                {/* Main Content Viewport */}
                <main className="safe-top safe-main-bottom relative flex-1">
                    {/* Flash Toast */}
                    <AnimatePresence>
                        {(props.flash.success || props.flash.error) && (
                            <motion.div
                                initial={{ opacity: 0, y: -16 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -12 }}
                                transition={{ duration: 0.25, ease: EASE_ASCEND }}
                                className="sticky-safe-top sticky z-40 mx-auto max-w-md px-4 pt-1"
                            >
                                <div
                                    className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-lg shadow-black/40 ${
                                        props.flash.error
                                            ? 'border-[#EF4444]/40 bg-[#220E10] text-[#FCA5A5]'
                                            : 'border-[#22C55E]/40 bg-[#0D2115] text-[#86EFAC]'
                                    }`}
                                >
                                    {props.flash.error || props.flash.success}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Persistent Floating Rest Timer Pill (stays alive across tabs!) */}
                    <AnimatePresence>
                        {rest.isRunning && (
                            <motion.div
                                initial={{ opacity: 0, y: -14, scale: 0.96 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -10, scale: 0.96 }}
                                transition={SPRING_SNAPPY}
                                className="sticky-safe-top sticky z-30 mx-auto max-w-xl px-4 pt-1"
                            >
                                <div className="overflow-hidden rounded-2xl border border-[#3F3F46] bg-[#18181B] px-4 py-2.5 shadow-lg shadow-black/50">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2.5">
                                            <span className="font-mono text-[10px] font-semibold tracking-widest text-[#71717A]">
                                                REST
                                            </span>
                                            <span className="font-mono text-lg font-bold text-[#FAFAFA] tabular-nums">
                                                {formatTimer(rest.secondsLeft)}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                onClick={() => rest.adjust(-15)}
                                                className="h-8 cursor-pointer rounded-lg border border-[#27272A] bg-[#09090B] px-2.5 font-mono text-[11px] text-[#A1A1AA] hover:text-[#FAFAFA]"
                                            >
                                                -15s
                                            </button>
                                            <button
                                                onClick={() => rest.adjust(15)}
                                                className="h-8 cursor-pointer rounded-lg border border-[#27272A] bg-[#09090B] px-2.5 font-mono text-[11px] text-[#A1A1AA] hover:text-[#FAFAFA]"
                                            >
                                                +15s
                                            </button>
                                            <button
                                                onClick={rest.skip}
                                                className="h-8 cursor-pointer rounded-lg bg-[#FAFAFA] px-3 font-mono text-[11px] font-semibold text-[#09090B]"
                                            >
                                                Skip
                                            </button>
                                        </div>
                                    </div>
                                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#09090B]">
                                        <motion.div
                                            className="h-full bg-[#FAFAFA]"
                                            initial={false}
                                            animate={{
                                                width: `${Math.min(100, (rest.secondsLeft / Math.max(1, rest.totalSeconds)) * 100)}%`,
                                            }}
                                            transition={{ duration: 0.9, ease: 'linear' }}
                                        />
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Screen Slot */}
                    <div className="mx-auto w-full max-w-2xl px-4 pt-1 sm:px-6 md:pt-3">
                        {React.isValidElement(children)
                            ? React.cloneElement(children as React.ReactElement<{ onOpenAsk?: () => void }>, {
                                  onOpenAsk: () => setAskOpen(true),
                              })
                            : children}
                    </div>
                </main>
            </div>

            {/* Mobile Fixed 4-Tab Bottom Navigation Bar (solid obsidian surface for 60fps iOS scroll) */}
            {!hideBottomNav && (
                <nav className="safe-bottom fixed right-0 bottom-0 left-0 z-40 border-t border-[#27272A] bg-[#0D0D10] md:hidden">
                    <div className="mx-auto grid max-w-md grid-cols-4 px-2 pt-2">
                        {NAV_ITEMS.map((item) => {
                            const Icon = item.icon;
                            const isActive = activeTab === item.key;
                            return (
                                <Link
                                    key={item.key}
                                    href={item.href}
                                    prefetch={isActive ? false : ['mount', 'click']}
                                    cacheFor={['20s', '90s']}
                                    className="relative flex min-h-[46px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-1"
                                >
                                    {isActive && (
                                        <motion.span
                                            layoutId="mobile-nav-indicator"
                                            transition={SPRING_SNAPPY}
                                            className="absolute top-0 h-[2px] w-7 rounded-full bg-[#FAFAFA]"
                                        />
                                    )}
                                    <motion.div
                                        whileTap={{ scale: 0.88 }}
                                        transition={SPRING_SNAPPY}
                                        className="flex flex-col items-center gap-1"
                                    >
                                        <Icon
                                            className={`h-5 w-5 transition-colors ${
                                                isActive ? 'text-[#FAFAFA]' : 'text-[#71717A]'
                                            }`}
                                            strokeWidth={isActive ? 2 : 1.75}
                                        />
                                        <span
                                            className={`text-[10px] font-medium transition-colors ${
                                                isActive ? 'text-[#FAFAFA]' : 'text-[#71717A]'
                                            }`}
                                        >
                                            {item.label}
                                        </span>
                                    </motion.div>
                                </Link>
                            );
                        })}
                    </div>
                </nav>
            )}

            {/* Global Contextual Ask Ascend AI Drawer */}
            <AskAscendDrawer
                open={askOpen}
                onClose={() => setAskOpen(false)}
                aiContext={props.aiContext}
                integrations={props.integrations}
            />
        </div>
    );
}
