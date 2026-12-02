import { useEffect } from 'react';

export function loadTracker() {
    return import('./tracker');
}

/** Starts the tracker once the page has loaded and the browser is idle, keeping it off the critical path. */
export function useAnalytics(): void {
    useEffect(() => {
        let cancelled = false;
        const start = () => {
            if (!cancelled)
                void loadTracker().then(
                    (tracker) => tracker.startAnalytics(),
                    () => undefined,
                );
        };
        const schedule = () => {
            if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 4000 });
            else setTimeout(start, 1500);
        };

        if (document.readyState === 'complete') schedule();
        else addEventListener('load', schedule, { once: true });

        return () => {
            cancelled = true;
            removeEventListener('load', schedule);
        };
    }, []);
}
