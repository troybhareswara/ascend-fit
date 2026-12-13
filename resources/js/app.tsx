import React from 'react';
import { createRoot } from 'react-dom/client';
import { createInertiaApp, router } from '@inertiajs/react';
import { MotionConfig } from 'framer-motion';
import { AscendSplash } from '@/components/AscendSplash';
import { RestTimerProvider } from '@/contexts/RestTimerContext';

const pages = import.meta.glob('./Pages/**/*.tsx') as Record<
    string,
    () => Promise<{ default: React.ComponentType<any> }>
>;

// Automatically invalidate prefetched tab caches after any data mutation
router.on('before', (event) => {
    const method = (event.detail.visit.method || 'get').toLowerCase();
    if (method !== 'get') {
        router.flushAll();
    }
});

createInertiaApp({
    title: (title) => (title ? `${title} · Ascend` : 'Ascend'),
    resolve: (name) => {
        const loader = pages[`./Pages/${name}.tsx`];
        if (!loader) {
            throw new Error(`Page not found: ./Pages/${name}.tsx`);
        }
        return loader().then((module) => module.default);
    },
    setup({ el, App, props }) {
        createRoot(el).render(
            <MotionConfig reducedMotion="user">
                <RestTimerProvider>
                    <AscendSplash />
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
