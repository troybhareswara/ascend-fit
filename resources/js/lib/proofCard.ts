interface ProofCardOptions {
    workoutName: string;
    durationMinutes: number;
    volumeKg: number;
    completedSets: number;
    prCount: number;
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
 * Generates a 1080x1920 (9:16 portrait / Story ratio) Obsidian Monochrome Proof Card PNG
 * with the Apex Arrow Logo A, optional proof photo, and workout telemetry.
 */
export async function downloadProofCardPng(opts: ProofCardOptions): Promise<void> {
    const W = 1080;
    const H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Background (Obsidian gradient or cover-cropped proof photo)
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#1C1C22');
    bgGrad.addColorStop(0.5, '#0F0F13');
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

            // Monochrome dark scrim overlay
            const scrim = ctx.createLinearGradient(0, 0, 0, H);
            scrim.addColorStop(0, 'rgba(9, 9, 11, 0.72)');
            scrim.addColorStop(0.45, 'rgba(9, 9, 11, 0.25)');
            scrim.addColorStop(1, 'rgba(9, 9, 11, 0.92)');
            ctx.fillStyle = scrim;
            ctx.fillRect(0, 0, W, H);
        } catch {
            // Keep clean obsidian gradient if photo fails to load
        }
    }

    // Subtle outer hairline border
    ctx.strokeStyle = '#3F3F46';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, W - 56, H - 56);

    // 2. Top-Left Apex Arrow Logo A
    ctx.save();
    ctx.translate(76, 92);
    const s = 0.64;
    ctx.scale(s, s);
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

    // Brand Wordmark
    ctx.fillStyle = '#FAFAFA';
    ctx.font = '700 34px "DM Sans", Inter, system-ui, sans-serif';
    ctx.fillText('A S C E N D', 166, 144);

    // Top-Right Date
    const dateStr = new Date()
        .toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
        .toUpperCase();
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '500 24px Inter, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(dateStr, W - 80, 140);
    ctx.textAlign = 'left';

    // PR Micro-Accent Pill (if any)
    if (opts.prCount > 0) {
        ctx.fillStyle = '#0E2618';
        ctx.strokeStyle = '#22C55E';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(80, H - 475, 224, 56, 999);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#22C55E';
        ctx.font = '700 22px Inter, system-ui, sans-serif';
        ctx.fillText(`${opts.prCount} NEW PR${opts.prCount > 1 ? 'S' : ''}`, 114, H - 439);
    }

    // 3. Bottom Hero Telemetry (9:16 Portrait)
    ctx.fillStyle = '#FAFAFA';
    ctx.font = '700 76px "DM Sans", Inter, system-ui, sans-serif';
    ctx.fillText(opts.workoutName, 80, H - 335);

    // Metric Blocks
    const metrics = [
        ['DURATION', `${opts.durationMinutes} min`],
        ['TOTAL VOLUME', `${Math.round(opts.volumeKg).toLocaleString()} kg`],
        ['SETS', `${opts.completedSets}`],
    ];
    metrics.forEach(([label, val], idx) => {
        const bx = 80 + idx * 315;
        ctx.fillStyle = '#A1A1AA';
        ctx.font = '600 21px Inter, system-ui, sans-serif';
        ctx.fillText(label, bx, H - 235);

        ctx.fillStyle = '#FAFAFA';
        ctx.font = '700 42px "DM Sans", Inter, system-ui, sans-serif';
        ctx.fillText(val, bx, H - 178);
    });

    // Footer Watermark
    ctx.fillStyle = '#71717A';
    ctx.font = '500 23px Inter, system-ui, sans-serif';
    ctx.fillText('Ascend', 80, H - 90);

    // Trigger download
    const slug = opts.workoutName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const link = document.createElement('a');
    link.download = `ascend-${slug}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
}
