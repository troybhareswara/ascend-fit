import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { EASE_ASCEND } from '@/lib/motion';

const SESSION_KEY = 'ascend_splash_seen_v1';

/**
 * Ascend "Apex Rise" PWA Intro Splash Screen — 100% GPU-composited (transform + opacity only).
 * Avoids layout-thrashing properties (letter-spacing, clip-path, blur filters) so iPhone ProMotion
 * plays every frame at silky-smooth 120fps.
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

    const [started, setStarted] = useState(false);

    useEffect(() => {
        if (!visible) return;
        try {
            sessionStorage.setItem(SESSION_KEY, '1');
        } catch {
            // ignore storage errors in strict private modes
        }

        // Wait 2 animation frames so initial React hydration settles before starting GPU choreography
        let raf2 = 0;
        const raf1 = window.requestAnimationFrame(() => {
            raf2 = window.requestAnimationFrame(() => {
                setStarted(true);
            });
        });

        const timer = window.setTimeout(() => {
            setVisible(false);
        }, 1400);

        return () => {
            window.cancelAnimationFrame(raf1);
            window.cancelAnimationFrame(raf2);
            window.clearTimeout(timer);
        };
    }, [visible]);

    return (
        <AnimatePresence>
            {visible && (
                <motion.div
                    key="ascend-apex-rise-splash"
                    initial={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -14 }}
                    transition={{ duration: 0.42, ease: EASE_ASCEND }}
                    onClick={() => setVisible(false)}
                    aria-label="Ascend loading"
                    style={{ willChange: 'transform, opacity' }}
                    className="fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center bg-[#09090B] select-none"
                >
                    <div className="relative flex flex-col items-center">
                        {/* Pure Radial Gradient Halo (Zero CSS blur filter — 100% GPU composited) */}
                        <motion.div
                            initial={{ opacity: 0, scale: 0.65 }}
                            animate={started ? { opacity: 1, scale: 1.15 } : { opacity: 0, scale: 0.65 }}
                            transition={{ duration: 0.95, ease: EASE_ASCEND }}
                            style={{
                                background:
                                    'radial-gradient(circle, rgba(250,250,250,0.13) 0%, rgba(250,250,250,0.03) 45%, rgba(9,9,11,0) 72%)',
                                willChange: 'transform, opacity',
                            }}
                            className="pointer-events-none absolute -top-12 h-52 w-52 rounded-full"
                        />

                        {/* Apex Arrow Monolith Logo A (2 synchronized GPU-composited layers) */}
                        <div className="relative z-10 h-[84px] w-[84px]">
                            <motion.svg
                                width="84"
                                height="84"
                                viewBox="0 0 120 120"
                                fill="none"
                                xmlns="http://www.w3.org/2000/svg"
                                initial={{ opacity: 0, y: 18, scale: 0.92 }}
                                animate={started ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 18, scale: 0.92 }}
                                transition={{ duration: 0.65, ease: EASE_ASCEND }}
                                style={{ willChange: 'transform, opacity' }}
                                className="absolute inset-0"
                                aria-hidden="true"
                            >
                                <path
                                    d="M18 104L53.5 16H66.5L102 104H83.5L60 41.5L36.5 104H18Z"
                                    fill="#FAFAFA"
                                />
                            </motion.svg>

                            <motion.svg
                                width="84"
                                height="84"
                                viewBox="0 0 120 120"
                                fill="none"
                                xmlns="http://www.w3.org/2000/svg"
                                initial={{ opacity: 0, y: 16, scale: 0.84 }}
                                animate={started ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 16, scale: 0.84 }}
                                transition={{ delay: 0.14, duration: 0.62, ease: EASE_ASCEND }}
                                style={{ willChange: 'transform, opacity' }}
                                className="absolute inset-0"
                                aria-hidden="true"
                            >
                                <path d="M44 88L60 63L76 88L60 79.5L44 88Z" fill="#FAFAFA" />
                            </motion.svg>
                        </div>

                        {/* Crisp Fixed-Tracking Wordmark (Zero letter-spacing layout reflow) */}
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={started ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
                            transition={{ delay: 0.24, duration: 0.58, ease: EASE_ASCEND }}
                            style={{ willChange: 'transform, opacity' }}
                            className="mt-5 pl-[0.28em] text-sm font-bold tracking-[0.28em] text-[#FAFAFA]"
                        >
                            ASCEND
                        </motion.div>

                        {/* Hairline Progress Glide (Pure scaleX GPU transform) */}
                        <div className="mt-5 h-[1.5px] w-20 overflow-hidden rounded-full bg-[#27272A]">
                            <motion.div
                                initial={{ scaleX: 0, opacity: 0 }}
                                animate={started ? { scaleX: 1, opacity: 1 } : { scaleX: 0, opacity: 0 }}
                                transition={{ delay: 0.28, duration: 0.85, ease: EASE_ASCEND }}
                                style={{ transformOrigin: 'left center', willChange: 'transform, opacity' }}
                                className="h-full w-full bg-[#FAFAFA]"
                            />
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
