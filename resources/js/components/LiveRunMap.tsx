import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, Minus, Plus } from 'lucide-react';
import type { GpsPoint } from '@/lib/runCard';

interface LiveRunMapProps {
    points: GpsPoint[];
    currentPosition: GpsPoint | null;
    followUser?: boolean;
    heightClass?: string;
}

type MapStyle = 'obsidian' | 'satellite';

export function LiveRunMap({
    points,
    currentPosition,
    followUser = true,
    heightClass = 'h-64 sm:h-72',
}: LiveRunMapProps) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<L.Map | null>(null);
    const tileLayerRef = useRef<L.TileLayer | null>(null);
    const glowLineRef = useRef<L.Polyline | null>(null);
    const mainLineRef = useRef<L.Polyline | null>(null);
    const startDotRef = useRef<L.CircleMarker | null>(null);
    const liveHaloRef = useRef<L.CircleMarker | null>(null);
    const liveDotRef = useRef<L.CircleMarker | null>(null);
    const hasCenteredInitiallyRef = useRef(false);

    const [mapStyle, setMapStyle] = useState<MapStyle>('obsidian');

    // Initialize Leaflet map with custom Ascend-themed Google Maps tiles
    useEffect(() => {
        if (!containerRef.current || mapRef.current) return;

        const defaultCenter: [number, number] = currentPosition
            ? [currentPosition.lat, currentPosition.lng]
            : points[0]
              ? [points[0].lat, points[0].lng]
              : [-6.2088, 106.8456];

        const map = L.map(containerRef.current, {
            center: defaultCenter,
            zoom: 16,
            zoomControl: false,
            attributionControl: false,
        });

        tileLayerRef.current = L.tileLayer('https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
            maxZoom: 20,
            subdomains: ['0', '1', '2', '3'],
            className: 'ascend-gmap-obsidian',
        }).addTo(map);

        glowLineRef.current = L.polyline([], {
            color: '#FAFAFA',
            weight: 10,
            opacity: 0.24,
            lineCap: 'round',
            lineJoin: 'round',
        }).addTo(map);

        mainLineRef.current = L.polyline([], {
            color: '#FAFAFA',
            weight: 4.5,
            opacity: 0.96,
            lineCap: 'round',
            lineJoin: 'round',
        }).addTo(map);

        mapRef.current = map;

        // Ensure tiles fill container cleanly after Framer Motion transitions / modal mounts
        const timer = window.setTimeout(() => map.invalidateSize(), 220);
        const ro = new ResizeObserver(() => map.invalidateSize());
        ro.observe(containerRef.current);

        return () => {
            window.clearTimeout(timer);
            ro.disconnect();
            map.remove();
            mapRef.current = null;
            tileLayerRef.current = null;
            glowLineRef.current = null;
            mainLineRef.current = null;
            startDotRef.current = null;
            liveHaloRef.current = null;
            liveDotRef.current = null;
            hasCenteredInitiallyRef.current = false;
        };
    }, []);

    // Switch between Obsidian Google Street Map and Dark Hybrid Satellite
    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;

        if (tileLayerRef.current) {
            tileLayerRef.current.remove();
        }

        const isSat = mapStyle === 'satellite';
        tileLayerRef.current = L.tileLayer(
            isSat
                ? 'https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}'
                : 'https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
            {
                maxZoom: 20,
                subdomains: ['0', '1', '2', '3'],
                className: isSat ? 'ascend-gmap-satellite' : 'ascend-gmap-obsidian',
            }
        ).addTo(map);
    }, [mapStyle]);

    // Update polyline & GPS markers whenever coordinates change
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !mainLineRef.current || !glowLineRef.current) return;

        const latLngs: [number, number][] = points.map((p) => [p.lat, p.lng]);
        glowLineRef.current.setLatLngs(latLngs);
        mainLineRef.current.setLatLngs(latLngs);

        if (latLngs.length > 0) {
            if (!startDotRef.current) {
                startDotRef.current = L.circleMarker(latLngs[0], {
                    radius: 6,
                    color: '#09090B',
                    weight: 2,
                    fillColor: '#22C55E',
                    fillOpacity: 1,
                }).addTo(map);
            } else {
                startDotRef.current.setLatLng(latLngs[0]);
            }
        } else if (startDotRef.current) {
            startDotRef.current.remove();
            startDotRef.current = null;
        }

        const activePt = currentPosition ?? points[points.length - 1] ?? null;
        if (activePt) {
            const pos: [number, number] = [activePt.lat, activePt.lng];
            if (!liveHaloRef.current) {
                liveHaloRef.current = L.circleMarker(pos, {
                    radius: 15,
                    color: '#22C55E',
                    weight: 1,
                    opacity: 0.35,
                    fillColor: '#22C55E',
                    fillOpacity: 0.16,
                }).addTo(map);
            } else {
                liveHaloRef.current.setLatLng(pos);
            }

            if (!liveDotRef.current) {
                liveDotRef.current = L.circleMarker(pos, {
                    radius: 7,
                    color: '#09090B',
                    weight: 2.5,
                    fillColor: '#FAFAFA',
                    fillOpacity: 1,
                }).addTo(map);
            } else {
                liveDotRef.current.setLatLng(pos);
            }

            // Center immediately on first GPS lock, or continuously while following user
            if (followUser || (!hasCenteredInitiallyRef.current && latLngs.length < 2)) {
                hasCenteredInitiallyRef.current = true;
                map.setView(pos, Math.max(map.getZoom(), 16), { animate: true });
            } else if (latLngs.length >= 2) {
                map.fitBounds(L.latLngBounds(latLngs), { padding: [28, 28] });
            }
        }
    }, [points, currentPosition, followUser]);

    const handleRecenter = () => {
        const map = mapRef.current;
        if (!map) return;

        if (points.length >= 2 && !followUser) {
            map.fitBounds(
                L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number])),
                { padding: [28, 28] }
            );
            return;
        }

        const target = currentPosition ?? points[points.length - 1];
        if (target) {
            map.setView([target.lat, target.lng], 16, { animate: true });
        }
    };

    return (
        <div
            className={`relative isolate z-0 w-full overflow-hidden rounded-[22px] border border-[#27272A] bg-[#09090B] ${heightClass}`}
        >
            <div ref={containerRef} className="h-full w-full" />

            {/* Top-left Obsidian / Satellite Map Style Switcher */}
            <div className="absolute top-2.5 left-2.5 z-[400] flex items-center gap-0.5 rounded-xl border border-[#27272A] bg-[#09090B]/92 p-0.5 shadow-md shadow-black/40">
                {(['obsidian', 'satellite'] as const).map((style) => (
                    <button
                        key={style}
                        type="button"
                        onClick={() => setMapStyle(style)}
                        className={`h-7 cursor-pointer rounded-lg px-2.5 font-mono text-[9.5px] font-semibold uppercase transition-colors ${
                            mapStyle === style
                                ? 'bg-[#FAFAFA] text-[#09090B]'
                                : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                        }`}
                    >
                        {style === 'obsidian' ? 'Map' : 'Sat'}
                    </button>
                ))}
            </div>

            {/* Bottom-right Zoom & GPS Re-center HUD */}
            <div className="absolute right-2.5 bottom-2.5 z-[400] flex flex-col gap-1.5">
                <div className="flex flex-col overflow-hidden rounded-xl border border-[#27272A] bg-[#09090B]/92 shadow-md shadow-black/40">
                    <button
                        type="button"
                        aria-label="Zoom in"
                        onClick={() => mapRef.current?.zoomIn()}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center border-b border-[#27272A] text-[#FAFAFA] transition-colors hover:bg-[#18181B]"
                    >
                        <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                        type="button"
                        aria-label="Zoom out"
                        onClick={() => mapRef.current?.zoomOut()}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center text-[#FAFAFA] transition-colors hover:bg-[#18181B]"
                    >
                        <Minus className="h-3.5 w-3.5" />
                    </button>
                </div>

                <button
                    type="button"
                    aria-label="Recenter map"
                    onClick={handleRecenter}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#27272A] bg-[#09090B]/92 text-[#FAFAFA] shadow-md shadow-black/40 transition-colors hover:border-[#FAFAFA]"
                >
                    <LocateFixed className="h-3.5 w-3.5" />
                </button>
            </div>

            {/* Subtle Obsidian attribution pill */}
            <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-[400] rounded-lg border border-[#27272A]/80 bg-[#09090B]/88 px-2 py-0.5 font-mono text-[8.5px] text-[#71717A]">
                Google Maps · Ascend Obsidian
            </div>
        </div>
    );
}
