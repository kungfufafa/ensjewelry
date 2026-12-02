import { useEffect } from 'react';

const MAX_EARLY_CLICKS = 20;

// Clicks made before the tracker starts; undefined once the tracker owns click tracking.
let earlyClicks: Element[] | undefined;
let trackerOwnsClicks = false;

export function loadTracker() {
    return import('./tracker');
}

function beginTracking(): void {
    void loadTracker().then(
        (tracker) => tracker.startAnalytics(),
        () => undefined,
    );
}

/** A click before the idle start (often a WhatsApp or phone tap) starts the tracker now, so the click is kept. */
function onEarlyClick(event: Event): void {
    const el = (event.target as Element | null)?.closest?.('a,button,[data-track]');
    if (!el || !earlyClicks) return;
    if (earlyClicks.length < MAX_EARLY_CLICKS) earlyClicks.push(el);
    beginTracking();
}

/** Called by the tracker as it installs its own click listener; returns the clicks it must replay. */
export function takeEarlyClicks(): Element[] {
    trackerOwnsClicks = true;
    if (typeof document !== 'undefined') document.removeEventListener('click', onEarlyClick, true);
    const clicks = earlyClicks ?? [];
    earlyClicks = undefined;

    return clicks;
}

/** Starts the tracker once the page has loaded and the browser is idle, keeping it off the critical path. */
export function useAnalytics(): void {
    useEffect(() => {
        if (!trackerOwnsClicks && !earlyClicks) {
            earlyClicks = [];
            document.addEventListener('click', onEarlyClick, true);
            // Fetched now but started at idle: a tap on a same-tab WhatsApp link must not wait for the network.
            void loadTracker().catch(() => undefined);
        }

        let cancelled = false;
        const start = () => {
            if (!cancelled) beginTracking();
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
