import { useEffect } from 'react';
import type { CSSProperties } from 'react';

/**
 * Scroll entrances for the home page. Elements marked `data-rv` start hidden only while <html> has
 * `rv-on` (set before first paint by resources/views/app.html, never under reduced motion), and get
 * `is-in` once they come into view. Marking <html> `rv-ready` tells that script the observer is
 * running; without it the script drops `rv-on` after 3 s, so content never stays hidden.
 */
export function useReveal(): void {
    useEffect(() => {
        const html = document.documentElement;
        if (!html.classList.contains('rv-on')) return;

        const items = document.querySelectorAll<HTMLElement>('[data-rv]');
        if (!('IntersectionObserver' in window)) {
            items.forEach((item) => item.classList.add('is-in'));
            html.classList.add('rv-ready');

            return;
        }

        // A photo waits behind clip-path, and the observer counts clip-path, so it would never see one
        // come into view: such an item is watched through its parent instead.
        const waiting = new Map<Element, HTMLElement[]>();
        items.forEach((item) => {
            const target = (item.dataset.rv === 'media' && item.parentElement) || item;
            waiting.set(target, [...(waiting.get(target) ?? []), item]);
        });

        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (!entry.isIntersecting) continue;
                    waiting.get(entry.target)?.forEach((item) => item.classList.add('is-in'));
                    observer.unobserve(entry.target);
                }
            },
            // The root reaches far above the screen, so a block already scrolled past (a fast scroll, a
            // jump from the menu) counts as seen and shows, and scrolling back up never finds a gap.
            { rootMargin: '100000px 0px -12% 0px', threshold: 0.12 },
        );

        waiting.forEach((_, target) => observer.observe(target));

        // Keyboard focus can land on a link the observer has not reached (the bottom band it leaves
        // out), so a focused block shows at once and its focus ring is never invisible.
        const reveal = (event: FocusEvent) => {
            const item = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-rv]') : null;
            if (!item || item.classList.contains('is-in')) return;
            const target = (item.dataset.rv === 'media' && item.parentElement) || item;
            (waiting.get(target) ?? [item]).forEach((each) => each.classList.add('is-in'));
            observer.unobserve(target);
        };
        document.addEventListener('focusin', reveal);
        html.classList.add('rv-ready');

        return () => {
            observer.disconnect();
            document.removeEventListener('focusin', reveal);
        };
    }, []);
}

/** The position of an item in a staggered group, read by the reveal CSS as a delay. */
export function stagger(index: number): CSSProperties {
    return { '--rv-i': index } as CSSProperties;
}
