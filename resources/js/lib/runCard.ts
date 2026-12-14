export interface GpsPoint {
    [key: string]: number | null | undefined;
    lat: number;
    lng: number;
    alt?: number | null;
    ts?: number;
}

export function formatPace(secPerKm: number): string {
    if (!secPerKm || !Number.isFinite(secPerKm) || secPerKm <= 0) return '--:--';
    const m = Math.floor(secPerKm / 60);
    const s = Math.round(secPerKm % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatDuration(sec: number): string {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    if (h > 0) {
        return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface RunCardOptions {
    title: string;
    activityType: string;
    distanceKm: number;
    durationSeconds: number;
    avgPaceSec: number;
    calories: number;
    elevationGainM: number;
    routePoints: GpsPoint[];
    photoUrl?: string | null;
}

function loadImg(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

/**
 * Exports a 1080x1920 (9:16 portrait / Story ratio) Obsidian Monochrome Run Proof Card PNG
 * featuring the actual recorded GPS route trace, Apex Arrow Logo A, and run telemetry.
 */
export async function downloadRunCardPng(opts: RunCardOptions): Promise<void> {
    const W = 1080;
    const H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#1B1B20');
    bgGrad.addColorStop(0.55, '#0F0F13');
    bgGrad.addColorStop(1, '#09090B');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    if (opts.photoUrl) {
        try {
            const img = await loadImg(opts.photoUrl);
            const scale = Math.max(W / img.width, H / img.height);
            const dw = img.width * scale;
            const dh = img.height * scale;
            ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);

            const scrim = ctx.createLinearGradient(0, 0, 0, H);
            scrim.addColorStop(0, 'rgba(9,9,11,0.75)');
            scrim.addColorStop(0.45, 'rgba(9,9,11,0.35)');
            scrim.addColorStop(1, 'rgba(9,9,11,0.92)');
            ctx.fillStyle = scrim;
            ctx.fillRect(0, 0, W, H);
        } catch {
            // fallback to obsidian backdrop
        }
    }

    ctx.strokeStyle = '#3F3F46';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, W - 56, H - 56);

    // Top-left Apex Arrow Logo A
    ctx.save();
    ctx.translate(76, 92);
    ctx.scale(0.64, 0.64);
    ctx.fillStyle = '#FAFAFA';
    ctx.beginPath();
    ctx.moveTo(18, 104);
    ctx.lineTo(53.5, 16);
    ctx.lineTo(66.5, 16);
    ctx.lineTo(102, 104);
    ctx.lineTo(83.5, 104);
    ctx.lineTo(60, 41.5);
    ctx.lineTo(36.5, 104);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(44, 88);
    ctx.lineTo(60, 63);
    ctx.lineTo(76, 88);
    ctx.lineTo(60, 79.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#FAFAFA';
    ctx.font = '700 34px "DM Sans", Inter, system-ui, sans-serif';
    ctx.fillText('A S C E N D', 166, 144);

    ctx.fillStyle = '#A1A1AA';
    ctx.font = '500 22px Inter, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(
        `${opts.activityType.toUpperCase()} · ${new Date()
            .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
            .toUpperCase()}`,
        W - 80,
        140
    );
    ctx.textAlign = 'left';

    // Draw GPS Route Polyline in Spacious 9:16 Center Canvas Box
    if (opts.routePoints.length >= 2) {
        const lats = opts.routePoints.map((p) => p.lat);
        const lngs = opts.routePoints.map((p) => p.lng);
        const minLat = Math.min(...lats);
        const maxLat = Math.max(...lats);
        const minLng = Math.min(...lngs);
        const maxLng = Math.max(...lngs);
        const latSpan = Math.max(0.0005, maxLat - minLat);
        const lngSpan = Math.max(0.0005, maxLng - minLng);

        const boxX = 120;
        const boxY = 270;
        const boxW = W - 240;
        const boxH = 980;
        const scale = Math.min(boxW / lngSpan, boxH / latSpan);
        const offsetX = boxX + (boxW - lngSpan * scale) / 2;
        const offsetY = boxY + (boxH - latSpan * scale) / 2;

        const project = (pt: GpsPoint) => ({
            x: offsetX + (pt.lng - minLng) * scale,
            y: offsetY + (maxLat - pt.lat) * scale,
        });

        // Soft white glow pass
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 250, 250, 0.22)';
        ctx.lineWidth = 22;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        opts.routePoints.forEach((pt, idx) => {
            const { x, y } = project(pt);
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Crisp foreground route line
        ctx.strokeStyle = '#FAFAFA';
        ctx.lineWidth = 9;
        ctx.stroke();

        // Start dot (emerald) & Finish dot (white)
        const pStart = project(opts.routePoints[0]);
        const pEnd = project(opts.routePoints[opts.routePoints.length - 1]);
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.arc(pStart.x, pStart.y, 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FAFAFA';
        ctx.beginPath();
        ctx.arc(pEnd.x, pEnd.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // Bottom Run Telemetry (spacious 9:16 Story footer)
    ctx.fillStyle = '#FAFAFA';
    ctx.font = '700 72px "DM Sans", Inter, system-ui, sans-serif';
    ctx.fillText(opts.title, 80, H - 375);

    const metrics = [
        ['DISTANCE', `${opts.distanceKm.toFixed(2)} km`],
        ['AVG PACE', `${formatPace(opts.avgPaceSec)} /km`],
        ['TIME', formatDuration(opts.durationSeconds)],
    ];
    metrics.forEach(([lbl, val], idx) => {
        const bx = 80 + idx * 320;
        ctx.fillStyle = '#A1A1AA';
        ctx.font = '600 21px Inter, system-ui, sans-serif';
        ctx.fillText(lbl, bx, H - 275);
        ctx.fillStyle = '#FAFAFA';
        ctx.font = '700 44px "DM Sans", Inter, system-ui, sans-serif';
        ctx.fillText(val, bx, H - 216);
    });

    ctx.fillStyle = '#A1A1AA';
    ctx.font = '500 23px Inter, system-ui, sans-serif';
    ctx.fillText(`+${opts.elevationGainM}m elev · ${opts.calories} kcal`, 80, H - 142);

    ctx.fillStyle = '#71717A';
    ctx.font = '500 23px Inter, system-ui, sans-serif';
    ctx.fillText('Ascend', 80, H - 86);

    const slug = opts.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const link = document.createElement('a');
    link.download = `ascend-run-${slug}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
}
