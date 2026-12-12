import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { EASE_ASCEND, SPRING_SNAPPY } from '@/lib/motion';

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

function strokeFor(isSelected: boolean, pct: number): string {
    if (isSelected) return '#22C55E';
    if (pct > 0 && pct <= 35) return '#F59E0B';
    return '#09090B';
}

function mirrorTransform(cx = 100): string {
    return `translate(${cx * 2}, 0) scale(-1, 1)`;
}

const HAND_PATH =
    'M39.5 180 L45 181 C47 187 48.2 194 47.5 200 C47 203 45.2 203 44.8 199.5 L43.5 194 ' +
    'C42 198 40.5 205 41.5 210 C42 212 39.5 213 37.5 209 C35 204 34.5 197 36 190 Z';

const FOOT_PATH =
    'M78.5 335 C76.5 345 73 354 70 361 C68 365.5 74.5 370 83.5 367.5 C87 366.5 87.5 360 86.5 351 L84 335 Z';

export function MuscleMapSvg({ muscles, selectedKey, onSelect }: MuscleMapSvgProps) {
    const [viewMode, setViewMode] = useState<'both' | 'front' | 'back'>('both');

    const pctOf = (key: string): number => {
        if (key === 'side_delts') {
            return Math.max(muscles.side_delts?.percentage ?? 0, muscles.front_delts?.percentage ?? 0);
        }
        return muscles[key]?.percentage ?? 0;
    };

    const isSelected = (key: string): boolean => {
        if (key === 'side_delts') {
            return selectedKey === 'side_delts' || selectedKey === 'front_delts';
        }
        return selectedKey === key;
    };

    const fill = (key: string) => intensityColor(pctOf(key));
    const stroke = (key: string) => strokeFor(isSelected(key), pctOf(key));
    const sw = (key: string) => (isSelected(key) ? 2 : 1.6);

    const interactive = (key: string) => ({
        onClick: () => onSelect(key),
        className: 'cursor-pointer transition-opacity hover:opacity-90 outline-none',
        role: 'button' as const,
        tabIndex: 0,
        'aria-label': `${muscles[key]?.label ?? key}: ${pctOf(key)}%`,
    });

    const renderMirrored = (key: string, d: string) => (
        <>
            <motion.path
                animate={{ fill: fill(key), stroke: stroke(key) }}
                transition={{ duration: 0.32 }}
                d={d}
                strokeWidth={sw(key)}
                strokeLinejoin="round"
                strokeLinecap="round"
            />
            <motion.path
                transform={mirrorTransform(100)}
                animate={{ fill: fill(key), stroke: stroke(key) }}
                transition={{ duration: 0.32 }}
                d={d}
                strokeWidth={sw(key)}
                strokeLinejoin="round"
                strokeLinecap="round"
            />
        </>
    );

    const viewBox =
        viewMode === 'front' ? '8 4 200 384' : viewMode === 'back' ? '212 4 200 384' : '0 4 420 384';

    const renderFrontFigure = (offsetX: number) => (
        <g
            transform={`translate(${offsetX}, 6)`}
            stroke="#09090B"
            strokeWidth="1.6"
            strokeLinejoin="round"
            strokeLinecap="round"
        >
            {/* Neck */}
            <path d="M88.5 49 L86 63.5 L100 78 L114 63.5 L111.5 49 Z" fill="#3F3F46" />

            {/* Head, Ears & Swept Athletic Hair */}
            <path d="M85.8 38 C83.8 38.5 83.8 43.5 86.2 44.5" fill="#3F3F46" />
            <path d="M114.2 38 C116.2 38.5 116.2 43.5 113.8 44.5" fill="#3F3F46" />
            <path
                d="M86 34 C85.5 43.5 88.5 51.5 93.5 56 C96.2 58.3 98 59 100 59 C102 59 103.8 58.3 106.5 56 C111.5 51.5 114.5 43.5 114 34 C114 27.5 109 23.5 100 23.5 C91 23.5 86 27.5 86 34 Z"
                fill="#3F3F46"
            />
            <path
                d="M85.8 35.5 C84.5 27.5 86.2 20 93.2 18 C98.5 16.5 104 14.5 110 17 C114.5 19 115.8 25.5 114.2 35.5 C112.2 29.8 110.5 26 107.2 26 C103 26 95.8 27 91 28 C88.5 28.6 87 31.8 85.8 35.5 Z"
                fill="#52525B"
            />

            {/* Collar Traps */}
            <g {...interactive('upper_back')}>{renderMirrored('upper_back', 'M86.5 60 L69 71.5 L93.5 74.5 Z')}</g>

            {/* Shoulders (Broader, Fuller Delts) */}
            <g {...interactive('side_delts')}>
                {renderMirrored('side_delts', 'M70 71.5 C53 72 45.5 82 47 97.5 C51.5 102 58 99.5 64.5 94 C68 86.5 70 78 70 71.5 Z')}
            </g>

            {/* Chest (Broader, Deeper Pecs) */}
            <g {...interactive('chest')}>
                {renderMirrored('chest', 'M100 76.5 C91 72 80 71 70 73 C65 81 62.5 91 64.5 100 C71 110 85 111.5 98 104 L100 101 Z')}
            </g>

            {/* Biceps (Fuller Muscular Upper Arms) */}
            <g {...interactive('biceps')}>
                {renderMirrored('biceps', 'M64.5 94 C58 99 52 101 47 97.5 C42 111 42.5 127 49.5 137 C56.5 135 63.5 124.5 66.5 112 C67.5 104.5 66.5 98.5 64.5 94 Z')}
            </g>

            {/* Forearms (Fuller Taper) */}
            <g {...interactive('forearms')}>
                {renderMirrored(
                    'forearms',
                    'M49.5 137 C43.5 131.5 40 137 38 147 C36 157.5 37 169 39.5 180 L45 181 C50.5 168.5 56.5 156 58 145 C58.5 137.5 55.5 134 49.5 137 Z'
                )}
                <path d="M48 139 C45.5 153 43.5 166 42 180" fill="none" stroke="#09090B" strokeWidth="1.2" />
                <path
                    transform={mirrorTransform(100)}
                    d="M48 139 C45.5 153 43.5 166 42 180"
                    fill="none"
                    stroke="#09090B"
                    strokeWidth="1.2"
                />
            </g>

            {/* Hands */}
            <path d={HAND_PATH} fill="#3F3F46" />
            <path transform={mirrorTransform(100)} d={HAND_PATH} fill="#3F3F46" />

            {/* Abs, Obliques & Lower V-Pelvis */}
            <g {...interactive('abs')}>
                {renderMirrored('abs', 'M65 101 C69 109 76.5 111.5 82 110.5 L84.5 155.5 L76 164.5 C74.5 148 71 128 65 101 Z')}
                {renderMirrored('abs', 'M76 164.5 L84.5 155.5 L92.5 181.5 C86 176.5 80.5 170.5 76 164.5 Z')}
                {renderMirrored('abs', 'M82 110.5 C88.5 111 94.8 108 100 103 V118.5 C93.8 120 87.5 121.5 82.5 122.5 Z')}
                {renderMirrored('abs', 'M82.5 122.5 C87.5 121.5 93.8 120 100 118.5 V134 C93.8 135.5 88 136.5 83.2 137.5 Z')}
                {renderMirrored('abs', 'M83.2 137.5 C88 136.5 93.8 135.5 100 134 V151 C93.8 151.5 88.5 152.5 84.5 153.5 Z')}
                <motion.path
                    animate={{ fill: fill('abs'), stroke: stroke('abs') }}
                    transition={{ duration: 0.32 }}
                    strokeWidth={sw('abs')}
                    d="M84.5 153.5 C89.5 152 94.8 151.2 100 151.2 C105.2 151.2 110.5 152 115.5 153.5 L107.5 181.5 C104.5 186.5 102 188 100 188 C98 188 95.5 186.5 92.5 181.5 Z"
                />
            </g>

            {/* Inner Thigh Adductors */}
            <path d="M76 164.5 C82.5 174 90.5 183 96.5 189 L91 228 C86 212 80 190 76 164.5 Z" fill="#3F3F46" />
            <path
                transform={mirrorTransform(100)}
                d="M76 164.5 C82.5 174 90.5 183 96.5 189 L91 228 C86 212 80 190 76 164.5 Z"
                fill="#3F3F46"
            />

            {/* Quads (Fuller Athletic Thighs) */}
            <g {...interactive('quads')}>
                {renderMirrored('quads', 'M76 164.5 C64 183 62.5 207 67.5 229 L74 249 C78.5 246.5 84.5 247 89 249.5 L92.5 227 C88 207 82 185 76 164.5 Z')}
            </g>

            {/* Knees */}
            <ellipse cx="81.5" cy="257" rx="8" ry="10.5" fill="#3F3F46" />
            <ellipse cx="118.5" cy="257" rx="8" ry="10.5" fill="#3F3F46" />

            {/* Calves Front (Fuller Athletic Lower Leg) */}
            <g {...interactive('calves')}>
                {renderMirrored(
                    'calves',
                    'M73.5 262.5 C65 275 64.5 294 71 312 L78.5 335 L84 334.5 C89.5 315 94 296 93.5 278.5 C93 270.5 91 264.5 88.5 261.5 C84 267 78 267.5 73.5 262.5 Z'
                )}
                <path d="M81 268 C80 291 80 313 81 334.5" fill="none" stroke="#09090B" strokeWidth="1.2" />
                <path
                    transform={mirrorTransform(100)}
                    d="M81 268 C80 291 80 313 81 334.5"
                    fill="none"
                    stroke="#09090B"
                    strokeWidth="1.2"
                />
            </g>

            {/* Feet */}
            <path d={FOOT_PATH} fill="#3F3F46" />
            <path transform={mirrorTransform(100)} d={FOOT_PATH} fill="#3F3F46" />
        </g>
    );

    const renderBackFigure = (offsetX: number) => (
        <g
            transform={`translate(${offsetX}, 6)`}
            stroke="#09090B"
            strokeWidth="1.6"
            strokeLinejoin="round"
            strokeLinecap="round"
        >
            {/* Head Back & Ears */}
            <path d="M85.8 38 C83.8 38.5 83.8 43.5 86.2 44.5" fill="#3F3F46" />
            <path d="M114.2 38 C116.2 38.5 116.2 43.5 113.8 44.5" fill="#3F3F46" />
            <path
                d="M86 34 C85.5 43.5 88.5 51.5 93.5 55.8 C96.5 57.8 103.5 57.8 106.5 55.8 C111.5 51.5 114.5 43.5 114 34 C114 21.5 108.5 16.5 100 16.5 C91.5 16.5 86 21.5 86 34 Z"
                fill="#3F3F46"
            />

            {/* Upper Back & Fuller Diamond Trapezius + Scapula Wings */}
            <g {...interactive('upper_back')}>
                <motion.path
                    animate={{ fill: fill('upper_back'), stroke: stroke('upper_back') }}
                    transition={{ duration: 0.32 }}
                    strokeWidth={sw('upper_back')}
                    d="M88.5 53.5 C93.5 52 106.5 52 111.5 53.5 L114 62.5 L134 73.5 L124 83 L100 132 L76 83 L66 73.5 L86 62.5 Z"
                />
                {renderMirrored('upper_back', 'M76 83 L66 74.5 C63 84 62 93 63.5 99.5 L86 102.5 Z')}
                <line x1="100" y1="53" x2="100" y2="130" stroke="#09090B" strokeWidth="1.5" />
                <path d="M100 66 L98 73.5 L100 81.5 L102 73.5 Z" fill="#09090B" stroke="none" />
            </g>

            {/* Rear Delts (Broader) */}
            <g {...interactive('rear_delts')}>
                {renderMirrored('rear_delts', 'M66.5 73.5 C50.5 74.5 44 84 46 99 C52.5 101.5 60 97.5 66.5 91 C70 84.5 71 78 66.5 73.5 Z')}
            </g>

            {/* Lats (Wider V-Taper Mid Back) */}
            <g {...interactive('lats')}>
                {renderMirrored('lats', 'M63.5 99.5 L86 102.5 L100 132 L100 137.5 L75 150 C70 134 65.5 117 63.5 99.5 Z')}
            </g>

            {/* Lower Back */}
            <g {...interactive('lower_back')}>
                <motion.path
                    animate={{ fill: fill('lower_back'), stroke: stroke('lower_back') }}
                    transition={{ duration: 0.32 }}
                    strokeWidth={sw('lower_back')}
                    d="M100 137.5 L75 150 L74 161 C83.5 162 93.5 167 100 176.5 C106.5 167 116.5 162 126 161 L125 150 Z"
                />
                <line x1="100" y1="137.5" x2="100" y2="175.5" stroke="#09090B" strokeWidth="1.5" />
            </g>

            {/* Triceps (Fuller) */}
            <g {...interactive('triceps')}>
                {renderMirrored('triceps', 'M64.5 94 C58 98.5 51.5 101 46 99 C41.5 112.5 42 128 48.5 138 C53.5 134 60 129.5 63.5 118 C66 108.5 66 99.5 64.5 94 Z')}
            </g>

            {/* Forearms Back (Fuller) */}
            <g {...interactive('forearms')}>
                {renderMirrored(
                    'forearms',
                    'M46 134 C41 140 38 152 38.5 164 L39.5 180 L45 181 C50.5 168.5 56.5 156 58 145 C58 138 54.5 135 51 139.5 C48.5 142.5 47 141.5 46 134 Z'
                )}
            </g>
            {/* Dark Elbow Accent */}
            <ellipse cx="49" cy="137.5" rx="3.2" ry="6.4" transform="rotate(-12 49 137.5)" fill="#09090B" stroke="none" />
            <ellipse cx="151" cy="137.5" rx="3.2" ry="6.4" transform="rotate(12 151 137.5)" fill="#09090B" stroke="none" />

            {/* Hands Back */}
            <path d={HAND_PATH} fill="#3F3F46" />
            <path transform={mirrorTransform(100)} d={HAND_PATH} fill="#3F3F46" />

            {/* Outer Hip Accent */}
            <path d="M69 185 C64.5 192.5 64 203 66.5 214 L72 197.5 Z" fill="#3F3F46" />
            <path transform={mirrorTransform(100)} d="M69 185 C64.5 192.5 64 203 66.5 214 L72 197.5 Z" fill="#3F3F46" />

            {/* Glutes (Fuller) */}
            <g {...interactive('glutes')}>
                {renderMirrored('glutes', 'M74 161 C66 171 66 187 72 197 C80.5 205 94.5 203 100 194.5 V176.5 C93.5 167 83.5 162 74 161 Z')}
            </g>

            {/* Hamstrings (Fuller) */}
            <g {...interactive('hamstrings')}>
                {renderMirrored('hamstrings', 'M72 197 C65 210 66.5 228 72 246 L76.5 264.5 C80.5 259.5 85.5 259.5 89.5 263.5 L94.5 239 C98.5 220 99.5 204 98 195.5 C90 202.5 79 204 72 197 Z')}
            </g>

            {/* Calves Back (Fuller Teardrop) */}
            <g {...interactive('calves')}>
                {renderMirrored('calves', 'M76 262.5 C66 273 65 294 72 313 L78.5 335 L84 335 C90 315 95 295 94 276 C93.5 267 90.5 262 87 260 C83 258 79 259.5 76 262.5 Z')}
            </g>

            {/* Feet Back */}
            <path d={FOOT_PATH} fill="#3F3F46" />
            <path transform={mirrorTransform(100)} d={FOOT_PATH} fill="#3F3F46" />
        </g>
    );

    return (
        <div className="flex flex-col items-center">
            {/* Compact View Switcher: Both / Front / Back with spring pill */}
            <div className="mb-2 flex items-center gap-1 rounded-xl border border-[#27272A] bg-[#09090B] p-0.5">
                {([
                    ['both', 'Both'],
                    ['front', 'Front'],
                    ['back', 'Back'],
                ] as const).map(([m, lbl]) => (
                    <button
                        key={m}
                        type="button"
                        onClick={() => setViewMode(m)}
                        className={`relative h-7 cursor-pointer rounded-lg px-3 font-mono text-[9.5px] font-semibold uppercase transition-colors ${
                            viewMode === m ? 'text-[#09090B]' : 'text-[#71717A] hover:text-[#D4D4D8]'
                        }`}
                    >
                        {viewMode === m && (
                            <motion.span
                                layoutId="muscle-view-pill"
                                transition={SPRING_SNAPPY}
                                className="absolute inset-0 rounded-lg bg-[#FAFAFA]"
                            />
                        )}
                        <span className="relative z-10">{lbl}</span>
                    </button>
                ))}
            </div>

            <AnimatePresence mode="wait">
                <motion.svg
                    key={viewMode}
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.22, ease: EASE_ASCEND }}
                    viewBox={viewBox}
                    className={`w-full ${viewMode === 'both' ? 'max-w-[375px]' : 'max-w-[220px]'}`}
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                >
                    {renderFrontFigure(8)}
                    {renderBackFigure(212)}
                </motion.svg>
            </AnimatePresence>

            <div
                className={`mt-1.5 grid w-full text-center font-mono text-[9px] font-semibold tracking-widest text-[#71717A] ${
                    viewMode === 'both' ? 'max-w-[375px] grid-cols-2' : 'max-w-[220px] grid-cols-1'
                }`}
            >
                {(viewMode === 'both' || viewMode === 'front') && <span>FRONT VIEW</span>}
                {(viewMode === 'both' || viewMode === 'back') && <span>BACK VIEW</span>}
            </div>
        </div>
    );
}
