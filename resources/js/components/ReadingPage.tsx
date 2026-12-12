import '../../css/home.css';
import '../../css/reading.css';

import type { ReactNode } from 'react';

import ConsentBanner, { LegalLinks } from '../analytics/ConsentBanner';
import { instagram, newTab, threads, whatsapp } from '../lib/site';

export interface Crumb {
    label: string;
    href?: string;
}

interface ReadingPageProps {
    /** Where the page sits under Beranda; the last crumb is the page itself and takes no link. */
    crumbs: Crumb[];
    /** Names the WhatsApp button in analytics, such as "panduan". */
    place: string;
    children: ReactNode;
}

/** The menu bar, breadcrumb, reading column and footer shared by the about page and the guides. */
export default function ReadingPage({ crumbs, place, children }: ReadingPageProps) {
    return (
        <>
            <header className="nav nav--split">
                <div className="wrap nav__bar">
                    <a className="skip-link" href="#top">
                        Lewati ke isi
                    </a>
                    <a className="nav__logo" href="/">
                        <img src="/ens/logo-ring.webp" alt="" width={31} height={40} />
                        En's Collections
                    </a>
                    <div className="nav__actions">
                        <a
                            {...newTab}
                            className="btn btn--primary"
                            href={whatsapp()}
                            data-track="whatsapp_click"
                            data-track-label={`Chat WhatsApp (menu atas ${place})`}
                        >
                            WhatsApp
                        </a>
                    </div>
                </div>
            </header>

            <main id="top" className="ens-reading">
                <div className="wrap ens-reading__wrap">
                    <nav className="ens-reading__crumbs" aria-label="Breadcrumb">
                        <a href="/">Beranda</a>
                        {crumbs.map((crumb) => (
                            <span key={crumb.label} className="ens-reading__crumb">
                                <span aria-hidden="true">/</span>
                                {crumb.href ? (
                                    <a href={crumb.href}>{crumb.label}</a>
                                ) : (
                                    <span aria-current="page">{crumb.label}</span>
                                )}
                            </span>
                        ))}
                    </nav>
                    {children}
                </div>
            </main>

            <footer className="ens-footer ens-reading__footer">
                <div className="wrap">
                    <div className="ens-footer__legal">
                        <span>© 2026 En's Collections</span>
                        <LegalLinks />
                        <span className="ens-footer__social">
                            <a {...newTab} href={instagram}>
                                Instagram
                            </a>
                            <a {...newTab} href={threads}>
                                Threads
                            </a>
                            <a {...newTab} href={whatsapp()}>
                                WhatsApp
                            </a>
                        </span>
                    </div>
                </div>
            </footer>

            <ConsentBanner />
        </>
    );
}
