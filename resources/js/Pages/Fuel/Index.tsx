import React, { useEffect, useRef, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import {
    Camera,
    ChevronLeft,
    ChevronRight,
    Droplets,
    Image as ImageIcon,
    PenLine,
    Plus,
    Sparkles,
    Trash2,
    X,
    Zap,
} from 'lucide-react';
import { AppLayout } from '@/layouts/AppLayout';
import { getCsrfHeaders, parseJsonSafe } from '@/lib/http';
import { cardVariants, EASE_ASCEND, pageVariants, SPRING_SHEET, SPRING_SNAPPY, TACTILE_TAP } from '@/lib/motion';
import type { SharedProps } from '@/types/ascend';

interface MealItemRow {
    [key: string]: string | number | undefined;
    name: string;
    grams: number;
    note?: string;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
}

interface AiScanResult {
    title: string;
    confidence: number;
    hidden_ingredients_note?: string;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    nutrition_details: Record<string, number>;
    items: MealItemRow[];
}

interface MealRecord {
    id: number;
    meal_slot: string;
    title: string;
    source: string;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    nutrition_details: Record<string, number>;
}

interface SavedMealRecord {
    id: number;
    title: string;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    nutrition_details: Record<string, number>;
}

interface FuelProps {
    date: string;
    dateLabel: string;
    meals: MealRecord[];
    savedMeals: SavedMealRecord[];
    summary: {
        calories: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        water_ml: number;
        strava_active_kcal: number;
        nutrition_details: Record<string, number>;
    };
}

/**
 * Resize image client-side to optimal 1024px JPEG for max Gemini Vision accuracy + lean token usage.
 */
async function compressImageToBase64(fileOrBlob: Blob, maxWidth = 768): Promise<string> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(fileOrBlob);
        img.onload = () => {
            URL.revokeObjectURL(url);
            const scale = Math.min(1, maxWidth / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            const ctx = canvas.getContext('2d');
            if (!ctx) return reject(new Error('Canvas unavailable'));
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.78));
        };
        img.onerror = () => reject(new Error('Failed to load image'));
        img.src = url;
    });
}

