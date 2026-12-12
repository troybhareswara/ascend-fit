import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Search, X } from 'lucide-react';
import { SPRING_SNAPPY, TACTILE_TAP } from '@/lib/motion';

export interface ExerciseLibraryItem {
    id: number;
    name: string;
    equipment?: string;
    primary_muscle: string;
}

interface ExercisePickerListProps {
    exercises: ExerciseLibraryItem[];
    selectedIds?: number[];
    onSelect: (exerciseId: number) => void;
    multiSelect?: boolean;
}

const MUSCLE_GROUP_ORDER = [
    { id: 'chest', label: 'Chest', muscles: ['chest'] },
    { id: 'back', label: 'Back & Lats', muscles: ['lats', 'upper_back', 'lower_back'] },
    { id: 'shoulders', label: 'Shoulders', muscles: ['front_delts', 'side_delts', 'rear_delts'] },
    { id: 'biceps', label: 'Biceps', muscles: ['biceps', 'forearms'] },
    { id: 'triceps', label: 'Triceps', muscles: ['triceps'] },
    { id: 'quads', label: 'Quads', muscles: ['quads'] },
    { id: 'hamstrings_glutes', label: 'Glutes & Hams', muscles: ['hamstrings', 'glutes'] },
    { id: 'calves', label: 'Calves', muscles: ['calves'] },
    { id: 'core', label: 'Core', muscles: ['abs'] },
] as const;

const EQUIPMENT_STYLES: Record<string, string> = {
    machine: 'border-[#3F3F46] bg-[#18181B] text-[#FAFAFA]',
    cable: 'border-[#27272A] bg-[#141418] text-[#D4D4D8]',
    barbell: 'border-[#27272A] bg-[#111114] text-[#A1A1AA]',
    dumbbell: 'border-[#27272A] bg-[#111114] text-[#A1A1AA]',
    bodyweight: 'border-[#27272A] bg-[#111114] text-[#71717A]',
};

type EquipmentFilter = 'all' | 'machine' | 'cable' | 'free';

