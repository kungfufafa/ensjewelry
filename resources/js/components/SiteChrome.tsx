import '../../css/home.css';
import '../../css/reveal.css';

import { Fragment, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import ConsentBanner from '../analytics/ConsentBanner';
import { openConsentSettings } from '../analytics/consent';
import { useReveal } from '../lib/reveal';
import { instagram, newTab, threads, whatsapp } from '../lib/site';
import { storePath } from '../lib/stores';
import type { Store } from '../lib/stores';

/** The menu of the home page and every page built on it; section links lead back to the home page from elsewhere. */
const navLinks = [
    { href: '#koleksi', label: 'Koleksi' },
    { href: '#cincin-nikah', label: 'Cincin nikah' },
    { href: '#ens-gold', label: "En's Gold" },
    { href: '#showroom', label: 'Store' },
    { href: '/berita', label: 'Berita' },
];

function linkTo(href: string, home: boolean) {
    return home || !href.startsWith('#') ? href : `/${href}`;
}

const bars = (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
);

const cross = (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
);

export function Arrow() {
    return (
        <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
            <path className="m-arrow__stem" d="M1 6h8" />
            <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
        </svg>
    );
}

export function WhatsAppButton({ placement, message }: { placement: string; message?: string }) {
    return (
        <a
            {...newTab}
            className="btn btn--primary"
            href={whatsapp(message)}
            data-track="whatsapp_click"
            data-track-label={`Chat WhatsApp (${placement})`}
        >
            Chat lewat WhatsApp
            <Arrow />
        </a>
    );
}

/**
 * The fixed menu bar. On the home page the design system's script (public/ens/assets/system.js) opens the phone
 * menu; other pages don't load that script, so the menu opens here with the same classes and looks the same.
 */
export function SiteHeader({ home = false, current, place }: { home?: boolean; current?: string; place?: string }) {
    const [open, setOpen] = useState(false);
    const header = useRef<HTMLElement>(null);
    const toggle = useRef<HTMLButtonElement>(null);
    const own = !home;

    useEffect(() => {
        if (!own) return;
        document.body.classList.toggle('nav-locked', open);
        if (!open) return;

        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            setOpen(false);
            toggle.current?.focus();
        };
        // A tap on a link in the open sheet closes it, so the page it leads to is never left under the sheet.
        const onClick = (event: MouseEvent) => {
            if (event.target instanceof Element && event.target.closest('a[href]')) setOpen(false);
        };
        const wide = window.matchMedia('(min-width: 1024px)');
        const onWide = (event: MediaQueryListEvent) => {
            if (event.matches) setOpen(false);
        };
        const bar = header.current;
        document.addEventListener('keydown', onKey);
        bar?.addEventListener('click', onClick);
        wide.addEventListener('change', onWide);

        return () => {
            document.body.classList.remove('nav-locked');
            document.removeEventListener('keydown', onKey);
            bar?.removeEventListener('click', onClick);
            wide.removeEventListener('change', onWide);
        };
    }, [own, open]);

    return (
        <header ref={header} className={`nav nav--split${open ? ' is-open' : ''}`}>
            <div className="wrap nav__bar">
                <a className="skip-link" href="#top">
                    Lewati ke isi
                </a>
                <a className="nav__logo" href={home ? '#top' : '/'}>
                    <img src="/ens/logo-ring.webp" alt="" width={31} height={40} />
                    En's Collections
                </a>
                <nav className="nav__links" aria-label="Utama">
                    {navLinks.map((link) => (
                        <div className="nav__item" key={link.href}>
                            <a
                                className="nav__link"
                                href={linkTo(link.href, home)}
                                aria-current={link.href === current ? 'page' : undefined}
                            >
                                {link.label}
                            </a>
                        </div>
                    ))}
                </nav>
                <div className="nav__actions">
                    <WhatsAppButton placement={place ? `menu atas ${place}` : 'menu atas'} />
                </div>
                <button
                    ref={toggle}
                    className="nav__toggle"
                    type="button"
                    aria-expanded={open}
                    aria-label="Menu"
                    onClick={own ? () => setOpen(!open) : undefined}
                >
                    {open ? cross : bars}
                </button>
            </div>
        </header>
    );
}

function Hours({ stores }: { stores: Store[] }) {
    return (
        <dl className="hours">
            {stores.map((store) => (
                <Fragment key={store.slug}>
                    <dt>
                        <a href={storePath(store)}>{store.name}</a>
                    </dt>
                    <dd>
                        {store.hours.map(({ days, time }) => (
                            <span key={days}>{time ? `${days} ${time}` : `${days} tutup`}</span>
                        ))}
                    </dd>
                </Fragment>
            ))}
        </dl>
    );
}

