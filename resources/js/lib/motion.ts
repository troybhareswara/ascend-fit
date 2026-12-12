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
    stiffness: 460,
    damping: 36,
    mass: 0.75,
};

export const SPRING_SHEET: Transition = {
    type: 'spring',
    stiffness: 360,
    damping: 34,
    mass: 0.9,
};

export const pageVariants: Variants = {
    initial: { opacity: 0, y: 10 },
    animate: {
        opacity: 1,
        y: 0,
        transition: {
            duration: 0.32,
            ease: EASE_ASCEND,
            staggerChildren: 0.045,
        },
    },
    exit: {
        opacity: 0,
        y: -6,
        transition: { duration: 0.16, ease: 'easeIn' },
    },
};

export const cardVariants: Variants = {
    initial: { opacity: 0, y: 12 },
    animate: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.34, ease: EASE_ASCEND },
    },
};

export const TACTILE_TAP = { scale: 0.975 };

export const slideHorizontalVariants: Variants = {
    initial: (direction: number) => ({
        opacity: 0,
        x: direction >= 0 ? 22 : -22,
    }),
    animate: {
        opacity: 1,
        x: 0,
        transition: { duration: 0.26, ease: EASE_ASCEND },
    },
    exit: (direction: number) => ({
        opacity: 0,
        x: direction >= 0 ? -18 : 18,
        transition: { duration: 0.16, ease: 'easeIn' },
    }),
};
