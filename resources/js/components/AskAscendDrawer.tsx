import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, Check, Dumbbell, Plus, Sparkles, X } from 'lucide-react';
import { Link, router } from '@inertiajs/react';
import { EASE_ASCEND, SPRING_SHEET, TACTILE_TAP } from '@/lib/motion';
import { getCsrfHeaders, parseJsonSafe } from '@/lib/http';
import type { AiContext, UserIntegrations } from '@/types/ascend';

interface AskCard {
    tag: string;
    tone: 'success' | 'warning' | 'neutral';
    body: string;
    action_label?: string | null;
}

interface SuggestedRoutineExercise {
    exercise_id: number;
    name: string;
    primary_muscle?: string;
    equipment?: string;
    target_sets: number;
    target_reps: string;
    rest_seconds: number;
}

interface SuggestedRoutine {
    name: string;
    muscles_summary: string;
    estimated_minutes: number;
    exercises: SuggestedRoutineExercise[];
}

interface ChatMessage {
    role: 'user' | 'assistant';
    text: string;
    cards?: AskCard[];
    routines?: SuggestedRoutine[];
    model?: string;
}

interface AskAscendDrawerProps {
    open: boolean;
    onClose: () => void;
    aiContext: AiContext | null;
    integrations: UserIntegrations | null;
}

const QUICK_PROMPTS = [
    'Build a machine-focused Push hypertrophy routine for me',
    'Create a 3-day Push / Pull / Legs split targeting my lagging muscles',
    'Quick high-protein dinner idea matching my remaining macros today',
];

