import React from 'react';
import { motion } from 'framer-motion';

export interface MuscleStat {
    key: string;
    label: string;
    sets: number;
    target_sets: number;
    percentage: number;
    volume_kg: number;
    recovery: string;
    exercises: string[];
}

interface MuscleMapSvgProps {
    muscles: Record<string, MuscleStat>;
    selectedKey: string;
    onSelect: (key: string) => void;
}

function intensityColor(pct: number): string {
    if (pct >= 90) return '#FAFAFA';
    if (pct >= 70) return '#D4D4D8';
    if (pct >= 45) return '#A1A1AA';
    if (pct >= 20) return '#52525B';
    return '#27272A';
}

function strokeFor(key: string, pct: number, selectedKey: string): string {
    if (key === selectedKey) return '#22C55E';
    if (pct > 0 && pct <= 35) return '#F59E0B';
    return '#3F3F46';
}

export function MuscleMapSvg({ muscles, selectedKey, onSelect }: MuscleMapSvgProps) {
    const fill = (key: string) => intensityColor(muscles[key]?.percentage ?? 0);
    const stroke = (key: string) => strokeFor(key, muscles[key]?.percentage ?? 0, selectedKey);
    const sw = (key: string) => (key === selectedKey ? 1.8 : 1);

    const interactive = (key: string) => ({
        onClick: () => onSelect(key),
        className: 'cursor-pointer transition-opacity hover:opacity-90',
        role: 'button' as const,
        tabIndex: 0,
        'aria-label': `${muscles[key]?.label ?? key}: ${muscles[key]?.percentage ?? 0}%`,
    });

    return (
        <div className="flex flex-col items-center">
            <svg viewBox="0 0 326 220" className="w-full max-w-[330px]" fill="none" xmlns="http://www.w3.org/2000/svg">
                {/* FRONT SILHOUETTE */}
                <circle cx="82" cy="18" r="11" fill="#18181B" stroke="#3F3F46" strokeWidth="1.2" />
                <rect x="77" y="29" width="10" height="7" rx="3" fill="#27272A" />

                {/* Shoulders (Front/Side Delts) */}
                <motion.ellipse
                    animate={{ fill: fill('side_delts'), stroke: stroke('side_delts') }}
                    transition={{ duration: 0.4 }}
                    cx="52" cy="48" rx="9" ry="11" strokeWidth={sw('side_delts')}
                    {...interactive('side_delts')}
                />
                <motion.ellipse
                    animate={{ fill: fill('side_delts'), stroke: stroke('side_delts') }}
                    transition={{ duration: 0.4 }}
                    cx="112" cy="48" rx="9" ry="11" strokeWidth={sw('side_delts')}
                    {...interactive('side_delts')}
                />

                {/* Chest */}
                <motion.path
                    animate={{ fill: fill('chest'), stroke: stroke('chest') }}
                    transition={{ duration: 0.4 }}
                    d="M59 41C64 38 78 39 81 44V63C74 65 62 63 58 56L59 41Z"
                    strokeWidth={sw('chest')}
                    {...interactive('chest')}
                />
                <motion.path
                    animate={{ fill: fill('chest'), stroke: stroke('chest') }}
                    transition={{ duration: 0.4 }}
                    d="M105 41C100 38 86 39 83 44V63C90 65 102 63 106 56L105 41Z"
                    strokeWidth={sw('chest')}
                    {...interactive('chest')}
                />

                {/* Biceps */}
                <motion.rect
                    animate={{ fill: fill('biceps'), stroke: stroke('biceps') }}
                    transition={{ duration: 0.4 }}
                    x="44" y="61" width="11" height="28" rx="5.5" strokeWidth={sw('biceps')}
                    {...interactive('biceps')}
                />
                <motion.rect
                    animate={{ fill: fill('biceps'), stroke: stroke('biceps') }}
                    transition={{ duration: 0.4 }}
                    x="109" y="61" width="11" height="28" rx="5.5" strokeWidth={sw('biceps')}
                    {...interactive('biceps')}
                />

                {/* Forearms */}
                <motion.rect
                    animate={{ fill: fill('forearms'), stroke: stroke('forearms') }}
                    transition={{ duration: 0.4 }}
                    x="42" y="92" width="9" height="28" rx="4.5" strokeWidth={sw('forearms')}
                    {...interactive('forearms')}
                />
                <motion.rect
                    animate={{ fill: fill('forearms'), stroke: stroke('forearms') }}
                    transition={{ duration: 0.4 }}
                    x="113" y="92" width="9" height="28" rx="4.5" strokeWidth={sw('forearms')}
                    {...interactive('forearms')}
                />

                {/* Abs / Core */}
                <g {...interactive('abs')}>
                    <motion.rect animate={{ fill: fill('abs'), stroke: stroke('abs') }} transition={{ duration: 0.4 }} x="68" y="67" width="12" height="11" rx="3" strokeWidth={sw('abs')} />
                    <motion.rect animate={{ fill: fill('abs'), stroke: stroke('abs') }} transition={{ duration: 0.4 }} x="84" y="67" width="12" height="11" rx="3" strokeWidth={sw('abs')} />
                    <motion.rect animate={{ fill: fill('abs'), stroke: stroke('abs') }} transition={{ duration: 0.4 }} x="68" y="81" width="12" height="11" rx="3" strokeWidth={sw('abs')} />
                    <motion.rect animate={{ fill: fill('abs'), stroke: stroke('abs') }} transition={{ duration: 0.4 }} x="84" y="81" width="12" height="11" rx="3" strokeWidth={sw('abs')} />
                    <motion.rect animate={{ fill: fill('abs'), stroke: stroke('abs') }} transition={{ duration: 0.4 }} x="70" y="95" width="24" height="11" rx="4" strokeWidth={sw('abs')} />
                </g>

                {/* Quads */}
                <motion.path
                    animate={{ fill: fill('quads'), stroke: stroke('quads') }}
                    transition={{ duration: 0.4 }}
                    d="M62 112H80L77 162H64L62 112Z" strokeWidth={sw('quads')}
                    {...interactive('quads')}
                />
                <motion.path
                    animate={{ fill: fill('quads'), stroke: stroke('quads') }}
                    transition={{ duration: 0.4 }}
                    d="M84 112H102L100 162H87L84 112Z" strokeWidth={sw('quads')}
                    {...interactive('quads')}
                />

                {/* Calves Front */}
                <motion.rect animate={{ fill: fill('calves'), stroke: stroke('calves') }} transition={{ duration: 0.4 }} x="65" y="167" width="11" height="38" rx="5" strokeWidth={sw('calves')} {...interactive('calves')} />
                <motion.rect animate={{ fill: fill('calves'), stroke: stroke('calves') }} transition={{ duration: 0.4 }} x="88" y="167" width="11" height="38" rx="5" strokeWidth={sw('calves')} {...interactive('calves')} />

                {/* Divider */}
                <line x1="163" y1="14" x2="163" y2="206" stroke="#27272A" strokeWidth="1" strokeDasharray="3 3" />

                {/* BACK SILHOUETTE */}
                <circle cx="244" cy="18" r="11" fill="#18181B" stroke="#3F3F46" strokeWidth="1.2" />

                {/* Upper Back / Traps */}
                <motion.path
                    animate={{ fill: fill('upper_back'), stroke: stroke('upper_back') }}
                    transition={{ duration: 0.4 }}
                    d="M234 32H254L266 48L244 66L222 48L234 32Z" strokeWidth={sw('upper_back')}
                    {...interactive('upper_back')}
                />

                {/* Rear Delts */}
                <motion.ellipse animate={{ fill: fill('rear_delts'), stroke: stroke('rear_delts') }} transition={{ duration: 0.4 }} cx="214" cy="48" rx="9" ry="11" strokeWidth={sw('rear_delts')} {...interactive('rear_delts')} />
                <motion.ellipse animate={{ fill: fill('rear_delts'), stroke: stroke('rear_delts') }} transition={{ duration: 0.4 }} cx="274" cy="48" rx="9" ry="11" strokeWidth={sw('rear_delts')} {...interactive('rear_delts')} />

                {/* Lats */}
                <motion.path animate={{ fill: fill('lats'), stroke: stroke('lats') }} transition={{ duration: 0.4 }} d="M220 55L242 68V94L226 88L220 55Z" strokeWidth={sw('lats')} {...interactive('lats')} />
                <motion.path animate={{ fill: fill('lats'), stroke: stroke('lats') }} transition={{ duration: 0.4 }} d="M268 55L246 68V94L262 88L268 55Z" strokeWidth={sw('lats')} {...interactive('lats')} />

                {/* Lower Back */}
                <motion.rect animate={{ fill: fill('lower_back'), stroke: stroke('lower_back') }} transition={{ duration: 0.4 }} x="234" y="92" width="20" height="16" rx="4" strokeWidth={sw('lower_back')} {...interactive('lower_back')} />

                {/* Triceps */}
                <motion.rect animate={{ fill: fill('triceps'), stroke: stroke('triceps') }} transition={{ duration: 0.4 }} x="206" y="61" width="11" height="28" rx="5.5" strokeWidth={sw('triceps')} {...interactive('triceps')} />
                <motion.rect animate={{ fill: fill('triceps'), stroke: stroke('triceps') }} transition={{ duration: 0.4 }} x="271" y="61" width="11" height="28" rx="5.5" strokeWidth={sw('triceps')} {...interactive('triceps')} />

                {/* Forearms Back */}
                <motion.rect animate={{ fill: fill('forearms'), stroke: stroke('forearms') }} transition={{ duration: 0.4 }} x="204" y="92" width="9" height="28" rx="4.5" strokeWidth={sw('forearms')} {...interactive('forearms')} />
                <motion.rect animate={{ fill: fill('forearms'), stroke: stroke('forearms') }} transition={{ duration: 0.4 }} x="275" y="92" width="9" height="28" rx="4.5" strokeWidth={sw('forearms')} {...interactive('forearms')} />

                {/* Glutes */}
                <motion.ellipse animate={{ fill: fill('glutes'), stroke: stroke('glutes') }} transition={{ duration: 0.4 }} cx="234" cy="121" rx="10" ry="11" strokeWidth={sw('glutes')} {...interactive('glutes')} />
                <motion.ellipse animate={{ fill: fill('glutes'), stroke: stroke('glutes') }} transition={{ duration: 0.4 }} cx="254" cy="121" rx="10" ry="11" strokeWidth={sw('glutes')} {...interactive('glutes')} />

                {/* Hamstrings */}
                <motion.rect animate={{ fill: fill('hamstrings'), stroke: stroke('hamstrings') }} transition={{ duration: 0.4 }} x="224" y="135" width="15" height="30" rx="6" strokeWidth={sw('hamstrings')} {...interactive('hamstrings')} />
                <motion.rect animate={{ fill: fill('hamstrings'), stroke: stroke('hamstrings') }} transition={{ duration: 0.4 }} x="249" y="135" width="15" height="30" rx="6" strokeWidth={sw('hamstrings')} {...interactive('hamstrings')} />

                {/* Calves Back */}
                <motion.rect animate={{ fill: fill('calves'), stroke: stroke('calves') }} transition={{ duration: 0.4 }} x="227" y="169" width="11" height="36" rx="5" strokeWidth={sw('calves')} {...interactive('calves')} />
                <motion.rect animate={{ fill: fill('calves'), stroke: stroke('calves') }} transition={{ duration: 0.4 }} x="250" y="169" width="11" height="36" rx="5" strokeWidth={sw('calves')} {...interactive('calves')} />
            </svg>
            <div className="mt-1 grid w-full max-w-[330px] grid-cols-2 text-center font-mono text-[9px] font-semibold tracking-widest text-[#71717A]">
                <span>FRONT VIEW</span>
                <span>BACK VIEW</span>
            </div>
        </div>
    );
}