/** The dark footer: a WhatsApp call, the menu, the head store, opening hours, the wordmark and the legal links. */
export function SiteFooter({ stores, home = false, place }: { stores: Store[]; home?: boolean; place?: string }) {
    const headquarters = stores[0];

    return (
        <footer className="ens-footer" id="contact" aria-labelledby="close-h">
            <div className="wrap">
                <div className="ens-footer__cta" data-rv="up">
                    <div>
                        <h2 id="close-h">Konsultasi cincin dan perhiasan</h2>
                        <p>Sebutkan store terdekat dan ukuran jari saat menulis pesan.</p>
                    </div>
                    <WhatsAppButton placement={place ? `penutup ${place}` : 'penutup'} />
                </div>

                <div className="ens-footer__cols">
                    <div>
                        <p className="t-label">Menu</p>
                        <ul>
                            {navLinks.map((link) => (
                                <li key={link.href}>
                                    <a href={linkTo(link.href, home)}>{link.label}</a>
                                </li>
                            ))}
                            <li>
                                <a href="/tentang-kami">Tentang kami</a>
                            </li>
                            <li>
                                <a href="/panduan">Panduan</a>
                            </li>
                        </ul>
                    </div>
                    {headquarters && (
                        <div>
                            <p className="t-label">Store pusat</p>
                            <address className="footer__address">
                                {`${headquarters.street},`}
                                <br />
                                {headquarters.area}
                            </address>
                            <p className="ens-footer__muted">Dua store lain ada di CSB Mall dan Paris Van Java.</p>
                        </div>
                    )}
                    <div>
                        <p className="t-label">Jam buka store</p>
                        <Hours stores={stores} />
                    </div>
                    <div>
                        <p className="t-label">Ikuti kami</p>
                        <ul>
                            <li>
                                <a {...newTab} href={instagram}>
                                    Instagram
                                </a>
                            </li>
                            <li>
                                <a {...newTab} href={threads}>
                                    Threads
                                </a>
                            </li>
                            <li>
                                <a {...newTab} href={whatsapp()}>
                                    WhatsApp
                                </a>
                            </li>
                        </ul>
                    </div>
                </div>

                <p className="ens-footer__word" aria-hidden="true">
                    En's Collections
                </p>

                <div className="ens-footer__legal">
                    <span>© 2026 En's Collections</span>
                    <span className="ens-footer__legal-links">
                        <a href="/privasi">Kebijakan privasi</a>
                        <button type="button" className="ens-link-button" onClick={openConsentSettings}>
                            Pengaturan cookie
                        </button>
                    </span>
                    <span className="ens-footer__social">
                        <a {...newTab} href={instagram}>
                            Instagram
                        </a>
                        <a {...newTab} href={threads}>
                            Threads
                        </a>
                    </span>
                </div>
            </div>
        </footer>
    );
}

/**
 * The WhatsApp bar along the bottom of a phone screen. It must sit directly in <body> for the design system's CSS,
 * so it mounts after hydration. On the home page system.js decides when it shows; elsewhere it steps aside here
 * while another WhatsApp button is on screen, as system.js does.
 */
export function PhoneBar({ home = false, place, season }: { home?: boolean; place?: string; season?: string }) {
    const [mounted, setMounted] = useState(false);
    const [shown, setShown] = useState(false);
    const bar = useRef<HTMLElement>(null);

    useEffect(() => setMounted(true), []);

    useEffect(() => {
        const element = bar.current;
        if (home || !mounted || !element) return;
        const twins = [...document.querySelectorAll<HTMLElement>('[data-track="whatsapp_click"]')].filter(
            (twin) => !element.contains(twin),
        );
        if (!('IntersectionObserver' in window) || twins.length === 0) {
            setShown(true);
            return;
        }
        const visible = new Set<Element>();
        // A button under the bar's own strip is hidden by it, so it counts once it is above the strip.
        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) visible.add(entry.target);
                    else visible.delete(entry.target);
                }
                setShown(visible.size === 0);
            },
            { rootMargin: '0px 0px -64px 0px' },
        );
        twins.forEach((twin) => observer.observe(twin));

        return () => observer.disconnect();
    }, [home, mounted]);

    if (!mounted) return null;

    const managed = home ? {} : { 'data-bar': shown ? 'shown' : 'hidden', inert: !shown };

    return createPortal(
        <nav ref={bar} className="actionbar" aria-label="Aksi cepat" data-season={season} {...managed}>
            <a
                {...newTab}
                className="btn btn--primary"
                href={whatsapp()}
                data-track="whatsapp_click"
                data-track-label={`Chat WhatsApp (bar aksi ponsel${place ? ` ${place}` : ''})`}
            >
                Chat lewat WhatsApp
            </a>
        </nav>,
        document.body,
    );
}

/**
 * A page beside the home page (about, guides, news): the same menu bar, footer, phone bar and scroll entrances.
 * `place` names the page in the WhatsApp buttons' analytics labels; `current` marks its menu link.
 */
export function SitePage({
    stores,
    place,
    current,
    className,
    children,
}: {
    stores: Store[];
    place: string;
    current?: string;
    className?: string;
    children: ReactNode;
}) {
    useReveal();

    return (
        <>
            <SiteHeader current={current} place={place} />
            <main id="top" className={className}>
                {children}
            </main>
            <SiteFooter stores={stores} place={place} />
            <PhoneBar place={place} />
            <ConsentBanner />
        </>
    );
}
