import '../css/analytics.css';
import { createInertiaApp, router } from '@inertiajs/react';

// The sign-in page and the dashboard (resources/views/analytics.html) start here instead of app.tsx, so the
// public site's stylesheet never lands on them: its later `.hidden` would beat the dashboard's `lg:flex`.
void createInertiaApp({
    serverHead: true,
    progress: {
        color: '#ff6600',
    },
});

if (import.meta.env.DEV && typeof document !== 'undefined') {
    document.addEventListener('laravel:restarted', (event) => {
        event.preventDefault();
        router.reload();
    });
}
