import React from 'react';
import type { GpsPoint } from '@/lib/runCard';

interface RouteThumbSvgProps {
    points: GpsPoint[];
    size?: number;
}

export function RouteThumbSvg({ points, size = 56 }: RouteThumbSvgProps) {
    if (!points || points.length < 2) {
        return (
            <div
                style={{ width: size, height: size }}
                className="flex shrink-0 items-center justify-center rounded-xl border border-[#27272A] bg-[#09090B] font-mono text-[9px] text-[#71717A]"
            >
                NO GPS
            </div>
        );
    }

    const lats = points.map((p) => p.lat);
    const lngs = points.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latSpan = Math.max(0.0004, maxLat - minLat);
    const lngSpan = Math.max(0.0004, maxLng - minLng);

    const pad = 8;
    const inner = size - pad * 2;
    const scale = Math.min(inner / lngSpan, inner / latSpan);
    const ox = pad + (inner - lngSpan * scale) / 2;
    const oy = pad + (inner - latSpan * scale) / 2;

    const coords = points.map((p) => ({
        x: ox + (p.lng - minLng) * scale,
        y: oy + (maxLat - p.lat) * scale,
    }));

    const d = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const start = coords[0];
    const end = coords[coords.length - 1];

    return (
        <div
            style={{ width: size, height: size }}
            className="shrink-0 overflow-hidden rounded-xl border border-[#27272A] bg-[#09090B]"
        >
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} fill="none">
                <path d={d} stroke="#FAFAFA" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx={start.x} cy={start.y} r="2.6" fill="#22C55E" />
                <circle cx={end.x} cy={end.y} r="2.4" fill="#FAFAFA" />
            </svg>
        </div>
    );
}