export function AskAscendDrawer({ open, onClose, aiContext, integrations }: AskAscendDrawerProps) {
    const [question, setQuestion] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [savingKey, setSavingKey] = useState<string | null>(null);
    const [savedKeys, setSavedKeys] = useState<Record<string, boolean>>({});

    const submitQuestion = async (textToSend?: string) => {
        const q = (textToSend ?? question).trim();
        if (!q || loading) return;

        setError(null);
        setQuestion('');
        setMessages((prev) => [...prev, { role: 'user', text: q }]);
        setLoading(true);

        try {
            const res = await fetch('/ai/ask', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...getCsrfHeaders(),
                },
                body: JSON.stringify({ question: q }),
            });
            const data = await parseJsonSafe(res);
            if (!res.ok) {
                throw new Error(String(data.message || 'Unable to reach Ask Ascend.'));
            }
            setMessages((prev) => [
                ...prev,
                {
                    role: 'assistant',
                    text: String(data.reply || ''),
                    cards: (data.cards as AskCard[]) || [],
                    routines: (data.routines as SuggestedRoutine[]) || [],
                    model: String(data.model || ''),
                },
            ]);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Something went wrong.');
        } finally {
            setLoading(false);
        }
    };

    const saveRoutineFromAi = async (key: string, routine: SuggestedRoutine) => {
        if (savingKey || savedKeys[key]) return;
        setError(null);
        setSavingKey(key);

        try {
            const res = await fetch('/ai/routines', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...getCsrfHeaders(),
                },
                body: JSON.stringify({
                    name: routine.name,
                    muscles_summary: routine.muscles_summary,
                    estimated_minutes: routine.estimated_minutes,
                    exercises: routine.exercises.map((ex) => ({
                        exercise_id: ex.exercise_id,
                        target_sets: ex.target_sets,
                        target_reps: ex.target_reps,
                        rest_seconds: ex.rest_seconds,
                    })),
                }),
            });
            const data = await parseJsonSafe(res);
            if (!res.ok) {
                throw new Error(String(data.message || 'Could not save routine.'));
            }

            setSavedKeys((prev) => ({ ...prev, [key]: true }));
            router.flushAll();
            if (window.location.pathname === '/train') {
                router.reload({ only: ['routines'] });
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not save routine.');
        } finally {
            setSavingKey(null);
        }
    };

    const saveAllRoutines = async (msgIndex: number, routines: SuggestedRoutine[]) => {
        for (let rIdx = 0; rIdx < routines.length; rIdx++) {
            const key = `${msgIndex}-${rIdx}`;
            if (!savedKeys[key]) {
                await saveRoutineFromAi(key, routines[rIdx]);
            }
        }
    };

    return (
        <AnimatePresence>
            {open && (
                <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
                    {/* Scrim (ui-ux-pro-max high legibility dark scrim) */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-black/80"
                    />

                    {/* Foreground Obsidian Sheet */}
                    <motion.div
                        initial={{ y: '100%', opacity: 0.6 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: '100%', opacity: 0 }}
                        transition={SPRING_SHEET}
                        className="relative z-10 flex max-h-[86vh] w-full max-w-md flex-col rounded-t-[26px] border-t border-[#3F3F46] bg-[#111114] sm:rounded-[26px] sm:border"
                    >
                        {/* Grab handle */}
                        <div className="flex justify-center pt-3 pb-1 sm:hidden">
                            <div className="h-1 w-10 rounded-full bg-[#3F3F46]" />
                        </div>

                        {/* Header */}
                        <div className="flex items-center justify-between px-5 py-3">
                            <div className="flex items-center gap-2.5">
                                <Sparkles className="h-4 w-4 text-[#FAFAFA]" />
                                <h2 className="text-[17px] font-semibold tracking-tight text-[#FAFAFA]">
                                    Ask Ascend
                                </h2>
                                <span className="rounded-full border border-[#27272A] bg-[#18181B] px-2.5 py-0.5 font-mono text-[10px] text-[#A1A1AA]">
                                    {integrations?.gemini_chat_model || 'Flash-Lite'}
                                </span>
                            </div>
                            <motion.button
                                whileTap={TACTILE_TAP}
                                onClick={onClose}
                                aria-label="Close Ask Ascend"
                                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[#A1A1AA] transition-colors hover:bg-[#18181B] hover:text-[#FAFAFA]"
                            >
                                <X className="h-4 w-4" />
                            </motion.button>
                        </div>

                        {/* Compact Live Context Snapshot */}
                        {aiContext && (
                            <div className="mx-5 mb-3 rounded-xl border border-[#27272A] bg-[#09090B] px-3 py-2.5">
                                <div className="mb-1.5 font-mono text-[9px] font-semibold tracking-widest text-[#71717A] uppercase">
                                    Live Context Attached (~190 tokens)
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    <span className="rounded-md bg-[#18181B] px-2 py-1 font-mono text-[10px] text-[#FAFAFA] tabular-nums">
                                        {aiContext.goal} · {aiContext.kcal_left} kcal left
                                    </span>
                                    <span className="rounded-md bg-[#18181B] px-2 py-1 font-mono text-[10px] text-[#FAFAFA] tabular-nums">
                                        {aiContext.protein_left_g}g P left
                                    </span>
                                    <span className="rounded-md bg-[#18181B] px-2 py-1 font-mono text-[10px] text-[#F59E0B] tabular-nums">
                                        {aiContext.lowest_muscle}
                                    </span>
                                </div>
                            </div>
                        )}

                        {/* Conversation Stream */}
                        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-2">
                            {!integrations?.gemini_connected && (
                                <div className="rounded-2xl border border-[#27272A] bg-[#18181B] p-4 text-sm text-[#A1A1AA]">
                                    <p className="mb-2 font-medium text-[#FAFAFA]">Gemini API Key Not Connected</p>
                                    <p className="mb-3 text-xs leading-relaxed">
                                        Add your Google AI Studio API key in Settings. Ascend automatically selects the most efficient model on your account.
                                    </p>
                                    <Link
                                        href="/settings"
                                        onClick={onClose}
                                        className="inline-flex h-10 items-center rounded-xl bg-[#FAFAFA] px-4 text-xs font-semibold text-[#09090B]"
                                    >
                                        Open Settings →
                                    </Link>
                                </div>
                            )}

                            {messages.length === 0 && integrations?.gemini_connected && (
                                <div className="space-y-2 py-2">
                                    <p className="font-mono text-[10px] tracking-wider text-[#71717A] uppercase">
                                        Quick Contextual Prompts
                                    </p>
                                    {QUICK_PROMPTS.map((qp) => (
                                        <motion.button
                                            key={qp}
                                            whileTap={TACTILE_TAP}
                                            onClick={() => submitQuestion(qp)}
                                            className="w-full cursor-pointer rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 py-3 text-left text-xs text-[#D4D4D8] transition-colors hover:border-[#3F3F46] hover:text-[#FAFAFA]"
                                        >
                                            {qp}
                                        </motion.button>
                                    ))}
                                </div>
                            )}

                            {messages.map((msg, i) => (
                                <motion.div
                                    key={i}
                                    initial={{ opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.25, ease: EASE_ASCEND }}
                                    className={msg.role === 'user' ? 'flex justify-end' : 'space-y-2'}
                                >
                                    {msg.role === 'user' ? (
                                        <div className="max-w-[85%] rounded-2xl bg-[#FAFAFA] px-3.5 py-2.5 text-[13px] font-medium text-[#09090B]">
                                            {msg.text}
                                        </div>
                                    ) : (
                                        <div className="space-y-2.5 rounded-2xl border border-[#27272A] bg-[#18181B] p-3.5">
                                            <p className="text-[13px] leading-relaxed text-[#FAFAFA]">{msg.text}</p>
                                            {msg.cards?.map((card, cIdx) => (
                                                <div
                                                    key={cIdx}
                                                    className="border-t border-[#27272A] pt-2.5"
                                                >
                                                    <div
                                                        className={`mb-1 font-mono text-[10px] font-semibold tracking-wider uppercase ${
                                                            card.tone === 'success'
                                                                ? 'text-[#22C55E]'
                                                                : card.tone === 'warning'
                                                                  ? 'text-[#F59E0B]'
                                                                  : 'text-[#A1A1AA]'
                                                        }`}
                                                    >
                                                        {card.tag}
                                                    </div>
                                                    <p className="text-xs leading-relaxed text-[#D4D4D8]">{card.body}</p>
                                                </div>
                                            ))}

                                            {/* AI-Generated 1-Tap Saveable Routine Blueprints */}
                                            {msg.routines && msg.routines.length > 0 && (
                                                <div className="space-y-2.5 border-t border-[#27272A] pt-2.5">
                                                    {msg.routines.map((rt, rIdx) => {
                                                        const rKey = `${i}-${rIdx}`;
                                                        const isSaved = Boolean(savedKeys[rKey]);
                                                        const isSaving = savingKey === rKey;

                                                        return (
                                                            <div
                                                                key={rKey}
                                                                className="rounded-xl border border-[#27272A] bg-[#09090B] p-3"
                                                            >
                                                                <div className="flex items-start justify-between gap-2">
                                                                    <div className="min-w-0">
                                                                        <div className="flex items-center gap-1.5 font-mono text-[9px] font-semibold tracking-widest text-[#A1A1AA]">
                                                                            <Dumbbell className="h-3 w-3 text-[#22C55E]" />
                                                                            ROUTINE BLUEPRINT · ~{rt.estimated_minutes}M
                                                                        </div>
                                                                        <div className="mt-0.5 text-[13.5px] font-semibold text-[#FAFAFA]">
                                                                            {rt.name}
                                                                        </div>
                                                                        <div className="text-[11px] text-[#71717A]">
                                                                            {rt.muscles_summary}
                                                                        </div>
                                                                    </div>
                                                                    <span className="shrink-0 rounded-md bg-[#18181B] px-2 py-0.5 font-mono text-[9.5px] text-[#A1A1AA] tabular-nums">
                                                                        {rt.exercises.length} ex
                                                                    </span>
                                                                </div>

                                                                <div className="mt-2.5 space-y-1">
                                                                    {rt.exercises.map((ex, exIdx) => (
                                                                        <div
                                                                            key={`${rKey}-ex-${ex.exercise_id}`}
                                                                            className="flex items-center justify-between gap-2 rounded-lg bg-[#111114] px-2.5 py-1.5"
                                                                        >
                                                                            <div className="flex min-w-0 items-center gap-2">
                                                                                <span className="font-mono text-[9.5px] text-[#52525B] tabular-nums">
                                                                                    {String(exIdx + 1).padStart(2, '0')}
                                                                                </span>
                                                                                <span className="truncate text-[11.5px] font-medium text-[#E4E4E7]">
                                                                                    {ex.name}
                                                                                </span>
                                                                            </div>
                                                                            <span className="shrink-0 font-mono text-[10px] text-[#A1A1AA] tabular-nums">
                                                                                {ex.target_sets}×{ex.target_reps}
                                                                            </span>
                                                                        </div>
                                                                    ))}
                                                                </div>

                                                                <div className="mt-2.5 flex items-center gap-2">
                                                                    {isSaved ? (
                                                                        <>
                                                                            <span className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#22C55E]/40 bg-[#0E2618] font-mono text-[11px] font-semibold text-[#22C55E]">
                                                                                <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                                                                                Added to Routines
                                                                            </span>
                                                                            <Link
                                                                                href="/train"
                                                                                onClick={onClose}
                                                                                className="inline-flex h-9 items-center rounded-lg border border-[#27272A] bg-[#18181B] px-3 font-mono text-[10.5px] font-semibold text-[#FAFAFA] hover:border-[#3F3F46]"
                                                                            >
                                                                                Train →
                                                                            </Link>
                                                                        </>
                                                                    ) : (
                                                                        <motion.button
                                                                            whileTap={TACTILE_TAP}
                                                                            type="button"
                                                                            disabled={Boolean(savingKey)}
                                                                            onClick={() => saveRoutineFromAi(rKey, rt)}
                                                                            className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#FAFAFA] text-xs font-semibold text-[#09090B] transition-opacity disabled:opacity-50"
                                                                        >
                                                                            <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
                                                                            {isSaving ? 'Adding...' : 'Add to My Routines'}
                                                                        </motion.button>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}

                                                    {msg.routines.length > 1 &&
                                                        msg.routines.some((_, rIdx) => !savedKeys[`${i}-${rIdx}`]) && (
                                                            <motion.button
                                                                whileTap={TACTILE_TAP}
                                                                type="button"
                                                                disabled={Boolean(savingKey)}
                                                                onClick={() => saveAllRoutines(i, msg.routines!)}
                                                                className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#3F3F46] bg-[#111114] font-mono text-[11px] font-semibold text-[#FAFAFA] hover:border-[#FAFAFA] disabled:opacity-50"
                                                            >
                                                                <Plus className="h-3.5 w-3.5" />
                                                                Add All ({msg.routines.length} Routines)
                                                            </motion.button>
                                                        )}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </motion.div>
                            ))}

                            {loading && (
                                <div className="flex items-center gap-2 rounded-2xl border border-[#27272A] bg-[#18181B] px-4 py-3 font-mono text-xs text-[#A1A1AA]">
                                    <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-[#FAFAFA]" />
                                    Thinking via Flash-Lite...
                                </div>
                            )}

                            {error && (
                                <div className="rounded-xl border border-[#EF4444]/40 bg-[#2A1113] px-3.5 py-2.5 text-xs text-[#FCA5A5]">
                                    {error}
                                </div>
                            )}
                        </div>

                        {/* Input Bar */}
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                submitQuestion();
                            }}
                            className="safe-bottom border-t border-[#27272A] px-5 pt-3"
                        >
                            <div className="flex items-center gap-2 rounded-full border border-[#3F3F46] bg-[#09090B] py-1.5 pr-1.5 pl-4">
                                <input
                                    type="text"
                                    value={question}
                                    onChange={(e) => setQuestion(e.target.value)}
                                    placeholder="Ask about workouts, macros, goals..."
                                    className="w-full bg-transparent text-xs text-[#FAFAFA] placeholder-[#71717A] focus:outline-none"
                                />
                                <motion.button
                                    whileTap={TACTILE_TAP}
                                    type="submit"
                                    disabled={loading || !question.trim()}
                                    aria-label="Send message"
                                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#FAFAFA] text-[#09090B] transition-opacity disabled:opacity-35"
                                >
                                    <ArrowUp className="h-4 w-4" strokeWidth={2.4} />
                                </motion.button>
                            </div>
                        </form>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
