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

// Automatically invalidate prefetched tab caches after meaningful data mutations
router.on('before', (event) => {
    const method = (event.detail.visit.method || 'get').toLowerCase();
    const pathname = event.detail.visit.url.pathname;
    if (method !== 'get' && !pathname.includes('/today/hydration')) {
        router.flushAll();
    }
});

// Warm the 4 core tab JS chunks while browser is idle (keeps Leaflet/Run lazy!)
if (typeof window !== 'undefined') {
    const warmCoreChunks = () => {
        const core = [
            './Pages/Today/Index.tsx',
            './Pages/Train/Index.tsx',
            './Pages/Fuel/Index.tsx',
            './Pages/Ascend/Index.tsx',
        ];
        core.forEach((key) => {
            pages[key]?.().catch(() => {});
        });
    };

    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
        .requestIdleCallback;
    if (typeof idle === 'function') {
        idle(warmCoreChunks, { timeout: 1500 });
    } else {
        globalThis.setTimeout(warmCoreChunks, 900);
    }
}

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
