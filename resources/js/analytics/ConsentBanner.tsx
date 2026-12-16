import '../../css/consent.css';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { hasPrivacySignal, onConsentSettingsOpen, openConsentSettings, saveConsent, storedConsent } from './consent';
import type { ConsentState } from './consent';
import { loadTracker } from './useAnalytics';

type View = { reopened: boolean; current: ConsentState; signal: boolean };

const choiceLabels: Record<ConsentState, string> = {
    granted: 'Anda sudah menerima cookie analitik.',
    denied: 'Anda sudah menolak cookie analitik.',
    pending: 'Anda belum memilih.',
};

export default function ConsentBanner() {
    const [view, setView] = useState<View | null>(null);
    const panel = useRef<HTMLDivElement>(null);
    const opener = useRef<Element | null>(null);

    useEffect(() => {
        if (!hasPrivacySignal() && storedConsent() === 'pending') {
            setView({ reopened: false, current: 'pending', signal: false });
        }

        return onConsentSettingsOpen(() => {
            opener.current = document.activeElement;
            setView({ reopened: true, current: storedConsent(), signal: hasPrivacySignal() });
        });
    }, []);

    useEffect(() => {
        if (view?.reopened) panel.current?.focus();
    }, [view]);

    if (!view) return null;

    const close = () => {
        setView(null);
        const target = opener.current instanceof HTMLElement ? opener.current : document.querySelector('main');
        if (target instanceof HTMLElement) {
            if (target.tagName === 'MAIN' && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
            target.focus({ preventScroll: true });
        }
        opener.current = null;
    };

    const choose = (state: 'granted' | 'denied') => {
        saveConsent(state);
        close();
        void loadTracker().then(
            (tracker) => tracker.notifyConsent(),
            () => undefined,
        );
    };

    return createPortal(
        <div
            ref={panel}
            className="ens-consent"
            role="region"
            aria-labelledby="ens-consent-title"
            tabIndex={-1}
            data-track-ignore=""
            onKeyDown={(event) => {
                if (event.key === 'Escape' && view.reopened) close();
            }}
        >
            <div className="ens-consent__head">
                <p className="ens-consent__title" id="ens-consent-title">
                    Cookie analitik
                </p>
                {view.reopened && (
                    <button type="button" className="ens-consent__close" onClick={close} aria-label="Tutup">
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path d="M4 4l8 8M12 4l-8 8" />
                        </svg>
                    </button>
                )}
            </div>

            {view.signal ? (
                <p className="ens-consent__text">
                    Browser Anda mengirim sinyal Global Privacy Control atau Do Not Track, jadi kami tidak memasang
                    cookie analitik. Kunjungan hanya dihitung secara anonim. <a href="/privasi">Kebijakan privasi</a>
                </p>
            ) : (
                <>
                    <p className="ens-consent__text">
                        Kami memakai cookie analitik milik sendiri untuk memahami koleksi yang paling diminati. Tanpa
                        persetujuan, kunjungan dihitung anonim. <a href="/privasi">Kebijakan privasi</a>
                    </p>
                    {view.reopened && <p className="ens-consent__current">{choiceLabels[view.current]}</p>}
                    <div className="ens-consent__actions">
                        <button type="button" className="ens-consent__btn" onClick={() => choose('denied')}>
                            Tolak
                        </button>
                        <button
                            type="button"
                            className="ens-consent__btn ens-consent__btn--accept"
                            onClick={() => choose('granted')}
                        >
                            Terima
                        </button>
                    </div>
                </>
            )}
        </div>,
        document.body,
    );
}

/** Footer links for the public pages. Plain anchors: the design system wires each public page on a full load. */
export function LegalLinks() {
    return (
        <span className="ens-footer__legal-links">
            <a href="/tentang-kami">Tentang kami</a>
            <a href="/panduan">Panduan</a>
            <a href="/berita">Berita</a>
            <a href="/privasi">Kebijakan privasi</a>
            <button type="button" className="ens-link-button" onClick={openConsentSettings}>
                Pengaturan cookie
            </button>
        </span>
    );
}
