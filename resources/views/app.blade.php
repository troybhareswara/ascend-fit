<!DOCTYPE html>
<html lang="en" class="dark">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
    <meta name="description" content="Ascend — Minimalist Obsidian Monochrome gym tracker, Gemini Vision full nutrition scanner, GPS run tracker, muscle map, and goals.">
    <meta name="theme-color" content="#09090B">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <meta name="apple-mobile-web-app-title" content="Ascend">
    <meta name="csrf-token" content="{{ csrf_token() }}">

    <title inertia>Ascend</title>

    <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=2">
    <link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png?v=2">
    <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png?v=2">
    <link rel="manifest" href="/manifest.webmanifest?v=2">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..800;1,9..40,400..700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">

    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.tsx'])
    @inertiaHead
</head>
<body class="bg-[#09090B] text-[#FAFAFA] antialiased selection:bg-white/20 selection:text-white">
    @inertia
    <script>
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('/sw.js').catch(() => {});
            });
        }
        // Prevent iOS Safari pinch-zoom on the app shell while keeping Leaflet map zoom interactive
        ['gesturestart', 'gesturechange', 'gestureend'].forEach((evt) => {
            document.addEventListener(evt, (e) => {
                if (!e.target || !(e.target instanceof Element) || !e.target.closest('.leaflet-container')) {
                    e.preventDefault();
                }
            }, { passive: false });
        });
    </script>
</body>
</html>
