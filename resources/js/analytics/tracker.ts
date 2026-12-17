import { consentState } from './consent';
import { takeEarlyClicks } from './useAnalytics';

type Hit = Record<string, string | number>;

const ENDPOINT = '/api/collect';
const HEARTBEAT_TICKS = 15;
const INPUT_WINDOW_MS = 30_000;
const MAX_ENGAGED_MS = 6 * 3600_000;
// Editors previewing an unpublished post are not visitors.
const PRIVATE_PATHS = /^\/(analytics|login|berita\/pratinjau)(\/|$)/;
// Matches the server's default ANALYTICS_SESSION_TIMEOUT: past it, only a pageview can open a session.
const SESSION_TIMEOUT_MS = 30 * 60_000;

let started = false;
let pv = '';
let pvUrl = '';
let pvReferrer = '';
let lastSent = 0;
let engaged = 0;
let sentEngaged = 0;
let depth = 0;
let sentDepth = 0;
let lastTick = 0;
let lastInput = 0;
let ticks = 0;
let scrollQueued = false;
let seen = new Set<string>();
let sections: IntersectionObserver | undefined;
// Hits that may start a session or mint the visitor cookie are awaited, so the hits after them never race ahead.
let gate: Promise<unknown> = Promise.resolve();
// Hits still waiting behind the gate; unloading the page beacons them at once instead of losing them.
const queued = new Set<string[]>();

/** Starts first-party tracking for this tab; safe to call more than once and on the server. */
export function startAnalytics(): void {
    try {
        if (started || typeof window === 'undefined') return;
        if (ignored()) {
            takeEarlyClicks();
            return;
        }
        started = true;

        const input = () => (lastInput = Date.now());
        for (const type of ['pointerdown', 'keydown', 'touchstart', 'wheel', 'mousemove']) {
            addEventListener(type, input, { passive: true, capture: true });
        }
        addEventListener('scroll', onScroll, { passive: true });
        addEventListener('pagehide', () => leave(true));
        addEventListener('pageshow', (event) => event.persisted && resume());
        document.addEventListener('visibilitychange', () =>
            document.visibilityState === 'hidden' ? leave(false) : resume(),
        );
        document.addEventListener('click', onClick, true);
        const early = takeEarlyClicks();
        document.addEventListener('inertia:navigate', () => setTimeout(safe(onNavigate)));
        setInterval(safe(heartbeat), 1000);

        pageview(document.referrer);
        early.forEach(trackClick);
    } catch {
        // Analytics must never break the page.
    }
}

/**
 * Reports a consent change; it is awaited so later hits carry the visitor cookie a grant sets.
 * It carries the current page so the server can open a session for the new identity when it has none.
 */
export function notifyConsent(): void {
    try {
        if (typeof window === 'undefined' || ignored()) return;
        if (!started) {
            send({ t: 'consent' }, true);
            startAnalytics();
            return;
        }
        send({ t: 'consent', ...pageFields(pvReferrer) }, true);
    } catch {
        // Analytics must never break the page.
    }
}

function ignored(): boolean {
    try {
        return localStorage.getItem('ens_analytics_ignore') === '1';
    } catch {
        return false;
    }
}

function safe(fn: () => void): () => void {
    return () => {
        try {
            fn();
        } catch {
            // Analytics must never break the page.
        }
    };
}

function pageview(referrer: string): void {
    flush(false);
    pv = randomId();
    pvUrl = location.href.split('#')[0];
    pvReferrer = referrer;
    engaged = sentEngaged = depth = sentDepth = 0;
    lastTick = Date.now();
    seen = new Set();
    send({ t: 'pageview', ...pageFields(referrer) }, true);
    measureScroll();
    gate = gate.then(observeSections, observeSections);
}

function pageFields(referrer: string): Hit {
    return {
        u: location.href.slice(0, 2048),
        r: referrer.slice(0, 1024),
        ti: document.title.slice(0, 200),
        sw: screen.width,
        lg: navigator.language,
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone ?? '',
    };
}

/** Back on the tab (or restored from bfcache): hidden time is not engagement, and a stale session is reopened. */
function resume(): void {
    lastTick = Date.now();
    reviveSession();
}

/** The server drops clicks and engagement without an active session, so a long gap starts a new one first. */
function reviveSession(): void {
    if (pv && Date.now() - lastSent >= SESSION_TIMEOUT_MS) pageview(pvUrl);
}

function onNavigate(): void {
    if (location.href.split('#')[0] !== pvUrl) pageview(pvUrl);
}

function tick(): void {
    const now = Date.now();
    const active = document.visibilityState === 'visible' && (document.hasFocus() || now - lastInput < INPUT_WINDOW_MS);
    // Capped so a suspended laptop or throttled timer is not counted as reading time.
    if (active) engaged = Math.min(engaged + Math.min(now - lastTick, 5000), MAX_ENGAGED_MS);
    lastTick = now;
}

function heartbeat(): void {
    tick();
    if (++ticks % HEARTBEAT_TICKS === 0 && document.visibilityState === 'visible') flush(false);
}

/**
 * A hidden page (WhatsApp opened, tab switched) is still alive, so its queued hits keep waiting for the
 * pageview ahead of them; sent now they could reach the server before it and be dropped for having no
 * session. Only a real unload sends them at once, as they would otherwise be lost.
 */
function leave(unloading: boolean): void {
    tick();
    if (unloading) {
        for (const hit of queued) beacon(hit[0]);
        queued.clear();
    }
    flush(true);
}

