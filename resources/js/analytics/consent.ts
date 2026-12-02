export type ConsentState = 'granted' | 'denied' | 'pending';

const STORAGE_KEY = 'ens_consent';
const OPEN_EVENT = 'ens:consent-open';

/** Global Privacy Control or Do Not Track: treated as a standing refusal, so the banner never asks. */
export function hasPrivacySignal(): boolean {
    try {
        const nav = navigator as Navigator & { globalPrivacyControl?: boolean };

        return nav.globalPrivacyControl === true || nav.doNotTrack === '1';
    } catch {
        return false;
    }
}

/** The visitor's own stored choice, ignoring browser privacy signals. */
export function storedConsent(): ConsentState {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as { v?: number; state?: string } | null;

        if (saved?.v === 1 && (saved.state === 'granted' || saved.state === 'denied')) return saved.state;
    } catch {
        // Unreadable or blocked storage counts as no choice yet.
    }

    return 'pending';
}

export function consentState(): ConsentState {
    if (typeof window === 'undefined') return 'pending';

    return hasPrivacySignal() ? 'denied' : storedConsent();
}

export function saveConsent(state: 'granted' | 'denied'): void {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, state, at: new Date().toISOString() }));
    } catch {
        // Without storage the choice lasts for this page only.
    }
}

export function openConsentSettings(): void {
    window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onConsentSettingsOpen(listener: () => void): () => void {
    window.addEventListener(OPEN_EVENT, listener);

    return () => window.removeEventListener(OPEN_EVENT, listener);
}