export function ExercisePickerList({
    exercises,
    selectedIds = [],
    onSelect,
    multiSelect = false,
}: ExercisePickerListProps) {
    const [search, setSearch] = useState('');
    const [groupFilter, setGroupFilter] = useState<string>('all');
    const [equipmentFilter, setEquipmentFilter] = useState<EquipmentFilter>('all');

    const grouped = useMemo(() => {
        const q = search.trim().toLowerCase();

        const filtered = exercises.filter((ex) => {
            const eq = (ex.equipment ?? '').toLowerCase();
            if (equipmentFilter === 'machine' && eq !== 'machine') return false;
            if (equipmentFilter === 'cable' && eq !== 'cable') return false;
            if (equipmentFilter === 'free' && !['barbell', 'dumbbell', 'bodyweight'].includes(eq)) {
                return false;
            }

            if (groupFilter !== 'all') {
                const grp = MUSCLE_GROUP_ORDER.find((g) => g.id === groupFilter);
                if (grp && !(grp.muscles as readonly string[]).includes(ex.primary_muscle)) {
                    return false;
                }
            }

            if (!q) return true;
            return (
                ex.name.toLowerCase().includes(q) ||
                ex.primary_muscle.replace('_', ' ').toLowerCase().includes(q) ||
                eq.includes(q)
            );
        });

        const sections: { id: string; label: string; items: ExerciseLibraryItem[] }[] = [];
        for (const grp of MUSCLE_GROUP_ORDER) {
            const items = filtered
                .filter((ex) => (grp.muscles as readonly string[]).includes(ex.primary_muscle))
                .sort((a, b) => a.name.localeCompare(b.name));
            if (items.length > 0) {
                sections.push({ id: grp.id, label: grp.label, items });
            }
        }

        const knownMuscles = new Set<string>(MUSCLE_GROUP_ORDER.flatMap((g) => [...g.muscles]));
        const other = filtered.filter((ex) => !knownMuscles.has(ex.primary_muscle));
        if (other.length > 0) {
            sections.push({ id: 'other', label: 'Other', items: other });
        }

        return sections;
    }, [exercises, search, groupFilter, equipmentFilter]);

    return (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* Row 1: Full-width Search Bar */}
            <div className="mb-2 shrink-0">
                <div className="flex h-10 w-full items-center gap-2 rounded-xl border border-[#27272A] bg-[#09090B] px-3 focus-within:border-[#FAFAFA]">
                    <Search className="h-3.5 w-3.5 shrink-0 text-[#71717A]" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search exercise, muscle, machine..."
                        className="h-full min-w-0 flex-1 bg-transparent text-xs text-[#FAFAFA] placeholder-[#71717A] focus:outline-none"
                    />
                    {search && (
                        <button
                            type="button"
                            aria-label="Clear search"
                            onClick={() => setSearch('')}
                            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#71717A] hover:text-[#FAFAFA]"
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    )}
                </div>
            </div>

            {/* Row 2: Clean 4-Column Equipment Segmented Control with spring pill */}
            <div className="mb-2 grid shrink-0 grid-cols-4 gap-1 rounded-xl border border-[#27272A] bg-[#09090B] p-1">
                {([
                    ['all', 'All'],
                    ['machine', 'Machine'],
                    ['cable', 'Cable'],
                    ['free', 'Free Wt'],
                ] as const).map(([val, lbl]) => (
                    <button
                        key={val}
                        type="button"
                        onClick={() => setEquipmentFilter(val)}
                        className={`relative h-7 cursor-pointer rounded-lg font-mono text-[10px] font-semibold uppercase transition-colors ${
                            equipmentFilter === val ? 'text-[#09090B]' : 'text-[#71717A] hover:text-[#D4D4D8]'
                        }`}
                    >
                        {equipmentFilter === val && (
                            <motion.span
                                layoutId="exercise-equipment-pill"
                                transition={SPRING_SNAPPY}
                                className="absolute inset-0 rounded-lg bg-[#FAFAFA]"
                            />
                        )}
                        <span className="relative z-10">{lbl}</span>
                    </button>
                ))}
            </div>

            {/* Row 3: Horizontally Scrollable Muscle Group Pills */}
            <div className="no-scrollbar mb-2.5 flex shrink-0 flex-nowrap items-center gap-1.5 overflow-x-auto py-0.5">
                <button
                    type="button"
                    onClick={() => setGroupFilter('all')}
                    className={`h-8 shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3 font-mono text-[10px] font-semibold transition-colors ${
                        groupFilter === 'all'
                            ? 'border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B]'
                            : 'border-[#27272A] bg-[#09090B] text-[#A1A1AA]'
                    }`}
                >
                    All Muscles
                </button>
                {MUSCLE_GROUP_ORDER.map((grp) => (
                    <button
                        key={grp.id}
                        type="button"
                        onClick={() => setGroupFilter(grp.id)}
                        className={`h-8 shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3 font-mono text-[10px] font-semibold transition-colors ${
                            groupFilter === grp.id
                                ? 'border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B]'
                                : 'border-[#27272A] bg-[#09090B] text-[#A1A1AA]'
                        }`}
                    >
                        {grp.label}
                    </button>
                ))}
            </div>

            {/* Row 4: Scrollable Grouped Exercise List */}
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain pr-0.5 pb-2">
                {grouped.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#27272A] py-8 text-center font-mono text-xs text-[#71717A]">
                        No exercises match your filter.
                    </div>
                ) : (
                    grouped.map((section) => (
                        <div key={section.id} className="space-y-1.5">
                            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#27272A]/70 bg-[#111114] py-1.5">
                                <span className="font-mono text-[10px] font-bold tracking-widest text-[#A1A1AA] uppercase">
                                    {section.label}
                                </span>
                                <span className="font-mono text-[9.5px] text-[#71717A]">
                                    {section.items.length}
                                </span>
                            </div>

                            {section.items.map((ex) => {
                                const picked = selectedIds.includes(ex.id);
                                const eq = (ex.equipment ?? 'other').toLowerCase();
                                return (
                                    <motion.button
                                        key={ex.id}
                                        type="button"
                                        whileTap={TACTILE_TAP}
                                        onClick={() => onSelect(ex.id)}
                                        className={`flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                                            picked
                                                ? 'border-[#FAFAFA] bg-[#18181B] text-[#FAFAFA]'
                                                : 'border-[#27272A] bg-[#09090B] text-[#E4E4E7] hover:border-[#3F3F46]'
                                        }`}
                                    >
                                        <div className="min-w-0 flex-1">
                                            <div className="truncate text-[13px] font-medium leading-tight">
                                                {ex.name}
                                            </div>
                                            <div className="mt-1 font-mono text-[9.5px] text-[#71717A] uppercase">
                                                {ex.primary_muscle.replace('_', ' ')}
                                            </div>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-2">
                                            {ex.equipment && (
                                                <span
                                                    className={`rounded-md border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                                                        EQUIPMENT_STYLES[eq] ??
                                                        'border-[#27272A] bg-[#111114] text-[#71717A]'
                                                    }`}
                                                >
                                                    {ex.equipment}
                                                </span>
                                            )}
                                            {multiSelect && (
                                                <span
                                                    className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                                                        picked
                                                            ? 'border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B]'
                                                            : 'border-[#3F3F46] bg-transparent'
                                                    }`}
                                                >
                                                    {picked && <Check className="h-3 w-3" strokeWidth={3} />}
                                                </span>
                                            )}
                                        </div>
                                    </motion.button>
                                );
                            })}
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
