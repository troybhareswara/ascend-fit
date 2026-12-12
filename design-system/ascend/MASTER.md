# Ascend Design System — Master Specification

> Generated and verified with **`ui-ux-pro-max-skill`** (Minimalism & Swiss Style + Dark Mode OLED + Mobile App-Shell Density 7/10, Variance 3/10).
> Target Product: **Ascend** (`https://ascend.bhareswara.site`) · Stack: Laravel + Inertia.js + React + Tailwind CSS (PWA).

---

## 1. Visual Direction & Tokens

- **Style:** Minimalism & Swiss Style on **OLED Dark Monochrome + Micro-Accent** (95% monochrome neutrals, ≤5% functional status micro-accents).
- **Primary Typography:** `Geist` (UI, headings, labels) + `Geist Mono` (`tabular-nums` for weights, reps, timers, calories, macros, percentages).
- **Iconography:** Strictly vector SVG icons (**Phosphor** `@phosphor-icons/react` or **Lucide** `lucide-react`), consistent `1.75px` stroke weight, `16 / 20 / 24px` token sizes. **Zero emojis as UI icons.**

### Color Tokens (`:root` / Tailwind)

| Token | Hex | Contrast / Role |
| :--- | :--- | :--- |
| `--color-bg-canvas` | `#09090B` | OLED true dark canvas |
| `--color-bg-surface` | `#111114` | Primary cards & navigation bar |
| `--color-bg-elevated` | `#18181B` | Modals, bottom sheets, elevated pills |
| `--color-bg-interactive` | `#202024` | Input tracks, subtle hover fills |
| `--color-bg-inverse` | `#FAFAFA` | Primary high-contrast CTA buttons |
| `--color-border-subtle` | `#27272A` | 1px hairline card/divider borders |
| `--color-border-strong` | `#3F3F46` | Active borders, focus boundaries |
| `--color-text-primary` | `#FAFAFA` | Primary text (~18.8:1 on `#09090B`) |
| `--color-text-secondary` | `#A1A1AA` | Secondary body/metadata (~7.6:1 on `#09090B`) |
| `--color-text-muted` | `#71717A` | Captions, ghost values (~4.4:1+ on `#09090B`) |
| `--color-macro-protein` | `#FFFFFF` | Protein priority progress bar |
| `--color-macro-carbs` | `#A1A1AA` | Carbohydrates progress bar |
| `--color-macro-fat` | `#71717A` | Fats progress bar |
| `--color-accent-success` | `#22C55E` | New PR, completed set, target hit |
| `--color-accent-success-bg` | `#0E2618` | Subtle emerald badge/row tint |
| `--color-accent-warning` | `#F59E0B` | Warmup tag, approaching limit |
| `--color-accent-danger` | `#EF4444` | Over-budget calorie, failure set, destructive |
| `--color-accent-strava` | `#FC4C02` | Strava sync indicator & cardio badge |

### Spacing & Radius Rhythm (4/8px Grid)
- Spacing: `4px (xs)`, `8px (sm)`, `12px (md)`, `16px (lg)`, `20px (xl)`, `24px (2xl)`.
- Radii: `8px (sm)`, `12px (md)`, `16px (lg)`, `20px (xl)`, `999px (full)`.

---

## 2. Mobile UX, Accessibility & Data-Viz Rules (`ui-ux-pro-max-skill`)

1. **Touch Targets:** Minimum `44×44pt` hit areas on mobile interactive controls (buttons, tab items, set checkmarks, quick-add pills) with `≥ 8px` gap between adjacent targets.
2. **Safe-Area Compliance:** Top status bar inset (`≥ 14px`) + bottom safe-area inset (`≥ 22px` with home-indicator clearance) so fixed navbars and CTA bars never collide with OS chrome.
3. **Bottom Navigation Limit:** Strictly **4 primary tabs** (`Today · Train · Fuel · Ascend`); secondary actions (`✦ Ask Ascend`, `Settings`) live in the header / slide-up drawer.
4. **Dark-Mode Contrast:** Never rely on low-contrast grays for readable body/label copy; maintain `≥ 4.5:1` for text and `≥ 3:1` for non-text icons/boundaries.
5. **Accessible Charts & Heatmaps:**
   - **365-Day Workout Heatmap:** Always pair monochrome intensity cells with an explicit `Less → More` scale legend and summary stats.
   - **Interactive Muscle Map (%):** Always pair monochrome shading with direct `%` + set count readouts (never color/brightness alone).
   - **Weight Trend Chart:** Show direct data labels, target dashed reference line, and 7-day rolling average indicator.
6. **Stable Interaction & Scrims:** No layout-shifting hover/press scales; transitions `150–250ms`; drawer/modal scrim `rgba(0,0,0,0.72)` for clear foreground isolation; respect `prefers-reduced-motion`.
