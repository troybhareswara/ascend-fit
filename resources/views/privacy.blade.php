<!DOCTYPE html>
<html lang="en" class="dark">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>Privacy Policy — Ascend</title>
    <meta name="description" content="Privacy Policy for Ascend (ascend.bhareswara.site), a minimalist personal gym, nutrition, and GPS run tracker.">
    <meta name="theme-color" content="#09090B">
    <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=2">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&display=swap" rel="stylesheet">
    <style>
        :root { color-scheme: dark; }
        * { box-sizing: border-box; }
        body {
            margin: 0;
            background: #09090B;
            color: #FAFAFA;
            font-family: 'Geist', ui-sans-serif, system-ui, -apple-system, sans-serif;
            -webkit-font-smoothing: antialiased;
            line-height: 1.65;
        }
        .wrap {
            max-width: 680px;
            margin: 0 auto;
            padding: max(2rem, env(safe-area-inset-top)) 1.25rem max(3rem, env(safe-area-inset-bottom));
        }
        .topbar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding-bottom: 1.5rem;
            border-bottom: 1px solid #27272A;
            margin-bottom: 2rem;
        }
        .brand {
            display: inline-flex;
            align-items: center;
            gap: 0.625rem;
            text-decoration: none;
            color: #FAFAFA;
            font-weight: 700;
            letter-spacing: 0.2em;
            font-size: 0.875rem;
        }
        .back-btn {
            display: inline-flex;
            align-items: center;
            height: 2.125rem;
            padding: 0 0.875rem;
            border-radius: 0.625rem;
            border: 1px solid #27272A;
            background: #111114;
            color: #D4D4D8;
            font-size: 0.75rem;
            font-weight: 600;
            text-decoration: none;
            transition: border-color 150ms, color 150ms;
        }
        .back-btn:hover { border-color: #FAFAFA; color: #FAFAFA; }
        h1 {
            font-size: 1.75rem;
            font-weight: 700;
            letter-spacing: -0.02em;
            margin: 0 0 0.375rem;
        }
        .meta {
            color: #71717A;
            font-size: 0.8125rem;
            margin: 0 0 2rem;
        }
        section {
            background: #111114;
            border: 1px solid #27272A;
            border-radius: 1rem;
            padding: 1.25rem 1.375rem;
            margin-bottom: 1rem;
        }
        h2 {
            font-size: 0.9375rem;
            font-weight: 600;
            color: #FAFAFA;
            margin: 0 0 0.5rem;
        }
        p, li {
            font-size: 0.875rem;
            color: #A1A1AA;
            margin: 0 0 0.625rem;
        }
        p:last-child, ul:last-child { margin-bottom: 0; }
        ul {
            padding-left: 1.15rem;
            margin: 0.25rem 0 0.625rem;
        }
        strong { color: #E4E4E7; font-weight: 600; }
        a.inline-link { color: #FAFAFA; text-decoration: underline; text-underline-offset: 3px; }
        footer {
            margin-top: 2rem;
            padding-top: 1.25rem;
            border-top: 1px solid #27272A;
            color: #71717A;
            font-size: 0.75rem;
            display: flex;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 0.5rem;
        }
    </style>
</head>
<body>
    <main class="wrap">
        <header class="topbar">
            <a href="/" class="brand">
                <svg width="24" height="24" viewBox="0 0 120 120" fill="none" aria-hidden="true">
                    <path d="M60 12L106 102H87.5L60 48.5L32.5 102H14L60 12Z" fill="#FAFAFA"/>
                    <path d="M60 63L76 88L60 79.5L44 88L60 63Z" fill="#FAFAFA"/>
                </svg>
                <span>ASCEND</span>
            </a>
            <a href="/" class="back-btn">Back to App</a>
        </header>

        <h1>Privacy Policy</h1>
        <p class="meta">Effective Date: December 15, 2026 &middot; ascend.bhareswara.site</p>

        <section>
            <h2>1. Overview</h2>
            <p>
                <strong>Ascend</strong> (available at <strong>https://ascend.bhareswara.site</strong>) is a personal fitness, workout, nutrition, and GPS run tracking web application. We respect your privacy and collect only the minimum information required to provide your private training and nutrition log.
            </p>
        </section>

        <section>
            <h2>2. Information We Collect</h2>
            <ul>
                <li><strong>Google Account Information (via Google OAuth 2.0):</strong> When you sign in with Google, we receive your basic profile information — specifically your <strong>name</strong>, <strong>email address</strong>, and <strong>profile picture URL</strong> — strictly to create and authenticate your Ascend account.</li>
                <li><strong>Fitness &amp; Nutrition Data:</strong> Body profile settings (height, weight, target goals), workout routines, exercise sets, custom machine notes, hydration logs, daily weight entries, meal logs, workout proof photos you choose to upload, and GPS run tracks you explicitly record.</li>
                <li><strong>Optional Bring-Your-Own-Key (BYOK) Gemini API Key:</strong> If you choose to enable AI meal scanning or the Ask Ascend coach, you may supply your own Google AI Studio API key. Your key is encrypted at rest on our server and used solely to send requests you initiate directly to Google's Gemini API.</li>
            </ul>
        </section>

        <section>
            <h2>3. Device Permissions (Camera &amp; Location)</h2>
            <ul>
                <li><strong>Camera / Photo Library:</strong> Accessed only when you manually tap to capture or select a meal photo or workout proof photo. Ascend never records background video or audio.</li>
                <li><strong>GPS Location:</strong> Accessed only while you actively start a run inside the GPS Run Tracker to calculate distance, pace, and route polyline. Location is never tracked in the background when you are not recording a run.</li>
            </ul>
        </section>

        <section>
            <h2>4. How We Use &amp; Protect Your Data</h2>
            <ul>
                <li>Your data is used exclusively to render your personal dashboards, muscle volume analytics, training history, and nutrition progress inside Ascend.</li>
                <li><strong>We never sell, rent, or share your personal or Google user data with third-party advertisers, data brokers, or marketing networks.</strong></li>
                <li>All traffic is encrypted over HTTPS, session cookies are HTTP-only and secure, and optional user API keys are encrypted at rest using Laravel's authenticated encryption.</li>
            </ul>
        </section>

        <section>
            <h2>5. Data Retention &amp; Deletion</h2>
            <p>
                You can edit or delete individual workouts, weight entries, meals, routines, proof photos, or disconnect your Gemini API key at any time directly inside the app. To request complete deletion of your account and all associated records, contact us at <a class="inline-link" href="mailto:troybhareswara@gmail.com">troybhareswara@gmail.com</a> and we will permanently remove your data within 7 days.
            </p>
        </section>

        <section>
            <h2>6. Contact</h2>
            <p>
                If you have questions about this Privacy Policy or how Ascend handles your data, please email <a class="inline-link" href="mailto:troybhareswara@gmail.com">troybhareswara@gmail.com</a>.
            </p>
        </section>

        <footer>
            <span>&copy; 2026 Ascend</span>
            <span>https://ascend.bhareswara.site</span>
        </footer>
    </main>
</body>
</html>
