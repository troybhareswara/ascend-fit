import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { EASE_ASCEND } from '@/lib/motion';

const SESSION_KEY = 'ascend_splash_seen_v1';

/**
 * Ascend "Apex Rise" PWA Intro Splash Screen.
 * Plays once per app session (~1.35s) with upward monolith reveal,
 * Apex chevron snap, tracking lock-in, and smooth upward curtain exit.
 */
export function AscendSplash() {
    const [visible, setVisible] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        try {
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                return false;
            }
            return sessionStorage.getItem(SESSION_KEY) !== '1';
        } catch {
            return false;
        }
    });

    useEffect(() => {
        if (!visible) return;
        try {
            sessionStorage.setItem(SESSION_KEY, '1');
        } catch {
            // ignore storage errors in strict private modes
        }

        const timer = window.setTimeout(() => {
            setVisible(false);
        }, 1350);

        return () => window.clearTimeout(timer);
    }, [visible]);

    return (
        <AnimatePresence>
            {visible && (
                <motion.div
                    key="ascend-apex-rise-splash"
                    initial={{ opacity: 1 }}
                    exit={{ opacity: 0, y: -18, scale: 1.03 }}
                    transition={{ duration: 0.44, ease: EASE_ASCEND }}
                    onClick={() => setVisible(false)}
                    aria-label="Ascend loading"
                    className="fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center bg-[#09090B] select-none"
                >
                    <div className="relative flex flex-col items-center">
                        {/* Subtle radial obsidian studio halo */}
                        <div className="ascend-splash-glow pointer-events-none absolute -top-7 h-36 w-36 rounded-full bg-white blur-3xl opacity-0" />

                        {/* Apex Arrow Monolith Logo A */}
                        <svg
                            width="84"
                            height="84"
                            viewBox="0 0 120 120"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            className="relative z-10"
                            aria-hidden="true"
                        >
                            <path
                                className="ascend-splash-outer"
                                d="M18 104L53.5 16H66.5L102 104H83.5L60 41.5L36.5 104H18Z"
                                fill="#FAFAFA"
                            />
                            <path
                                className="ascend-splash-chevron"
                                d="M44 88L60 63L76 88L60 79.5L44 88Z"
                                fill="#FAFAFA"
                            />
                        </svg>

                        {/* Contracting Wordmark */}
                        <div className="ascend-splash-word mt-5 pl-[0.26em] text-sm font-bold text-[#FAFAFA]">
                            ASCEND
                        </div>

                        {/* Hairline Progress Glide */}
                        <div className="mt-5 h-[1.5px] w-20 overflow-hidden rounded-full bg-[#27272A]">
                            <div className="ascend-splash-bar h-full w-full bg-[#FAFAFA]" />
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
