import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

interface RestTimerContextValue {
    secondsLeft: number;
    totalSeconds: number;
    isRunning: boolean;
    start: (seconds?: number) => void;
    adjust: (delta: number) => void;
    skip: () => void;
}

const STORAGE_KEY = 'ascend_rest_timer_v1';

interface StoredTimer {
    endAt: number;
    totalSeconds: number;
}

const RestTimerContext = createContext<RestTimerContextValue>({
    secondsLeft: 0,
    totalSeconds: 90,
    isRunning: false,
    start: () => {},
    adjust: () => {},
    skip: () => {},
});

function readStoredTimer(): StoredTimer | null {
    if (typeof window === 'undefined') return null;
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<StoredTimer>;
        if (typeof parsed.endAt === 'number' && parsed.endAt > Date.now()) {
            return {
                endAt: parsed.endAt,
                totalSeconds: Math.max(1, Number(parsed.totalSeconds) || 90),
            };
        }
        window.localStorage.removeItem(STORAGE_KEY);
    } catch {
        // Ignore storage errors
    }
    return null;
}

function saveStoredTimer(timer: StoredTimer | null): void {
    if (typeof window === 'undefined') return;
    try {
        if (timer) {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(timer));
        } else {
            window.localStorage.removeItem(STORAGE_KEY);
        }
    } catch {
        // Ignore storage errors
    }
}

function playRestCompleteChime(): void {
    try {
        const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;

        [880, 1174.66].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.14);
            gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
            gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.24);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + idx * 0.14);
            osc.stop(now + idx * 0.14 + 0.26);
        });

        window.setTimeout(() => ctx.close().catch(() => {}), 700);
    } catch {
        // Ignore Web Audio autoplay blocks
    }
}

export function RestTimerProvider({ children }: { children: React.ReactNode }) {
    const initial = readStoredTimer();
    const [endAt, setEndAt] = useState<number | null>(initial?.endAt ?? null);
    const [totalSeconds, setTotalSeconds] = useState<number>(initial?.totalSeconds ?? 90);
    const [secondsLeft, setSecondsLeft] = useState<number>(() =>
        initial ? Math.max(0, Math.ceil((initial.endAt - Date.now()) / 1000)) : 0
    );
    const completedRef = useRef(false);

    const isRunning = endAt !== null && secondsLeft > 0;

    const syncRemaining = useCallback((targetEndAt: number | null) => {
        if (targetEndAt === null) {
            setSecondsLeft(0);
            return;
        }
        const remaining = Math.max(0, Math.ceil((targetEndAt - Date.now()) / 1000));
        setSecondsLeft(remaining);

        if (remaining <= 0) {
            setEndAt(null);
            saveStoredTimer(null);
            if (!completedRef.current) {
                completedRef.current = true;
                playRestCompleteChime();
                if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                    navigator.vibrate?.([80, 40, 80]);
                }
            }
        }
    }, []);

    useEffect(() => {
        if (endAt === null) return;

        syncRemaining(endAt);
        const id = window.setInterval(() => syncRemaining(endAt), 250);

        const handleWake = () => syncRemaining(endAt);
        document.addEventListener('visibilitychange', handleWake);
        window.addEventListener('focus', handleWake);
        window.addEventListener('pageshow', handleWake);

        return () => {
            window.clearInterval(id);
            document.removeEventListener('visibilitychange', handleWake);
            window.removeEventListener('focus', handleWake);
            window.removeEventListener('pageshow', handleWake);
        };
    }, [endAt, syncRemaining]);

    const start = useCallback((seconds = 90) => {
        const cleanSec = Math.max(5, Math.round(seconds));
        const nextEndAt = Date.now() + cleanSec * 1000;
        completedRef.current = false;
        setTotalSeconds(cleanSec);
        setEndAt(nextEndAt);
        setSecondsLeft(cleanSec);
        saveStoredTimer({ endAt: nextEndAt, totalSeconds: cleanSec });
    }, []);

    const adjust = useCallback((delta: number) => {
        setEndAt((prevEndAt) => {
            if (prevEndAt === null) return null;
            const nextEndAt = prevEndAt + delta * 1000;
            const remaining = Math.max(0, Math.ceil((nextEndAt - Date.now()) / 1000));
            if (remaining <= 0) {
                setSecondsLeft(0);
                saveStoredTimer(null);
                return null;
            }
            setSecondsLeft(remaining);
            setTotalSeconds((prevTotal) => {
                const nextTotal = Math.max(prevTotal, remaining);
                saveStoredTimer({ endAt: nextEndAt, totalSeconds: nextTotal });
                return nextTotal;
            });
            return nextEndAt;
        });
    }, []);

    const skip = useCallback(() => {
        completedRef.current = true;
        setEndAt(null);
        setSecondsLeft(0);
        saveStoredTimer(null);
    }, []);

    return (
        <RestTimerContext.Provider value={{ secondsLeft, totalSeconds, isRunning, start, adjust, skip }}>
            {children}
        </RestTimerContext.Provider>
    );
}

export function useRestTimer() {
    return useContext(RestTimerContext);
}
