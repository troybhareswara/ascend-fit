import React, { createContext, useContext, useEffect, useState } from 'react';

interface RestTimerContextValue {
    secondsLeft: number;
    totalSeconds: number;
    isRunning: boolean;
    start: (seconds?: number) => void;
    adjust: (delta: number) => void;
    skip: () => void;
}

const RestTimerContext = createContext<RestTimerContextValue>({
    secondsLeft: 0,
    totalSeconds: 90,
    isRunning: false,
    start: () => {},
    adjust: () => {},
    skip: () => {},
});

export function RestTimerProvider({ children }: { children: React.ReactNode }) {
    const [secondsLeft, setSecondsLeft] = useState(0);
    const [totalSeconds, setTotalSeconds] = useState(90);

    const isRunning = secondsLeft > 0;

    useEffect(() => {
        if (!isRunning) return;
        const id = window.setInterval(() => {
            setSecondsLeft((prev) => {
                if (prev <= 1) {
                    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                        navigator.vibrate?.([80, 40, 80]);
                    }
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => window.clearInterval(id);
    }, [isRunning]);

    const start = (seconds = 90) => {
        setTotalSeconds(seconds);
        setSecondsLeft(seconds);
    };

    const adjust = (delta: number) => {
        setSecondsLeft((prev) => {
            const next = Math.max(0, prev + delta);
            if (next > totalSeconds) setTotalSeconds(next);
            return next;
        });
    };

    const skip = () => setSecondsLeft(0);

    return (
        <RestTimerContext.Provider value={{ secondsLeft, totalSeconds, isRunning, start, adjust, skip }}>
            {children}
        </RestTimerContext.Provider>
    );
}

export function useRestTimer() {
    return useContext(RestTimerContext);
}
