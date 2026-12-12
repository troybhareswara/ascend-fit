/**
 * Returns fresh Laravel CSRF headers from the XSRF-TOKEN cookie (always up-to-date
 * across Inertia SPA navigations and session regenerations after login).
 */
export function getCsrfHeaders(): Record<string, string> {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
    if (match && match[1]) {
        return {
            'X-XSRF-TOKEN': decodeURIComponent(match[1]),
            'X-Requested-With': 'XMLHttpRequest',
        };
    }

    const meta = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content || '';
    return {
        'X-CSRF-TOKEN': meta,
        'X-Requested-With': 'XMLHttpRequest',
    };
}

export async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
    const text = await res.text();
    try {
        return JSON.parse(text) as Record<string, unknown>;
    } catch {
        if (res.status === 419) {
            return { message: 'Session expired (419). Reload the page and try again.' };
        }
        if (res.status === 413) {
            return { message: 'Photo payload too large (413). Please try another photo.' };
        }
        return { message: `Server error (${res.status}). Check your connection or Gemini API key in Settings.` };
    }
}
