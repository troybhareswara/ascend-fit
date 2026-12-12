import React, { useMemo, useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { EASE_ASCEND, slideHorizontalVariants, SPRING_SNAPPY, TACTILE_TAP } from '@/lib/motion';
import type { UserProfile } from '@/types/ascend';

interface Props {
    existingProfile: UserProfile | null;
}

export default function Onboarding({ existingProfile }: Props) {
    const [step, setStep] = useState<1 | 2 | 3>(1);
    const [stepDir, setStepDir] = useState(1);

    const goToStep = (next: 1 | 2 | 3) => {
        setStepDir(next >= step ? 1 : -1);
        setStep(next);
    };

    const form = useForm({
        sex: (existingProfile?.sex ?? 'male') as 'male' | 'female',
        age: existingProfile?.age ?? 24,
        height_cm: existingProfile?.height_cm ?? 176,
        current_weight_kg: existingProfile?.current_weight_kg ?? 78.4,
        target_weight_kg: existingProfile?.target_weight_kg ?? 74.0,
        body_fat_pct: existingProfile?.body_fat_pct ?? 16.5,
        activity_level: (existingProfile?.activity_level ?? 'moderate') as
            | 'sedentary'
            | 'light'
            | 'moderate'
            | 'very_active',
        weekly_gym_days: existingProfile?.gym_days?.length ?? existingProfile?.weekly_gym_days ?? 4,
        gym_days: (existingProfile?.gym_days && existingProfile.gym_days.length > 0
            ? existingProfile.gym_days
            : [1, 2, 4, 5]) as number[],
        goal_mode: (existingProfile?.goal_mode ?? 'cut') as 'cut' | 'bulk' | 'recomp' | 'maintain',
        weekly_rate_kg: existingProfile?.weekly_rate_kg ?? -0.5,
    });

    // Live client-side Mifflin-St Jeor preview synced with NutritionCalculator.php
    const preview = useMemo(() => {
        const w = Number(form.data.current_weight_kg) || 75;
        const h = Number(form.data.height_cm) || 175;
        const a = Number(form.data.age) || 24;
        const bmr = Math.round(10 * w + 6.25 * h - 5 * a + (form.data.sex === 'male' ? 5 : -161));
        const mult = { sedentary: 1.2, light: 1.375, moderate: 1.55, very_active: 1.725 }[
            form.data.activity_level
        ];
        const tdee = Math.round(bmr * mult);
        const delta =
            form.data.goal_mode === 'cut'
                ? -500
                : form.data.goal_mode === 'bulk'
                  ? 275
                  : form.data.goal_mode === 'recomp'
                    ? -150
                    : 0;
        const kcal = Math.max(1300, tdee + delta);
        const protein = Math.round(w * (form.data.goal_mode === 'cut' || form.data.goal_mode === 'recomp' ? 2.2 : 2.0));
        const fat = Math.round((kcal * 0.26) / 9);
        const carbs = Math.round(Math.max(200, kcal - protein * 4 - fat * 9) / 4);
        const water = Math.max(2000, Math.round((w * 38 + 250) / 250) * 250);
        return { bmr, tdee, kcal, protein, carbs, fat, water };
    }, [form.data]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/onboarding');
    };

    return (
        <>
            <Head title="Body Profile Setup" />
            <div className="safe-top safe-bottom flex min-h-dvh flex-col items-center justify-center bg-[#09090B] px-5 py-8 text-[#FAFAFA]">
                <form onSubmit={submit} className="w-full max-w-md space-y-6">
                    {/* 3-Step Animated Progress Indicator */}
                    <div className="grid grid-cols-3 gap-2">
                        {[1, 2, 3].map((s) => (
                            <div key={s} className="h-1 overflow-hidden rounded-full bg-[#27272A]">
                                <motion.div
                                    initial={false}
                                    animate={{ width: step >= s ? '100%' : '0%' }}
                                    transition={{ duration: 0.35, ease: EASE_ASCEND }}
                                    className="h-full bg-[#FAFAFA]"
                                />
                            </div>
                        ))}
                    </div>

                    <div className="space-y-1">
                        <div className="font-mono text-[10px] font-semibold tracking-widest text-[#71717A] uppercase">
                            STEP 0{step} / 03 · BODY PROFILE (REQUIRED)
                        </div>
                        <h1 className="text-2xl font-semibold tracking-tight text-[#FAFAFA]">
                            {step === 1 && 'Configure Your Baseline'}
                            {step === 2 && 'Activity & Goal Phase'}
                            {step === 3 && 'Your Ascend Plan'}
                        </h1>
                        <p className="text-xs leading-relaxed text-[#A1A1AA]">
                            {step === 1 && 'Used to calculate your BMR, daily calories, protein, and hydration targets.'}
                            {step === 2 && 'Select your activity level and current training phase.'}
                            {step === 3 && 'Auto-calculated baseline targets you can adjust anytime in Settings.'}
                        </p>
                    </div>

                    <AnimatePresence mode="wait" custom={stepDir}>
                        {step === 1 && (
                            <motion.div
                                key="step-1"
                                custom={stepDir}
                                variants={slideHorizontalVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                className="space-y-4"
                            >
                                {/* Sex Toggle */}
                                <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#27272A] bg-[#111114] p-1.5">
                                    {(['male', 'female'] as const).map((sex) => (
                                        <button
                                            key={sex}
                                            type="button"
                                            onClick={() => form.setData('sex', sex)}
                                            className={`relative h-11 cursor-pointer rounded-xl text-sm font-semibold capitalize transition-colors ${
                                                form.data.sex === sex ? 'text-[#09090B]' : 'text-[#A1A1AA]'
                                            }`}
                                        >
                                            {form.data.sex === sex && (
                                                <motion.span
                                                    layoutId="sex-pill"
                                                    transition={SPRING_SNAPPY}
                                                    className="absolute inset-0 rounded-xl bg-[#FAFAFA]"
                                                />
                                            )}
                                            <span className="relative z-10">{sex}</span>
                                        </button>
                                    ))}
                                </div>

                                {/* 2x2 Metric Inputs */}
                                <div className="grid grid-cols-2 gap-3">
                                    {[
                                        ['AGE', 'age', 'yrs', 1],
                                        ['HEIGHT', 'height_cm', 'cm', 0.5],
                                        ['CURRENT WEIGHT', 'current_weight_kg', 'kg', 0.1],
                                        ['TARGET WEIGHT', 'target_weight_kg', 'kg', 0.1],
                                    ].map(([label, field, unit, stepNum]) => (
                                        <label
                                            key={String(field)}
                                            className="flex flex-col gap-1.5 rounded-2xl border border-[#27272A] bg-[#111114] p-3.5 focus-within:border-[#FAFAFA]"
                                        >
                                            <span className="font-mono text-[9.5px] font-medium tracking-wider text-[#71717A]">
                                                {label}
                                            </span>
                                            <div className="flex items-baseline gap-1.5">
                                                <input
                                                    type="number"
                                                    step={Number(stepNum)}
                                                    value={form.data[field as keyof typeof form.data] as number}
                                                    onChange={(e) =>
                                                        form.setData(
                                                            field as 'age' | 'height_cm' | 'current_weight_kg' | 'target_weight_kg',
                                                            parseFloat(e.target.value) || 0
                                                        )
                                                    }
                                                    className="w-full bg-transparent font-mono text-2xl font-bold text-[#FAFAFA] tabular-nums focus:outline-none"
                                                />
                                                <span className="font-mono text-xs text-[#A1A1AA]">{unit}</span>
                                            </div>
                                        </label>
                                    ))}
                                </div>
                            </motion.div>
                        )}

                        {step === 2 && (
                            <motion.div
                                key="step-2"
                                custom={stepDir}
                                variants={slideHorizontalVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                className="space-y-4"
                            >
                                <div className="space-y-2">
                                    <span className="font-mono text-[10px] font-semibold tracking-wider text-[#71717A]">
                                        GOAL MODE
                                    </span>
                                    <div className="grid grid-cols-2 gap-2.5">
                                        {[
                                            ['cut', 'CUT', 'Fat Loss · −0.5 kg/wk'],
                                            ['bulk', 'LEAN BULK', 'Muscle Gain · +0.25 kg/wk'],
                                            ['recomp', 'RECOMP', 'Build & Lean Slowly'],
                                            ['maintain', 'MAINTAIN', 'Hold Weight & Strength'],
                                        ].map(([val, title, sub]) => {
                                            const act = form.data.goal_mode === val;
                                            return (
                                                <motion.button
                                                    key={val}
                                                    whileTap={TACTILE_TAP}
                                                    type="button"
                                                    onClick={() => form.setData('goal_mode', val as typeof form.data.goal_mode)}
                                                    className={`cursor-pointer rounded-2xl border p-3.5 text-left transition-colors ${
                                                        act
                                                            ? 'border-[#FAFAFA] bg-[#18181B]'
                                                            : 'border-[#27272A] bg-[#111114] hover:border-[#3F3F46]'
                                                    }`}
                                                >
                                                    <div className="font-mono text-xs font-bold text-[#FAFAFA]">{title}</div>
                                                    <div className="mt-0.5 text-[11px] text-[#A1A1AA]">{sub}</div>
                                                </motion.button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <span className="font-mono text-[10px] font-semibold tracking-wider text-[#71717A]">
                                        ACTIVITY LEVEL
                                    </span>
                                    <div className="grid grid-cols-2 gap-2">
                                        {[
                                            ['sedentary', 'Sedentary', 'Desk job'],
                                            ['light', 'Light', '1–3x active/wk'],
                                            ['moderate', 'Moderate', '4–5x gym/wk'],
                                            ['very_active', 'Very Active', '6x+ intense'],
                                        ].map(([val, title, sub]) => {
                                            const act = form.data.activity_level === val;
                                            return (
                                                <button
                                                    key={val}
                                                    type="button"
                                                    onClick={() => form.setData('activity_level', val as typeof form.data.activity_level)}
                                                    className={`cursor-pointer rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                                                        act
                                                            ? 'border-[#FAFAFA] bg-[#18181B]'
                                                            : 'border-[#27272A] bg-[#111114]'
                                                    }`}
                                                >
                                                    <div className="text-xs font-semibold text-[#FAFAFA]">{title}</div>
                                                    <div className="text-[10.5px] text-[#71717A]">{sub}</div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <div className="flex justify-between font-mono text-[10px] text-[#71717A]">
                                        <span>PREFERRED GYM DAYS</span>
                                        <span className="text-[#FAFAFA]">
                                            {form.data.gym_days.length}x / week
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-7 gap-1.5">
                                        {[
                                            [1, 'Mon'],
                                            [2, 'Tue'],
                                            [3, 'Wed'],
                                            [4, 'Thu'],
                                            [5, 'Fri'],
                                            [6, 'Sat'],
                                            [7, 'Sun'],
                                        ].map(([dayNum, label]) => {
                                            const num = dayNum as number;
                                            const active = form.data.gym_days.includes(num);
                                            return (
                                                <button
                                                    key={num}
                                                    type="button"
                                                    onClick={() => {
                                                        const exists = form.data.gym_days.includes(num);
                                                        if (exists && form.data.gym_days.length <= 1) return;
                                                        const next = exists
                                                            ? form.data.gym_days.filter((d) => d !== num)
                                                            : [...form.data.gym_days, num].sort((a, b) => a - b);
                                                        form.setData({
                                                            ...form.data,
                                                            gym_days: next,
                                                            weekly_gym_days: next.length,
                                                        });
                                                    }}
                                                    className={`flex h-11 cursor-pointer flex-col items-center justify-center rounded-xl border font-mono text-[10.5px] font-semibold transition-colors ${
                                                        active
                                                            ? 'border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B]'
                                                            : 'border-[#27272A] bg-[#111114] text-[#71717A] hover:text-[#D4D4D8]'
                                                    }`}
                                                >
                                                    {label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <p className="text-[11px] text-[#71717A]">
                                        Choose your exact training days. Unselected days are marked as planned rest days.
                                    </p>
                                </div>
                            </motion.div>
                        )}

                        {step === 3 && (
                            <motion.div
                                key="step-3"
                                custom={stepDir}
                                variants={slideHorizontalVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                className="space-y-4"
                            >
                                <div className="rounded-2xl border border-[#3F3F46] bg-[#111114] p-5">
                                    <div className="flex items-center justify-between">
                                        <span className="font-mono text-[10px] font-semibold tracking-widest text-[#A1A1AA]">
                                            DAILY TARGET · {form.data.goal_mode.toUpperCase()}
                                        </span>
                                        <span className="rounded-md bg-[#0E2618] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#22C55E]">
                                            BMR {preview.bmr} · TDEE {preview.tdee}
                                        </span>
                                    </div>

                                    <div className="mt-3 font-mono text-3xl font-bold text-[#FAFAFA] tabular-nums">
                                        {preview.kcal.toLocaleString()}{' '}
                                        <span className="text-sm font-normal text-[#A1A1AA]">kcal/day</span>
                                    </div>

                                    <div className="mt-4 grid grid-cols-4 gap-2">
                                        {[
                                            ['PROTEIN', `${preview.protein}g`],
                                            ['CARBS', `${preview.carbs}g`],
                                            ['FAT', `${preview.fat}g`],
                                            ['WATER', `${(preview.water / 1000).toFixed(1)}L`],
                                        ].map(([k, v]) => (
                                            <div key={k} className="rounded-xl bg-[#18181B] px-2 py-2.5 text-center">
                                                <div className="font-mono text-[8.5px] text-[#71717A]">{k}</div>
                                                <div className="mt-0.5 font-mono text-sm font-bold text-[#FAFAFA] tabular-nums">
                                                    {v}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="rounded-2xl border border-[#27272A] bg-[#111114] p-4 text-xs leading-relaxed text-[#A1A1AA]">
                                    <div className="mb-1 flex items-center gap-2 font-medium text-[#FAFAFA]">
                                        <Check className="h-4 w-4 text-[#22C55E]" />
                                        Starter PPL Split & Initial Weight Automatically Configured
                                    </div>
                                    Push Day A, Pull Day B, and Legs &amp; Core are ready to use in the Train tab.
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Navigation Controls */}
                    <div className="flex gap-3 pt-2">
                        {step > 1 && (
                            <motion.button
                                whileTap={TACTILE_TAP}
                                type="button"
                                onClick={() => goToStep((step - 1) as 1 | 2)}
                                className="flex h-13 cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-[#27272A] bg-[#111114] px-5 text-sm font-medium text-[#FAFAFA]"
                            >
                                <ArrowLeft className="h-4 w-4" />
                                Back
                            </motion.button>
                        )}

                        {step < 3 ? (
                            <motion.button
                                whileTap={TACTILE_TAP}
                                type="button"
                                onClick={() => goToStep((step + 1) as 2 | 3)}
                                className="flex h-13 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#FAFAFA] text-sm font-semibold text-[#09090B]"
                            >
                                Continue
                                <ArrowRight className="h-4 w-4" />
                            </motion.button>
                        ) : (
                            <motion.button
                                whileTap={TACTILE_TAP}
                                type="submit"
                                disabled={form.processing}
                                className="flex h-13 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#FAFAFA] text-sm font-semibold text-[#09090B] disabled:opacity-50"
                            >
                                Enter Ascend
                                <ArrowRight className="h-4 w-4" />
                            </motion.button>
                        )}
                    </div>
                </form>
            </div>
        </>
    );
}
