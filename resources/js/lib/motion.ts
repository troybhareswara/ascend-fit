import type { Transition, Variants } from 'framer-motion';

/**
 * Ascend Obsidian Motion Language (ui-ux-pro-max compliant)
 * - Deceleration ease-out for arrivals
 * - Crisp tuned spring physics for shared-layout pills & drawers
 * - Tactile zero-layout-shift press micro-interactions
 */
export const EASE_ASCEND = [0.22, 1, 0.36, 1] as const;

export const SPRING_SNAPPY: Transition = {
    type: 'spring',
    stiffness: 520,
    damping: 38,
    mass: 0.7,
};

export const SPRING_SHEET: Transition = {
    type: 'spring',
    stiffness: 420,
    damping: 36,
    mass: 0.85,
};

export const pageVariants: Variants = {
    initial: { opacity: 0, y: 6 },
    animate: {
        opacity: 1,
        y: 0,
        transition: {
            duration: 0.18,
            ease: EASE_ASCEND,
            staggerChildren: 0.018,
        },
    },
    exit: {
        opacity: 0,
        y: -4,
        transition: { duration: 0.1, ease: 'easeIn' },
    },
};

export const cardVariants: Variants = {
    initial: { opacity: 0, y: 6 },
    animate: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.2, ease: EASE_ASCEND },
    },
};

export const TACTILE_TAP = { scale: 0.975 };

export const slideHorizontalVariants: Variants = {
    initial: (direction: number) => ({
        opacity: 0,
        x: direction >= 0 ? 14 : -14,
    }),
    animate: {
        opacity: 1,
        x: 0,
        transition: { duration: 0.18, ease: EASE_ASCEND },
    },
    exit: (direction: number) => ({
        opacity: 0,
        x: direction >= 0 ? -12 : 12,
        transition: { duration: 0.09, ease: 'easeIn' },
    }),
};
