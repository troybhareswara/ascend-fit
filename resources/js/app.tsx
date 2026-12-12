import React from 'react';
import { createRoot } from 'react-dom/client';
import { createInertiaApp } from '@inertiajs/react';
import { MotionConfig } from 'framer-motion';
import { RestTimerProvider } from '@/contexts/RestTimerContext';

createInertiaApp({
    title: (title) => (title ? `${title} · Ascend` : 'Ascend'),
    resolve: (name) => {
        const pages = import.meta.glob('./Pages/**/*.tsx', { eager: true }) as Record<
            string,
            { default: React.ComponentType }
        >;
        return pages[`./Pages/${name}.tsx`];
    },
    setup({ el, App, props }) {
        createRoot(el).render(
            <MotionConfig reducedMotion="user">
                <RestTimerProvider>
                    <App {...props} />
                </RestTimerProvider>
            </MotionConfig>
        );
    },
    progress: {
        color: '#FAFAFA',
        showSpinner: false,
    },
});