function flush(immediately: boolean): void {
    if (!pv || (engaged - sentEngaged < 1000 && depth === sentDepth)) return;
    sentEngaged = engaged;
    sentDepth = depth;
    send({ t: 'engagement', e: Math.round(engaged), d: depth }, false, immediately);
}

function onScroll(): void {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(
        safe(() => {
            scrollQueued = false;
            measureScroll();
        }),
    );
}

function measureScroll(): void {
    const scrollable = document.documentElement.scrollHeight - innerHeight;
    const percent = scrollable <= 0 ? 100 : Math.round((scrollY / scrollable) * 100);
    depth = Math.max(depth, Math.min(100, Math.max(0, percent)));
}

function observeSections(): void {
    sections?.disconnect();
    if (!('IntersectionObserver' in window)) return;
    const owner = pv;
    sections = new IntersectionObserver(
        (entries) => {
            for (const entry of entries) {
                const id = (entry.target as HTMLElement).id;
                const view = entry.rootBounds?.height ?? innerHeight;
                // A section taller than two screens never reaches a 0.5 ratio, so covering half the screen counts too.
                const visible = entry.intersectionRatio >= 0.5 || entry.intersectionRect.height >= view / 2;
                if (!visible || owner !== pv || seen.has(id)) continue;
                seen.add(id);
                send({ t: 'section', n: 'section_view', s: id });
            }
        },
        { threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    document.querySelectorAll('main > section[id]').forEach((section) => sections?.observe(section));
}

function onClick(event: MouseEvent): void {
    const el = (event.target as Element | null)?.closest?.('a,button,[data-track]');
    if (el) trackClick(el);
}

function trackClick(el: Element): void {
    try {
        if (el.closest('[data-track-ignore]')) return;
        const anchor = el.closest('a');
        const url = anchor?.href ? new URL(anchor.href, location.href) : undefined;
        const name = clickName(el, url);
        if (!name) return;
        reviveSession();
        send({
            t: 'click',
            n: name,
            l: clickLabel(el),
            h: url ? (/^https?:$/.test(url.protocol) ? url.origin + url.pathname : url.href.split('?')[0]) : '',
            s: el.closest('section[id]')?.id ?? '',
        });
    } catch {
        // Analytics must never break the page.
    }
}

function clickName(el: Element, url: URL | undefined): string {
    const explicit = el.getAttribute('data-track')?.trim().toLowerCase();
    if (explicit) return /^[a-z0-9_]{1,64}$/.test(explicit) ? explicit : '';
    if (url) {
        const target = url.host + url.pathname;
        if (/(^|\.)wa\.me$|api\.whatsapp\.com/.test(url.host)) return 'whatsapp_click';
        if (/openstreetmap|google\.[a-z.]+\/maps|maps\.app\.goo\.gl/.test(target)) return 'map_click';
        if (/(^|\.)instagram\.com$/.test(url.host)) return 'instagram_click';
        if (/(^|\.)threads\.(com|net)$/.test(url.host)) return 'threads_click';
        if (url.protocol === 'tel:') return 'phone_click';
        if (/^https?:$/.test(url.protocol) && url.origin !== location.origin) return 'outbound_click';
        if (url.hash && url.href.split('#')[0] === location.href.split('#')[0]) return 'nav_click';
    }

    return el.classList.contains('btn') ? 'cta_click' : '';
}

function clickLabel(el: Element): string {
    const text =
        el.getAttribute('data-track-label') ||
        el.getAttribute('aria-label') ||
        el.textContent?.trim() ||
        el.querySelector('img[alt]')?.getAttribute('alt') ||
        '';

    return text.replace(/\s+/g, ' ').trim().slice(0, 120);
}

export function trackEvent(name: string, label: string, section = ''): void {
    try {
        if (!started || typeof window === 'undefined') return;
        reviveSession();
        send({
            t: 'click',
            n: name,
            l: label.replace(/\s+/g, ' ').trim().slice(0, 120),
            h: '',
            s: section,
        });
    } catch {
        // Analytics must never break the page.
    }
}

function send(fields: Hit, awaited = false, immediately = false): void {
    if (PRIVATE_PATHS.test(location.pathname) || new URLSearchParams(location.search).has('tema')) return;
    const body = JSON.stringify({ c: consentState(), p: location.pathname.slice(0, 512), pv, ...fields });
    lastSent = Date.now();
    if (immediately) return beacon(body);
    const hit = [body];
    queued.add(hit);
    const run = () => {
        if (!queued.delete(hit)) return;
        return awaited ? post(body) : beacon(body);
    };
    gate = gate.then(run, run);
}

function post(body: string): Promise<unknown> {
    if (typeof fetch !== 'function') return Promise.resolve(beacon(body));

    return Promise.race([
        fetch(ENDPOINT, { method: 'POST', body, keepalive: true, credentials: 'same-origin' }).catch(() => undefined),
        new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
}

function beacon(body: string): void {
    try {
        if (navigator.sendBeacon?.(ENDPOINT, body)) return;
    } catch {
        // Fall through to fetch.
    }
    try {
        void fetch(ENDPOINT, { method: 'POST', body, keepalive: true, credentials: 'same-origin' }).catch(
            () => undefined,
        );
    } catch {
        // Analytics must never break the page.
    }
}

function randomId(): string {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const bytes = new Uint8Array(16);
    try {
        crypto.getRandomValues(bytes);
    } catch {
        bytes.forEach((_, i) => (bytes[i] = Math.floor(Math.random() * 256)));
    }

    return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
}