function FuelContent({ date, dateLabel, meals, savedMeals, summary }: FuelProps) {
    const { props } = usePage<SharedProps>();
    const profile = props.profile;
    const integrations = props.integrations;

    const [cameraOpen, setCameraOpen] = useState(false);
    const [scanMode, setScanMode] = useState<'photo' | 'label' | 'text'>('photo');
    const [mealSlot, setMealSlot] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>('lunch');
    const [contextNote, setContextNote] = useState('');
    const [textMeal, setTextMeal] = useState('');
    const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
    const [shutterFlash, setShutterFlash] = useState(false);
    const [analyzing, setAnalyzing] = useState(false);
    const [scanError, setScanError] = useState<string | null>(null);
    const [aiResult, setAiResult] = useState<AiScanResult | null>(null);
    const [modelUsed, setModelUsed] = useState<string | null>(null);
    const [multiplier, setMultiplier] = useState(1);

    const [manualOpen, setManualOpen] = useState(false);
    const [waterMl, setWaterMl] = useState(summary.water_ml);
    const [localMeals, setLocalMeals] = useState(meals);
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const galleryInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        setWaterMl(summary.water_ml);
    }, [summary.water_ml]);

    useEffect(() => {
        setLocalMeals(meals);
    }, [meals]);

    const addHydration = async (amountMl = 250) => {
        setWaterMl((prev) => prev + amountMl);
        try {
            const res = await fetch('/today/hydration', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...getCsrfHeaders(),
                },
                body: JSON.stringify({ amount_ml: amountMl }),
            });
            if (res.ok) {
                const json = await res.json();
                if (typeof json.water_ml === 'number') setWaterMl(json.water_ml);
            } else {
                setWaterMl((prev) => Math.max(0, prev - amountMl));
            }
        } catch {
            setWaterMl((prev) => Math.max(0, prev - amountMl));
        }
    };

    const deleteMealOptimistic = (mealId: number) => {
        const snapshot = localMeals;
        setLocalMeals((prev) => prev.filter((m) => m.id !== mealId));
        router.delete(`/fuel/meals/${mealId}`, {
            preserveScroll: true,
            onError: () => setLocalMeals(snapshot),
        });
    };

    const displayCalories = localMeals.reduce((acc, m) => acc + m.calories, 0);
    const displayProtein = Math.round(localMeals.reduce((acc, m) => acc + m.protein_g, 0) * 10) / 10;
    const displayCarbs = Math.round(localMeals.reduce((acc, m) => acc + m.carbs_g, 0) * 10) / 10;
    const displayFat = Math.round(localMeals.reduce((acc, m) => acc + m.fat_g, 0) * 10) / 10;

    // Trigger deep-linked Quick Log / Scan Meal sheets after initial paint so spring enter runs smoothly
    useEffect(() => {
        if (typeof window === 'undefined') return;
        const params = new URLSearchParams(window.location.search);
        const action = params.get('action');
        if (action !== 'scan' && action !== 'log') return;

        params.delete('action');
        const nextSearch = params.toString();
        const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
        window.history.replaceState(window.history.state, '', cleanUrl);

        let raf2 = 0;
        const raf1 = window.requestAnimationFrame(() => {
            raf2 = window.requestAnimationFrame(() => {
                if (action === 'scan') {
                    setCameraOpen(true);
                } else if (action === 'log') {
                    setManualOpen(true);
                }
            });
        });

        return () => {
            window.cancelAnimationFrame(raf1);
            if (raf2) window.cancelAnimationFrame(raf2);
        };
    }, []);

    const manualForm = useForm({
        logged_date: date,
        meal_slot: 'lunch' as 'breakfast' | 'lunch' | 'dinner' | 'snack',
        title: '',
        source: 'manual' as const,
        calories: 450,
        protein_g: 35,
        carbs_g: 45,
        fat_g: 12,
        save_as_preset: false,
    });

    // Manage live camera stream when Camera Viewfinder 07A opens
    useEffect(() => {
        if (!cameraOpen || scanMode === 'text' || aiResult || previewDataUrl) {
            streamRef.current?.getTracks().forEach((t) => t.stop());
            streamRef.current = null;
            return;
        }
        let cancelled = false;
        if (navigator.mediaDevices?.getUserMedia) {
            navigator.mediaDevices
                .getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
                .then((stream) => {
                    if (cancelled) {
                        stream.getTracks().forEach((t) => t.stop());
                        return;
                    }
                    streamRef.current = stream;
                    if (videoRef.current) {
                        videoRef.current.srcObject = stream;
                    }
                })
                .catch(() => {
                    // Graceful fallback: user can tap Gallery / native file picker
                });
        }
        return () => {
            cancelled = true;
            streamRef.current?.getTracks().forEach((t) => t.stop());
            streamRef.current = null;
        };
    }, [cameraOpen, scanMode, aiResult, previewDataUrl]);

    const runGeminiScan = async (imageBase64?: string) => {
        setScanError(null);
        setAnalyzing(true);
        try {
            const res = await fetch('/fuel/ai-analyze', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...getCsrfHeaders(),
                },
                body: JSON.stringify({
                    mode: scanMode,
                    image_base64: imageBase64 ?? null,
                    mime_type: 'image/jpeg',
                    context_note: contextNote || null,
                    text_description: scanMode === 'text' ? textMeal : null,
                }),
            });
            const data = await parseJsonSafe(res);
            if (!res.ok) throw new Error(String(data.message || 'Failed to analyze food.'));
            setAiResult(data.result as AiScanResult);
            setModelUsed(String(data.model_used || ''));
            setMultiplier(1);
        } catch (err) {
            setScanError(err instanceof Error ? err.message : 'Something went wrong.');
            setPreviewDataUrl(null);
        } finally {
            setAnalyzing(false);
        }
    };

    const captureShutter = async () => {
        if (scanMode === 'text') {
            if (textMeal.trim()) await runGeminiScan();
            return;
        }
        if (videoRef.current && videoRef.current.videoWidth > 0) {
            try {
                const video = videoRef.current;
                const scale = Math.min(1, 768 / Math.max(video.videoWidth, video.videoHeight));
                const canvas = document.createElement('canvas');
                canvas.width = Math.round(video.videoWidth * scale);
                canvas.height = Math.round(video.videoHeight * scale);
                canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
                const dataUrl = canvas.toDataURL('image/jpeg', 0.78);

                // Tactile still-photo shutter blink + freeze frame immediately (stops live camera recording feel)
                setShutterFlash(true);
                window.setTimeout(() => setShutterFlash(false), 160);
                video.pause();
                streamRef.current?.getTracks().forEach((t) => t.stop());
                streamRef.current = null;

                setPreviewDataUrl(dataUrl);
                await runGeminiScan(dataUrl);
            } catch (err) {
                setPreviewDataUrl(null);
                setScanError(err instanceof Error ? err.message : 'Failed to capture camera frame.');
            }
        } else {
            galleryInputRef.current?.click();
        }
    };

    const handleFilePicked = async (file: File) => {
        setScanError(null);
        try {
            const b64 = await compressImageToBase64(file, 768);
            setPreviewDataUrl(b64);
            await runGeminiScan(b64);
        } catch (err) {
            setScanError(err instanceof Error ? err.message : 'Unsupported image format. Please use JPG or PNG.');
        }
    };

    const logAiMeal = (savePreset: boolean) => {
        if (!aiResult) return;
        const scaledDetails: Record<string, number> = {};
        for (const [k, v] of Object.entries(aiResult.nutrition_details || {})) {
            scaledDetails[k] = Math.round(Number(v) * multiplier * 10) / 10;
        }

        router.post(
            '/fuel/meals',
            {
                logged_date: date,
                meal_slot: mealSlot,
                title: aiResult.title,
                source: scanMode === 'text' ? 'ai_text' : scanMode === 'label' ? 'ai_label' : 'ai_photo',
                portion_multiplier: multiplier,
                calories: Math.round(aiResult.calories * multiplier),
                protein_g: Math.round(aiResult.protein_g * multiplier * 10) / 10,
                carbs_g: Math.round(aiResult.carbs_g * multiplier * 10) / 10,
                fat_g: Math.round(aiResult.fat_g * multiplier * 10) / 10,
                nutrition_details: scaledDetails,
                items: aiResult.items,
                context_note: contextNote || null,
                ai_confidence: aiResult.confidence,
                save_as_preset: savePreset,
            },
            {
                onSuccess: () => {
                    setCameraOpen(false);
                    setAiResult(null);
                    setPreviewDataUrl(null);
                    setContextNote('');
                    setTextMeal('');
                },
            }
        );
    };

    const todayStr = new Date().toISOString().slice(0, 10);
    const isToday = date === todayStr;

    const shiftDate = (days: number) => {
        const d = new Date(`${date}T12:00:00`);
        d.setDate(d.getDate() + days);
        const nextStr = d.toISOString().slice(0, 10);
        if (nextStr > todayStr) return;
        router.get('/fuel', { date: nextStr }, { preserveScroll: true });
    };

    const targetKcal = profile?.target_calories ?? 2100;
    const targetP = profile?.target_protein_g ?? 175;
    const targetC = profile?.target_carbs_g ?? 210;
    const targetF = profile?.target_fat_g ?? 64;
    const targetWater = profile?.target_water_ml ?? 3000;
    const nd = summary.nutrition_details;

    return (
        <>
        <motion.div variants={pageVariants} initial="initial" animate="animate" className="space-y-4 pb-6">
            {/* Header + Date Navigator */}
            <motion.header variants={cardVariants} className="flex items-center justify-between pt-2">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-[#FAFAFA]">Fuel</h1>
                    <div className="mt-0.5 flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => shiftDate(-1)}
                            aria-label="Previous day"
                            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-[#27272A] bg-[#111114] text-[#A1A1AA] hover:text-[#FAFAFA]"
                        >
                            <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <AnimatePresence mode="wait">
                            <motion.span
                                key={date}
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -4 }}
                                transition={{ duration: 0.18, ease: EASE_ASCEND }}
                                className="inline-block min-w-[76px] text-center font-mono text-[10.5px] font-medium text-[#FAFAFA]"
                            >
                                {dateLabel}
                            </motion.span>
                        </AnimatePresence>
                        <button
                            type="button"
                            disabled={isToday}
                            onClick={() => shiftDate(1)}
                            aria-label="Next day"
                            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-[#27272A] bg-[#111114] text-[#A1A1AA] hover:text-[#FAFAFA] disabled:cursor-not-allowed disabled:opacity-30"
                        >
                            <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                        {!isToday && (
                            <button
                                type="button"
                                onClick={() => router.get('/fuel', { date: todayStr }, { preserveScroll: true })}
                                className="ml-1 cursor-pointer rounded-md border border-[#3F3F46] bg-[#18181B] px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#FAFAFA]"
                            >
                                Today
                            </button>
                        )}
                    </div>
                </div>
                <motion.button
                    whileTap={TACTILE_TAP}
                    onClick={() => {
                        setAiResult(null);
                        setPreviewDataUrl(null);
                        setScanError(null);
                        setCameraOpen(true);
                    }}
                    className="flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-[#FAFAFA] px-4 text-xs font-semibold text-[#09090B]"
                >
                    <Camera className="h-4 w-4" />
                    Scan Meal
                </motion.button>
            </motion.header>

            {/* Macro Summary Card */}
            <motion.section variants={cardVariants} className="rounded-2xl border border-[#27272A] bg-[#111114] p-4">
                <div className="flex items-baseline justify-between">
                    <div className="flex items-baseline gap-1.5">
                        <span className="font-mono text-3xl font-bold text-[#FAFAFA] tabular-nums">
                            {displayCalories.toLocaleString()}
                        </span>
                        <span className="font-mono text-xs text-[#A1A1AA] tabular-nums">
                            / {targetKcal.toLocaleString()} kcal
                        </span>
                    </div>
                    {summary.strava_active_kcal > 0 && (
                        <span className="font-mono text-[11px] font-semibold text-[#FC4C02]">
                            +{summary.strava_active_kcal} Run
                        </span>
                    )}
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3">
                    {[
                        ['PROTEIN', displayProtein, targetP, '#FFFFFF'],
                        ['CARBS', displayCarbs, targetC, '#A1A1AA'],
                        ['FAT', displayFat, targetF, '#71717A'],
                    ].map(([label, val, max, color]) => {
                        const pct = Math.min(100, Math.round(((val as number) / Math.max(1, max as number)) * 100));
                        return (
                            <div key={String(label)} className="space-y-1.5">
                                <span className="font-mono text-[9px] text-[#71717A]">{label}</span>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#202024]">
                                    <motion.div
                                        initial={{ width: 0 }}
                                        animate={{ width: `${pct}%` }}
                                        transition={{ duration: 0.55, ease: EASE_ASCEND }}
                                        style={{ backgroundColor: String(color) }}
                                        className="h-full rounded-full"
                                    />
                                </div>
                                <div className="font-mono text-[11px] font-semibold text-[#FAFAFA] tabular-nums">
                                    {Math.round(val as number)}/{max}g
                                </div>
                            </div>
                        );
                    })}
                </div>
            </motion.section>

            {/* Complete Nutrition Profile Card */}
            <motion.section variants={cardVariants} className="rounded-2xl border border-[#27272A] bg-[#111114] p-4">
                <div className="mb-3 flex items-center justify-between">
                    <span className="font-mono text-[10px] font-semibold tracking-widest text-[#A1A1AA]">
                        COMPLETE NUTRITION PROFILE
                    </span>
                    <button
                        type="button"
                        onClick={() => addHydration(250)}
                        className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[10.5px] font-semibold text-[#FAFAFA] hover:text-[#22C55E]"
                    >
                        <Droplets className="h-3.5 w-3.5" />
                        {(waterMl / 1000).toFixed(2)}/{(targetWater / 1000).toFixed(1)}L (+250)
                    </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                    {[
                        ['FIBER', `${nd.fiber_g ?? 0} / 30g`],
                        ['SUGAR', `${nd.sugar_g ?? 0}g`],
                        ['SAT. FAT', `${nd.saturated_fat_g ?? 0}g`],
                        ['SODIUM', `${Math.round(nd.sodium_mg ?? 0)}mg`],
                        ['POTASSIUM', `${Math.round(nd.potassium_mg ?? 0)}mg`],
                        ['CHOLEST.', `${Math.round(nd.cholesterol_mg ?? 0)}mg`],
                    ].map(([k, v]) => (
                        <div key={k} className="rounded-xl bg-[#09090B] px-3 py-2">
                            <div className="font-mono text-[8.5px] text-[#71717A]">{k}</div>
                            <div className="mt-0.5 font-mono text-xs font-semibold text-[#FAFAFA] tabular-nums">
                                {v}
                            </div>
                        </div>
                    ))}
                </div>

                <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                    {[
                        ['Vit D', nd.vitamin_d_pct ?? 0],
                        ['Vit C', nd.vitamin_c_pct ?? 0],
                        ['B12', nd.vitamin_b12_pct ?? 0],
                        ['Iron', nd.iron_pct ?? 0],
                        ['Calcium', nd.calcium_pct ?? 0],
                        ['Magnes.', nd.magnesium_pct ?? 0],
                        ['Zinc', nd.zinc_pct ?? 0],
                        ['Vit A', nd.vitamin_a_pct ?? 0],
                    ].map(([k, pct]) => {
                        const good = (pct as number) >= 75;
                        return (
                            <div
                                key={String(k)}
                                className={`rounded-lg px-2 py-1.5 text-center font-mono text-[9.5px] font-medium tabular-nums ${
                                    good
                                        ? 'bg-[#0E2618] text-[#22C55E]'
                                        : 'bg-[#18181B] text-[#A1A1AA]'
                                }`}
                            >
                                {k} {Math.round(pct as number)}%
                            </div>
                        );
                    })}
                </div>
            </motion.section>

            {/* Today's Meals */}
            <motion.section variants={cardVariants} className="space-y-2.5">
                <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-semibold tracking-widest text-[#71717A]">
                        TODAY&apos;S MEALS ({localMeals.length})
                    </span>
                    <button
                        onClick={() => setManualOpen(true)}
                        className="cursor-pointer font-mono text-[11px] font-semibold text-[#FAFAFA]"
                    >
                        + Manual / Preset
                    </button>
                </div>

                {localMeals.length === 0 ? (
                    <div className="rounded-2xl border border-[#27272A] bg-[#111114] p-5 text-center text-xs text-[#71717A]">
                        No meals logged today yet. Tap <strong>Scan Meal</strong> to snap your plate.
                    </div>
                ) : (
                    <AnimatePresence initial={false}>
                        {localMeals.map((meal) => (
                            <motion.div
                                key={meal.id}
                                layout
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, x: -24, height: 0, marginBottom: 0 }}
                                transition={{ duration: 0.24, ease: EASE_ASCEND }}
                                className="flex items-center justify-between rounded-2xl border border-[#27272A] bg-[#111114] px-4 py-3"
                            >
                                <div className="min-w-0 pr-3">
                                    <div className="truncate text-sm font-semibold text-[#FAFAFA]">{meal.title}</div>
                                    <div className="mt-0.5 font-mono text-[10px] text-[#A1A1AA] tabular-nums">
                                        {meal.meal_slot.toUpperCase()} · {meal.protein_g}P · {meal.carbs_g}C · {meal.fat_g}F
                                        {meal.nutrition_details?.fiber_g
                                            ? ` · Fiber ${meal.nutrition_details.fiber_g}g`
                                            : ''}
                                    </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-2.5">
                                    <div className="text-right">
                                        <div className="font-mono text-xs font-bold text-[#FAFAFA] tabular-nums">
                                            {meal.calories} kcal
                                        </div>
                                        <span className="inline-block rounded bg-[#18181B] px-1.5 py-0.5 font-mono text-[8.5px] text-[#A1A1AA]">
                                            {meal.source === 'ai_photo'
                                                ? 'AI Vision'
                                                : meal.source === 'preset'
                                                  ? 'Preset'
                                                  : 'Manual'}
                                        </span>
                                    </div>
                                    <motion.button
                                        whileTap={{ scale: 0.88 }}
                                        onClick={() => deleteMealOptimistic(meal.id)}
                                        aria-label="Delete meal"
                                        className="cursor-pointer p-1 text-[#52525B] hover:text-[#EF4444]"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </motion.button>
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                )}
            </motion.section>

            </motion.div>

            {/* ================================================================= */}
            {/* FULLSCREEN CAMERA VIEWFINDER (07A) + GEMINI REVIEW SHEET (07)    */}
            {/* Rendered outside transformed page container for true fixed 60fps  */}
            {/* ================================================================= */}
            <AnimatePresence>
                {cameraOpen && (
                    <motion.div
                        key="fuel-camera-modal"
                        initial={{ opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 20 }}
                        transition={SPRING_SHEET}
                        className="safe-top safe-bottom fixed inset-0 z-50 flex flex-col bg-[#09090B] text-[#FAFAFA] will-change-transform"
                    >
                        <div className="mx-auto flex h-full w-full max-w-md flex-col px-4 py-3">
                            {/* Top Camera HUD */}
                            <div className="mb-2.5 flex items-center justify-between gap-2">
                                <button
                                    type="button"
                                    aria-label="Close scanner"
                                    onClick={() => {
                                        if (aiResult) {
                                            setAiResult(null);
                                            setPreviewDataUrl(null);
                                        } else {
                                            setPreviewDataUrl(null);
                                            setCameraOpen(false);
                                        }
                                    }}
                                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#27272A] bg-[#111114] text-[#FAFAFA]"
                                >
                                    <X className="h-4 w-4" />
                                </button>

                                <div className="flex min-w-0 items-center gap-2 rounded-full border border-[#3F3F46] bg-[#111114] px-3.5 py-1.5">
                                    <span
                                        className={`h-2 w-2 shrink-0 rounded-full ${
                                            integrations?.gemini_connected ? 'bg-[#22C55E]' : 'bg-[#F59E0B]'
                                        }`}
                                    />
                                    <span className="truncate font-mono text-[10.5px] font-semibold">
                                        {aiResult
                                            ? `Vision AI · ${aiResult.confidence}%`
                                            : integrations?.gemini_vision_model || 'Vision AI · Max Detail'}
                                    </span>
                                </div>

                                <div className="w-10 shrink-0" aria-hidden="true" />
                            </div>

                            {/* Clean 4-Segment Meal Slot Bar (replaces native select bug on iOS) */}
                            <div className="mb-3 grid grid-cols-4 gap-1 rounded-2xl border border-[#27272A] bg-[#111114] p-1">
                                {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map((slot) => {
                                    const active = mealSlot === slot;
                                    return (
                                        <button
                                            key={slot}
                                            type="button"
                                            onClick={() => setMealSlot(slot)}
                                            className={`relative flex h-9 cursor-pointer items-center justify-center rounded-xl font-mono text-[10.5px] font-semibold uppercase tracking-wide transition-colors ${
                                                active
                                                    ? 'text-[#09090B]'
                                                    : 'text-[#71717A] hover:text-[#D4D4D8]'
                                            }`}
                                        >
                                            {active && (
                                                <motion.span
                                                    layoutId="scanner-meal-slot"
                                                    transition={SPRING_SNAPPY}
                                                    className="absolute inset-0 rounded-xl bg-[#FAFAFA]"
                                                />
                                            )}
                                            <span className="relative z-10">{slot}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            {!aiResult ? (
                                /* CAMERA VIEWFINDER 07A */
                                <>
                                    <div className="relative flex flex-1 flex-col items-center justify-between overflow-hidden rounded-[26px] border border-[#3F3F46] bg-gradient-to-b from-[#18181B] via-[#111114] to-[#09090B] p-4">
                                        {scanMode !== 'text' ? (
                                            <>
                                                {previewDataUrl ? (
                                                    <img
                                                        src={previewDataUrl}
                                                        alt="Captured meal"
                                                        className="absolute inset-0 h-full w-full object-cover"
                                                    />
                                                ) : (
                                                    <video
                                                        ref={videoRef}
                                                        autoPlay
                                                        playsInline
                                                        muted
                                                        className="absolute inset-0 h-full w-full object-cover opacity-85"
                                                    />
                                                )}

                                                {/* Instant Still-Camera Shutter Flash */}
                                                <AnimatePresence>
                                                    {shutterFlash && (
                                                        <motion.div
                                                            initial={{ opacity: 0.9 }}
                                                            animate={{ opacity: 0 }}
                                                            exit={{ opacity: 0 }}
                                                            transition={{ duration: 0.16, ease: 'easeOut' }}
                                                            className="pointer-events-none absolute inset-0 z-30 bg-white"
                                                        />
                                                    )}
                                                </AnimatePresence>

                                                {/* Sleek Monochrome Scanning Sweep While Analyzing Frozen Photo */}
                                                {analyzing && previewDataUrl && (
                                                    <motion.div
                                                        initial={{ top: '8%' }}
                                                        animate={{ top: ['8%', '88%', '8%'] }}
                                                        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                                                        className="pointer-events-none absolute right-4 left-4 z-20 h-[2px] bg-gradient-to-r from-transparent via-[#FAFAFA] to-transparent shadow-[0_0_12px_rgba(250,250,250,0.8)]"
                                                    />
                                                )}

                                                <div className="relative z-10 flex w-full items-center justify-between font-mono text-[9.5px] text-[#D4D4D8]">
                                                    <span className="rounded bg-black/75 px-2 py-0.5">
                                                        {previewDataUrl ? 'PHOTO CAPTURED' : '1.0× · PHOTO'}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1 rounded bg-black/75 px-2 py-0.5">
                                                        <Zap className="h-3 w-3" /> AUTO
                                                    </span>
                                                </div>

                                                {/* Precision Plate Framing Reticle (only shown before snap) */}
                                                {!previewDataUrl ? (
                                                    <div className="relative z-10 flex items-center justify-center">
                                                        <svg width="240" height="240" viewBox="0 0 268 268" fill="none">
                                                            <path d="M12 48V24C12 17.4 17.4 12 24 12H48" stroke="#FAFAFA" strokeWidth="2.5" strokeLinecap="round" />
                                                            <path d="M220 12H244C250.6 12 256 17.4 256 24V48" stroke="#FAFAFA" strokeWidth="2.5" strokeLinecap="round" />
                                                            <path d="M12 220V244C12 250.6 17.4 256 24 256H48" stroke="#FAFAFA" strokeWidth="2.5" strokeLinecap="round" />
                                                            <path d="M256 220V244C256 250.6 250.6 256 244 256H220" stroke="#FAFAFA" strokeWidth="2.5" strokeLinecap="round" />
                                                            <circle cx="134" cy="134" r="82" stroke="#FAFAFA" strokeOpacity="0.35" strokeWidth="1.2" strokeDasharray="5 5" />
                                                            <line x1="126" y1="134" x2="142" y2="134" stroke="#FAFAFA" strokeWidth="1.2" strokeOpacity="0.7" />
                                                            <line x1="134" y1="126" x2="134" y2="142" stroke="#FAFAFA" strokeWidth="1.2" strokeOpacity="0.7" />
                                                        </svg>
                                                    </div>
                                                ) : (
                                                    <div className="relative z-10" />
                                                )}

                                                <div className="relative z-10 rounded-full border border-[#27272A] bg-[#09090B]/92 px-3.5 py-1.5 font-mono text-[10px] text-[#FAFAFA] shadow-md shadow-black/40">
                                                    {analyzing
                                                        ? 'Analyzing macros & micronutrients...'
                                                        : 'Frame entire plate · Keep spoon visible for scale'}
                                                </div>
                                            </>
                                        ) : (
                                            <div className="flex h-full w-full flex-col justify-center gap-3 px-2">
                                                <div className="font-mono text-[10px] tracking-widest text-[#A1A1AA]">
                                                    QUICK TEXT LOG (FLASH-LITE)
                                                </div>
                                                <textarea
                                                    rows={4}
                                                    value={textMeal}
                                                    onChange={(e) => setTextMeal(e.target.value)}
                                                    placeholder="Example: 180g grilled chicken breast, 150g white rice, 2 boiled eggs, steamed broccoli"
                                                    className="w-full rounded-2xl border border-[#3F3F46] bg-[#09090B] p-4 text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#FAFAFA] focus:outline-none"
                                                />
                                            </div>
                                        )}
                                    </div>

                                    {scanError && (
                                        <div className="mt-2.5 rounded-xl border border-[#EF4444]/40 bg-[#2A1113] px-3.5 py-2 text-xs text-[#FCA5A5]">
                                            {scanError}{' '}
                                            {!integrations?.gemini_connected && (
                                                <Link href="/settings" className="underline">
                                                    Open Settings
                                                </Link>
                                            )}
                                        </div>
                                    )}

                                    {/* Mode Switcher with smooth spring pill */}
                                    <div className="mt-3 grid grid-cols-3 gap-1 rounded-full border border-[#27272A] bg-[#09090B] p-1">
                                        {[
                                            ['photo', 'Photo Scan'],
                                            ['label', 'Nutrition Label'],
                                            ['text', 'Quick Text'],
                                        ].map(([m, label]) => (
                                            <button
                                                key={m}
                                                type="button"
                                                onClick={() => setScanMode(m as typeof scanMode)}
                                                className={`relative h-8 cursor-pointer rounded-full font-mono text-[10px] font-semibold transition-colors ${
                                                    scanMode === m ? 'text-[#FAFAFA]' : 'text-[#71717A]'
                                                }`}
                                            >
                                                {scanMode === m && (
                                                    <motion.span
                                                        layoutId="fuel-scan-mode-pill"
                                                        transition={SPRING_SNAPPY}
                                                        className="absolute inset-0 rounded-full border border-[#3F3F46] bg-[#18181B]"
                                                    />
                                                )}
                                                <span className="relative z-10">{label}</span>
                                            </button>
                                        ))}
                                    </div>

                                    {/* Optional 1-Line Context Note */}
                                    {scanMode !== 'text' && (
                                        <div className="mt-2.5 flex items-center gap-2 rounded-2xl border border-[#27272A] bg-[#111114] px-3.5 py-2.5">
                                            <PenLine className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" />
                                            <input
                                                type="text"
                                                value={contextNote}
                                                onChange={(e) => setContextNote(e.target.value)}
                                                placeholder='+ Optional note: "half rice, grilled chicken, low oil"'
                                                className="w-full bg-transparent text-xs text-[#FAFAFA] placeholder-[#71717A] focus:outline-none"
                                            />
                                        </div>
                                    )}

                                    {/* Shutter Deck */}
                                    <div className="mt-3 flex items-center justify-between px-4 pt-1">
                                        <button
                                            onClick={() => galleryInputRef.current?.click()}
                                            className="flex cursor-pointer flex-col items-center gap-1"
                                        >
                                            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#3F3F46] bg-[#111114]">
                                                <ImageIcon className="h-5 w-5 text-[#FAFAFA]" />
                                            </span>
                                            <span className="font-mono text-[9.5px] text-[#A1A1AA]">Gallery</span>
                                        </button>

                                        <motion.button
                                            whileTap={{ scale: 0.92 }}
                                            disabled={analyzing}
                                            onClick={captureShutter}
                                            aria-label="Capture food photo"
                                            className="flex h-[74px] w-[74px] cursor-pointer items-center justify-center rounded-full border-[3px] border-[#FAFAFA] p-1.5 disabled:opacity-50"
                                        >
                                            <span
                                                className={`flex h-full w-full items-center justify-center rounded-full bg-[#FAFAFA] text-[#09090B] ${
                                                    analyzing ? 'animate-pulse' : ''
                                                }`}
                                            >
                                                <Sparkles className="h-5 w-5" />
                                            </span>
                                        </motion.button>

                                        <button
                                            onClick={() => {
                                                setPreviewDataUrl(null);
                                                setCameraOpen(false);
                                                setManualOpen(true);
                                            }}
                                            className="flex cursor-pointer flex-col items-center gap-1"
                                        >
                                            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#3F3F46] bg-[#111114]">
                                                <Plus className="h-5 w-5 text-[#FAFAFA]" />
                                            </span>
                                            <span className="font-mono text-[9.5px] text-[#A1A1AA]">Manual</span>
                                        </button>
                                    </div>

                                    <input
                                        ref={galleryInputRef}
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                            const f = e.target.files?.[0];
                                            e.target.value = '';
                                            if (f) handleFilePicked(f);
                                        }}
                                    />
                                </>
                            ) : (
                                /* GEMINI SNAP-TO-MACRO EDITABLE REVIEW (07) */
                                <motion.div
                                    initial={{ opacity: 0, y: 22 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.32, ease: EASE_ASCEND }}
                                    className="flex flex-1 flex-col gap-3 overflow-y-auto"
                                >
                                    {previewDataUrl && (
                                        <div className="relative h-32 overflow-hidden rounded-2xl border border-[#3F3F46]">
                                            <img
                                                src={previewDataUrl}
                                                alt="Scanned plate"
                                                className="h-full w-full object-cover"
                                            />
                                            <div className="absolute right-2 bottom-2 rounded-md bg-black/75 px-2 py-0.5 font-mono text-[9.5px] text-[#D4D4D8]">
                                                {modelUsed}
                                            </div>
                                        </div>
                                    )}

                                    <div className="rounded-2xl border border-[#27272A] bg-[#111114] p-4">
                                        <div className="text-sm font-semibold text-[#FAFAFA]">{aiResult.title}</div>
                                        <div className="mt-1 flex items-baseline justify-between">
                                            <span className="font-mono text-2xl font-bold text-[#FAFAFA] tabular-nums">
                                                {Math.round(aiResult.calories * multiplier)} kcal
                                            </span>
                                            <span className="font-mono text-xs text-[#A1A1AA] tabular-nums">
                                                {Math.round(aiResult.protein_g * multiplier)}P ·{' '}
                                                {Math.round(aiResult.carbs_g * multiplier)}C ·{' '}
                                                {Math.round(aiResult.fat_g * multiplier)}F
                                            </span>
                                        </div>
                                        <div className="mt-3 grid grid-cols-4 gap-1.5">
                                            {[0.5, 0.75, 1, 1.5].map((m) => (
                                                <button
                                                    key={m}
                                                    onClick={() => setMultiplier(m)}
                                                    className={`h-9 cursor-pointer rounded-lg font-mono text-xs font-semibold ${
                                                        multiplier === m
                                                            ? 'bg-[#FAFAFA] text-[#09090B]'
                                                            : 'bg-[#18181B] text-[#A1A1AA]'
                                                    }`}
                                                >
                                                    {m}×
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Detected Items */}
                                    <div className="space-y-1.5">
                                        {aiResult.items?.map((item, idx) => (
                                            <div
                                                key={idx}
                                                className="flex items-center justify-between rounded-xl border border-[#27272A] bg-[#111114] px-3.5 py-2.5"
                                            >
                                                <div>
                                                    <div className="text-xs font-semibold text-[#FAFAFA]">
                                                        {item.name}
                                                    </div>
                                                    <div className="text-[10px] text-[#A1A1AA]">
                                                        {Math.round(item.grams * multiplier)}g
                                                        {item.note ? ` · ${item.note}` : ''}
                                                    </div>
                                                </div>
                                                <div className="text-right font-mono">
                                                    <div className="text-xs font-bold text-[#FAFAFA]">
                                                        {Math.round(item.calories * multiplier)} kcal
                                                    </div>
                                                    <div className="text-[9.5px] text-[#71717A]">
                                                        {Math.round(item.protein_g * multiplier)}P{' '}
                                                        {Math.round(item.carbs_g * multiplier)}C{' '}
                                                        {Math.round(item.fat_g * multiplier)}F
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Full Nutrition Preview */}
                                    <div className="rounded-xl border border-[#27272A] bg-[#18181B] p-3 font-mono text-[10px] leading-relaxed text-[#D4D4D8]">
                                        <div className="mb-1 text-[9px] font-semibold text-[#A1A1AA]">
                                            FULL NUTRITION DETECTED
                                        </div>
                                        Fiber {Math.round((aiResult.nutrition_details?.fiber_g ?? 0) * multiplier * 10) / 10}g ·
                                        Sugar {Math.round((aiResult.nutrition_details?.sugar_g ?? 0) * multiplier * 10) / 10}g ·
                                        SatFat {Math.round((aiResult.nutrition_details?.saturated_fat_g ?? 0) * multiplier * 10) / 10}g ·
                                        Sodium {Math.round((aiResult.nutrition_details?.sodium_mg ?? 0) * multiplier)}mg ·
                                        Vit C {Math.round((aiResult.nutrition_details?.vitamin_c_pct ?? 0) * multiplier)}% ·
                                        Iron {Math.round((aiResult.nutrition_details?.iron_pct ?? 0) * multiplier)}%
                                    </div>

                                    <div className="mt-auto flex gap-2.5 pt-2">
                                        <button
                                            onClick={() => logAiMeal(true)}
                                            className="h-12 flex-1 cursor-pointer rounded-xl border border-[#27272A] bg-[#18181B] text-xs font-semibold text-[#FAFAFA]"
                                        >
                                            Save Preset & Log
                                        </button>
                                        <motion.button
                                            whileTap={TACTILE_TAP}
                                            onClick={() => logAiMeal(false)}
                                            className="h-12 flex-1 cursor-pointer rounded-xl bg-[#FAFAFA] text-xs font-semibold text-[#09090B]"
                                        >
                                            Log Meal
                                        </motion.button>
                                    </div>
                                </motion.div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Manual & Saved Presets Sheet */}
            <AnimatePresence>
                {manualOpen && (
                    <motion.div
                        key="fuel-manual-sheet"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.16 }}
                        className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
                    >
                        <div
                            onClick={() => setManualOpen(false)}
                            className="fixed inset-0 bg-black/80"
                        />
                        <motion.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={SPRING_SHEET}
                            className="safe-bottom relative z-10 max-h-[86vh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-[26px] border-t border-[#3F3F46] bg-[#111114] p-5 will-change-transform sm:rounded-[26px] sm:border"
                        >
                            <div className="mx-auto -mt-2 h-1 w-10 rounded-full bg-[#3F3F46] sm:hidden" />
                            <div className="flex items-center justify-between">
                                <h3 className="text-base font-semibold text-[#FAFAFA]">Add Manual / Saved Meals</h3>
                                <button onClick={() => setManualOpen(false)} className="cursor-pointer text-[#A1A1AA]">
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            {savedMeals.length > 0 && (
                                <div className="space-y-1.5">
                                    <div className="font-mono text-[9.5px] text-[#71717A]">1-TAP SAVED PRESETS</div>
                                    {savedMeals.map((sm) => (
                                        <button
                                            key={sm.id}
                                            onClick={() =>
                                                router.post(
                                                    '/fuel/meals',
                                                    {
                                                        logged_date: date,
                                                        meal_slot: mealSlot,
                                                        title: sm.title,
                                                        source: 'preset',
                                                        calories: sm.calories,
                                                        protein_g: sm.protein_g,
                                                        carbs_g: sm.carbs_g,
                                                        fat_g: sm.fat_g,
                                                        nutrition_details: sm.nutrition_details,
                                                    },
                                                    { onSuccess: () => setManualOpen(false) }
                                                )
                                            }
                                            className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-left hover:border-[#FAFAFA]"
                                        >
                                            <span className="text-xs font-medium text-[#FAFAFA]">{sm.title}</span>
                                            <span className="font-mono text-[11px] text-[#A1A1AA]">
                                                {sm.calories} kcal · {sm.protein_g}P
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            )}

                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    manualForm.post('/fuel/meals', {
                                        onSuccess: () => {
                                            setManualOpen(false);
                                            manualForm.reset();
                                        },
                                    });
                                }}
                                className="space-y-3 border-t border-[#27272A] pt-3"
                            >
                                <div className="font-mono text-[9.5px] text-[#71717A]">MANUAL ENTRY</div>
                                <div className="grid grid-cols-4 gap-1 rounded-xl border border-[#27272A] bg-[#09090B] p-1">
                                    {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map((slot) => (
                                        <button
                                            key={slot}
                                            type="button"
                                            onClick={() => manualForm.setData('meal_slot', slot)}
                                            className={`h-8 cursor-pointer rounded-lg font-mono text-[10px] font-semibold uppercase transition-colors ${
                                                manualForm.data.meal_slot === slot
                                                    ? 'bg-[#FAFAFA] text-[#09090B]'
                                                    : 'text-[#71717A] hover:text-[#D4D4D8]'
                                            }`}
                                        >
                                            {slot}
                                        </button>
                                    ))}
                                </div>
                                <input
                                    type="text"
                                    required
                                    placeholder="Meal name"
                                    value={manualForm.data.title}
                                    onChange={(e) => manualForm.setData('title', e.target.value)}
                                    className="h-11 w-full rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 text-sm text-[#FAFAFA]"
                                />
                                <div className="grid grid-cols-4 gap-2">
                                    {[
                                        ['KCAL', 'calories'],
                                        ['P (g)', 'protein_g'],
                                        ['C (g)', 'carbs_g'],
                                        ['F (g)', 'fat_g'],
                                    ].map(([lbl, key]) => (
                                        <label key={key} className="rounded-xl border border-[#27272A] bg-[#09090B] p-2">
                                            <span className="block font-mono text-[8.5px] text-[#71717A]">{lbl}</span>
                                            <input
                                                type="number"
                                                value={manualForm.data[key as 'calories' | 'protein_g' | 'carbs_g' | 'fat_g']}
                                                onChange={(e) =>
                                                    manualForm.setData(
                                                        key as 'calories' | 'protein_g' | 'carbs_g' | 'fat_g',
                                                        parseFloat(e.target.value) || 0
                                                    )
                                                }
                                                className="w-full bg-transparent font-mono text-sm font-bold text-[#FAFAFA] focus:outline-none"
                                            />
                                        </label>
                                    ))}
                                </div>
                                <label className="flex cursor-pointer items-center gap-2 text-xs text-[#A1A1AA]">
                                    <input
                                        type="checkbox"
                                        checked={manualForm.data.save_as_preset}
                                        onChange={(e) => manualForm.setData('save_as_preset', e.target.checked)}
                                    />
                                    Save as a Saved Meal Preset
                                </label>
                                <motion.button
                                    whileTap={TACTILE_TAP}
                                    type="submit"
                                    className="h-12 w-full cursor-pointer rounded-xl bg-[#FAFAFA] text-sm font-semibold text-[#09090B]"
                                >
                                    Log Meal
                                </motion.button>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}

export default function FuelPage(props: FuelProps) {
    return (
        <>
            <Head title="Fuel" />
            <AppLayout activeTab="fuel">
                <FuelContent {...props} />
            </AppLayout>
        </>
    );
}
