import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { GpsPoint } from '@/lib/runCard';

interface LiveRunMapProps {
    points: GpsPoint[];
    currentPosition: GpsPoint | null;
    followUser?: boolean;
    heightClass?: string;
}

export function LiveRunMap({
    points,
    currentPosition,
    followUser = true,
    heightClass = 'h-64 sm:h-72',
}: LiveRunMapProps) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<L.Map | null>(null);
    const glowLineRef = useRef<L.Polyline | null>(null);
    const mainLineRef = useRef<L.Polyline | null>(null);
    const startDotRef = useRef<L.CircleMarker | null>(null);
    const liveDotRef = useRef<L.CircleMarker | null>(null);

    // Initialize Leaflet map with free CartoDB Dark Matter obsidian tiles
    useEffect(() => {
        if (!containerRef.current || mapRef.current) return;

        const defaultCenter: [number, number] = currentPosition
            ? [currentPosition.lat, currentPosition.lng]
            : points[0]
              ? [points[0].lat, points[0].lng]
              : [-6.2088, 106.8456]; // Default Jakarta fallback until GPS locks

        const map = L.map(containerRef.current, {
            center: defaultCenter,
            zoom: 16,
            zoomControl: false,
            attributionControl: false,
        });

        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            maxZoom: 19,
            subdomains: 'abcd',
        }).addTo(map);

        glowLineRef.current = L.polyline([], {
            color: '#FAFAFA',
            weight: 9,
            opacity: 0.22,
            lineCap: 'round',
            lineJoin: 'round',
        }).addTo(map);

        mainLineRef.current = L.polyline([], {
            color: '#FAFAFA',
            weight: 4,
            opacity: 0.95,
            lineCap: 'round',
            lineJoin: 'round',
        }).addTo(map);

        mapRef.current = map;

        return () => {
            map.remove();
            mapRef.current = null;
            glowLineRef.current = null;
            mainLineRef.current = null;
            startDotRef.current = null;
            liveDotRef.current = null;
        };
    }, []);

    // Update polyline & markers whenever GPS points change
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

            if (followUser) {
                map.panTo(pos, { animate: true, duration: 0.45 });
            } else if (latLngs.length >= 2) {
                map.fitBounds(L.latLngBounds(latLngs), { padding: [26, 26] });
            }
        }
    }, [points, currentPosition, followUser]);

    return (
        <div
            className={`relative w-full overflow-hidden rounded-[22px] border border-[#27272A] bg-[#09090B] ${heightClass}`}
        >
            <div ref={containerRef} className="h-full w-full" />
            <div className="pointer-events-none absolute right-2.5 bottom-2 z-[400] rounded bg-black/70 px-1.5 py-0.5 font-mono text-[8.5px] text-[#71717A]">
                CARTO Dark · OpenStreetMap
            </div>
        </div>
    );
}
