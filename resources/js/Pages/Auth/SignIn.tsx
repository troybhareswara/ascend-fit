import React, { useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import { LogoApex } from '@/components/LogoApex';
import { EASE_ASCEND, SPRING_SNAPPY, TACTILE_TAP } from '@/lib/motion';
import type { SharedProps } from '@/types/ascend';

export default function SignIn() {
    const { props } = usePage<SharedProps>();
    const [showEmailForm, setShowEmailForm] = useState(false);
    const [mode, setMode] = useState<'login' | 'register'>('login');

    const form = useForm({
        name: '',
        email: '',
        password: '',
        mode: 'login' as 'login' | 'register',
    });

    const handleEmailSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.transform((d) => ({ ...d, mode }));
        form.post('/auth/email');
    };

    return (
        <>
            <Head title="Sign In" />
            <div className="safe-top safe-bottom flex min-h-dvh flex-col items-center justify-between bg-[#09090B] px-6 py-10 text-[#FAFAFA]">
                {/* Ambient subtle top highlight */}
                <div className="pointer-events-none fixed top-0 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full bg-white/[0.03] blur-3xl" />

                <div className="h-4" />

                {/* Hero Brand */}
                <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.48, ease: EASE_ASCEND }}
                    className="flex w-full max-w-sm flex-col items-center text-center"
                >
                    <motion.div
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.5, ease: EASE_ASCEND }}
                        className="mb-6 flex h-28 w-28 items-center justify-center rounded-[28px] border border-[#3F3F46] bg-[#111114] shadow-[0_0_50px_rgba(255,255,255,0.04)]"
                    >
                        <LogoApex size={62} />
                    </motion.div>

                    <h1 className="text-[28px] font-bold tracking-[0.26em] text-[#FAFAFA]">ASCEND</h1>
                    <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#A1A1AA]">
                        Train with precision. Fuel with clarity. Track every kilo, macro, and milestone.
                    </p>

                    <div className="mt-5 flex flex-wrap justify-center gap-2">
                        {['Gym Log', 'Gemini Vision', 'Muscle %', 'GPS Run'].map((pill, idx) => (
                            <motion.span
                                key={pill}
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.14 + idx * 0.05, duration: 0.35, ease: EASE_ASCEND }}
                                className="rounded-full border border-[#27272A] bg-[#111114] px-3 py-1 font-mono text-[10px] font-medium text-[#A1A1AA]"
                            >
                                {pill}
                            </motion.span>
                        ))}
                    </div>
                </motion.div>

                {/* Auth Actions */}
                <motion.div
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.18, duration: 0.45, ease: EASE_ASCEND }}
                    className="mt-10 w-full max-w-sm space-y-3"
                >
                    {props.flash.error && (
                        <div className="rounded-xl border border-[#EF4444]/40 bg-[#2A1113] px-3.5 py-2.5 text-xs text-[#FCA5A5]">
                            {props.flash.error}
                        </div>
                    )}

                    {/* Primary Google OAuth CTA */}
                    <motion.a
                        whileTap={TACTILE_TAP}
                        href="/auth/google/redirect"
                        className="flex h-13 w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-[#FAFAFA] px-5 text-sm font-semibold text-[#09090B] transition-opacity hover:opacity-95"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-1 2.3-2 3v2.5h3.3c1.9-1.8 3-4.4 3-7.3Z" fill="#09090B" />
                            <path d="M12 22c2.8 0 5.1-.9 6.8-2.5l-3.3-2.5c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.8v2.6C4.5 19.7 8 22 12 22Z" fill="#09090B" />
                            <path d="M6.2 13.7c-.2-.6-.3-1.2-.3-1.7s.1-1.1.3-1.7V7.7H2.8C2.1 9 1.8 10.5 1.8 12s.3 3 1 4.3l3.4-2.6Z" fill="#09090B" />
                            <path d="M12 6c1.5 0 2.9.5 3.9 1.5l2.9-2.9C17.1 3 14.8 2 12 2 8 2 4.5 4.3 2.8 7.7l3.4 2.6C7 7.8 9.3 6 12 6Z" fill="#09090B" />
                        </svg>
                        Continue with Google
                    </motion.a>

                    <div className="flex items-center gap-3 py-1">
                        <div className="h-px flex-1 bg-[#27272A]" />
                        <span className="font-mono text-[10px] text-[#71717A]">OR</span>
                        <div className="h-px flex-1 bg-[#27272A]" />
                    </div>

                    <AnimatePresence mode="wait">
                        {!showEmailForm ? (
                            <motion.button
                                key="email-toggle"
                                whileTap={TACTILE_TAP}
                                onClick={() => setShowEmailForm(true)}
                                className="flex h-12 w-full cursor-pointer items-center justify-center rounded-2xl border border-[#27272A] bg-[#111114] text-sm font-medium text-[#FAFAFA] transition-colors hover:border-[#3F3F46] hover:bg-[#18181B]"
                            >
                                Continue with Email
                            </motion.button>
                        ) : (
                            <motion.form
                                key="email-form"
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={SPRING_SNAPPY}
                                onSubmit={handleEmailSubmit}
                                className="space-y-2.5 overflow-hidden rounded-2xl border border-[#27272A] bg-[#111114] p-4"
                            >
                                <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#09090B] p-1">
                                    {(['login', 'register'] as const).map((m) => (
                                        <button
                                            key={m}
                                            type="button"
                                            onClick={() => setMode(m)}
                                            className={`h-8 cursor-pointer rounded-lg font-mono text-[11px] font-semibold uppercase transition-colors ${
                                                mode === m
                                                    ? 'bg-[#FAFAFA] text-[#09090B]'
                                                    : 'text-[#71717A] hover:text-[#FAFAFA]'
                                            }`}
                                        >
                                            {m}
                                        </button>
                                    ))}
                                </div>

                                {mode === 'register' && (
                                    <input
                                        type="text"
                                        placeholder="Full name"
                                        value={form.data.name}
                                        onChange={(e) => form.setData('name', e.target.value)}
                                        className="h-11 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#FAFAFA] focus:outline-none"
                                    />
                                )}
                                <input
                                    type="email"
                                    required
                                    placeholder="Email"
                                    value={form.data.email}
                                    onChange={(e) => form.setData('email', e.target.value)}
                                    className="h-11 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#FAFAFA] focus:outline-none"
                                />
                                <input
                                    type="password"
                                    required
                                    minLength={6}
                                    placeholder="Password (min. 6 characters)"
                                    value={form.data.password}
                                    onChange={(e) => form.setData('password', e.target.value)}
                                    className="h-11 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#FAFAFA] focus:outline-none"
                                />
                                {form.errors.email && (
                                    <p className="text-xs text-[#EF4444]">{form.errors.email}</p>
                                )}
                                <motion.button
                                    whileTap={TACTILE_TAP}
                                    type="submit"
                                    disabled={form.processing}
                                    className="h-11 w-full cursor-pointer rounded-xl bg-[#FAFAFA] text-sm font-semibold text-[#09090B] disabled:opacity-50"
                                >
                                    {mode === 'register' ? 'Create Account & Setup Profile' : 'Sign In'}
                                </motion.button>
                            </motion.form>
                        )}
                    </AnimatePresence>

                    {/* Local dev instant demo preview */}
                    {props.appMeta.isLocal && (
                        <motion.button
                            whileTap={TACTILE_TAP}
                            onClick={() => router.post('/auth/demo')}
                            className="flex h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-dashed border-[#3F3F46] bg-transparent font-mono text-[11px] font-medium text-[#A1A1AA] transition-colors hover:border-[#FAFAFA] hover:text-[#FAFAFA]"
                        >
                            ⚡ Local Preview · Sign In to Demo Account
                        </motion.button>
                    )}

                    <p className="pt-2 text-center font-mono text-[10px] text-[#71717A]">
                        ascend.bhareswara.site ·{' '}
                        <a
                            href="/privacy"
                            className="underline decoration-[#3F3F46] underline-offset-2 transition-colors hover:text-[#FAFAFA]"
                        >
                            Privacy Policy
                        </a>
                    </p>
                </motion.div>
            </div>
        </>
    );
}
