import '../../css/home.css';
import '../../css/reveal.css';

import { usePage } from '@inertiajs/react';
import { Fragment, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import ConsentBanner from '../analytics/ConsentBanner';
import { openConsentSettings } from '../analytics/consent';
import { useReveal } from '../lib/reveal';
import { instagram, newTab, threads, whatsapp } from '../lib/site';
import { storePath } from '../lib/stores';
import type { Store } from '../lib/stores';

interface MenuLink {
    href: string;
    label: string;
}

interface MenuColumn {
    /** What the links have in common, when it is more than the word they hang under. */
    label?: string;
    links: MenuLink[];
    /** Shown under the wide bar only: on a phone its link has a row of its own. */
    wideOnly?: boolean;
}

interface MenuItem extends MenuLink {
    /** The pages under the word: a band below the wide bar, a list that unfolds in the phone's sheet. */
    columns?: MenuColumn[];
    /** A row of the phone's sheet only: the wide bar has room for four words beside the logo. */
    sheetOnly?: boolean;
}

const about: MenuLink = { href: '/tentang-kami', label: 'Tentang kami' };

/**
 * The menu of every public page. Four words fit beside the logo, so the site's pages hang under three of them.
 * A `#` link is a section of the home page and leads back to it from elsewhere.
 */
function useMenu(): MenuItem[] {
    const { stores = [], guides = [] } = usePage().props.menu ?? {};
    const cities = [...new Set(stores.map((store) => store.city))];

    return [
        {
            href: '#koleksi',
            label: 'Koleksi',
            columns: [
                {
                    links: [
                        { href: '#koleksi', label: 'Jelajahi koleksi' },
                        { href: '#cincin-nikah', label: 'Cincin nikah' },
                        { href: '#ens-gold', label: "En's Gold" },
                    ],
                },
            ],
        },
        {
            href: '#showroom',
            label: 'Store',
            columns: [
                ...cities.map((city) => ({
                    label: city,
                    links: stores
                        .filter((store) => store.city === city)
                        .map((store) => ({ href: storePath(store), label: store.name })),
                })),
                { label: "En's Collections", links: [about], wideOnly: true },
            ],
        },
        {
            href: '/panduan',
            label: 'Panduan',
            columns: [
                { label: 'Coba sendiri', links: [{ href: '/ukuran-cincin', label: 'Cek ukuran cincin' }] },
                {
                    label: 'Panduan',
                    links: guides.map((guide) => ({ href: `/panduan/${guide.slug}`, label: guide.title })),
                },
            ],
        },
        { href: '/berita', label: 'Berita' },
        { ...about, sheetOnly: true },
    ];
}

/** The footer's menu: every section and page by name, with no second level. */
const footerLinks: MenuLink[] = [
    { href: '#koleksi', label: 'Koleksi' },
    { href: '#cincin-nikah', label: 'Cincin nikah' },
    { href: '#ens-gold', label: "En's Gold" },
    { href: '#showroom', label: 'Store' },
    { href: '/berita', label: 'Berita' },
    about,
    { href: '/panduan', label: 'Panduan' },
    { href: '/ukuran-cincin', label: 'Ukuran cincin' },
];

function linkTo(href: string, home: boolean) {
    return home || !href.startsWith('#') ? href : `/${href}`;
}

/** Whether the page at `path` is the word's own, one under it, or one of the pages its columns list. */
function holds(item: MenuItem, path: string) {
    if (item.href === path || path.startsWith(`${item.href}/`)) return true;

    return (item.columns ?? []).some((column) => !column.wideOnly && column.links.some((link) => link.href === path));
}

/** Whether `path` sits inside a desktop-only column under this item (such as `/tentang-kami` under Store). */
function wideHolds(item: MenuItem, path: string) {
    return (item.columns ?? []).some((column) => column.wideOnly && column.links.some((link) => link.href === path));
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

function Chevron({ className }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 16 16" aria-hidden="true">
            <path
                d="M4 6l4 4 4-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

export function Arrow() {
    return (
        <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
            <path className="m-arrow__stem" d="M1 6h8" />
            <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
        </svg>
    );
}

/** `chat` is a store's own WhatsApp link, on that store's page; elsewhere the button opens the main number. */
export function WhatsAppButton({ placement, message, chat }: { placement: string; message?: string; chat?: string }) {
    return (
        <a
            {...newTab}
            className="btn btn--primary"
            href={chat ?? whatsapp(message)}
            data-track="whatsapp_click"
            data-track-label={`Chat WhatsApp (${placement})`}
        >
            Chat WhatsApp
            <Arrow />
        </a>
    );
}

/**
 * The fixed menu bar, the same on every public page. A word with pages under it opens them in a band below the bar
 * on a wide screen, by hover, keyboard focus, or first tap on touch tablets, and unfolds them in the phone's sheet
 * with the button beside it; the word itself always leads to its own page.
 */
export function SiteHeader({ home = false, place, chat }: { home?: boolean; place?: string; chat?: string }) {
    const menu = useMenu();
    const path = usePage().url.split(/[?#]/)[0];
    const [open, setOpen] = useState(false);
    // The sheet opens with the list of the section the visitor is in already unfolded.
    const [unfolded, setUnfolded] = useState(() => menu.find((item) => item.columns && holds(item, path))?.label);
    // A band stays open under a pointer that hasn't moved, over the section its link just scrolled to.
    const [dismissed, setDismissed] = useState(false);
    const [touchOpen, setTouchOpen] = useState<string | null>(null);
    const header = useRef<HTMLElement>(null);
    const toggle = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        document.body.classList.toggle('nav-locked', open);
        const regions = [...document.querySelectorAll<HTMLElement>('main, footer')];
        regions.forEach((region) => {
            region.inert = open;
        });
        if (!open) {
            return () => {
                document.body.classList.remove('nav-locked');
                regions.forEach((region) => {
                    region.inert = false;
                });
            };
        }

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
            regions.forEach((region) => {
                region.inert = false;
            });
            document.removeEventListener('keydown', onKey);
            bar?.removeEventListener('click', onClick);
            wide.removeEventListener('change', onWide);
        };
    }, [open]);

    useEffect(() => {
        if (!touchOpen) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setTouchOpen(null);
        };
        const onPointerDown = (event: PointerEvent) => {
            if (event.target instanceof Node && !header.current?.contains(event.target)) {
                setTouchOpen(null);
            }
        };
        document.addEventListener('keydown', onKey);
        document.addEventListener('pointerdown', onPointerDown);
        return () => {
            document.removeEventListener('keydown', onKey);
            document.removeEventListener('pointerdown', onPointerDown);
        };
    }, [touchOpen]);

    /** Closes a band that hover or focus holds open, until the pointer next moves or focus enters. */
    function dismiss() {
        setDismissed(true);
        setTouchOpen(null);
        if (document.activeElement instanceof HTMLElement && header.current?.contains(document.activeElement)) {
            document.activeElement.blur();
        }
    }

    return (
        <header
            ref={header}
            className={`nav nav--split${open ? ' is-open' : ''}${dismissed ? ' is-dismissed' : ''}`}
            onKeyDown={(event) => {
                if (event.key === 'Escape') dismiss();
            }}
        >
            <div className="wrap nav__bar">
                <a className="skip-link" href="#top">
                    Lewati ke isi
                </a>
                <a className="nav__logo" href={home ? '#top' : '/'}>
                    <img src="/ens/logo-ring.webp" alt="" width={31} height={40} />
                    En's Collections
                </a>
                <nav className="nav__links" aria-label="Utama">
                    {menu.map((item) => {
                        const isUnfolded = unfolded === item.label;
                        const isTouchOpen = touchOpen === item.label;
                        const isWideActive = wideHolds(item, path);
                        const list = `menu-${item.href.replace(/\W/g, '')}`;

                        return (
                            <div
                                className={`nav__item${isUnfolded ? ' is-expanded' : ''}${isTouchOpen ? ' is-touch-open' : ''}${item.sheetOnly ? ' ens-nav__sheet-only' : ''}`}
                                key={item.label}
                                onPointerEnter={() => setDismissed(false)}
                                onPointerLeave={() => setDismissed(false)}
                                onFocus={() => setDismissed(false)}
                            >
                                <a
                                    className="nav__link"
                                    href={linkTo(item.href, home)}
                                    aria-current={holds(item, path) ? 'page' : undefined}
                                    data-active-wide={isWideActive ? 'true' : undefined}
                                    onClick={(event) => {
                                        if (
                                            item.columns &&
                                            typeof window !== 'undefined' &&
                                            window.matchMedia('(min-width: 1024px) and (hover: none)').matches &&
                                            !isTouchOpen
                                        ) {
                                            event.preventDefault();
                                            setDismissed(false);
                                            setTouchOpen(item.label);
                                            return;
                                        }
                                        dismiss();
                                    }}
                                >
                                    {item.label}
                                    {item.columns && <Chevron className="chev" />}
                                </a>
                                {item.columns && (
                                    <>
                                        <button
                                            type="button"
                                            className="nav__expand"
                                            aria-expanded={isUnfolded}
                                            aria-controls={list}
                                            aria-label={`Halaman di bawah ${item.label}`}
                                            onClick={() => setUnfolded(isUnfolded ? undefined : item.label)}
                                        >
                                            <Chevron />
                                        </button>
                                        <div className="ens-menu" id={list}>
                                            <div className="wrap ens-menu__columns">
                                                {item.columns.map((column) => (
                                                    <div
                                                        className={column.wideOnly ? 'ens-menu__wide-only' : undefined}
                                                        key={column.links[0]?.href}
                                                    >
                                                        {column.label && <p className="t-label">{column.label}</p>}
                                                        <ul>
                                                            {column.links.map((link) => (
                                                                <li key={link.href}>
                                                                    <a
                                                                        href={linkTo(link.href, home)}
                                                                        aria-current={
                                                                            link.href === path ? 'page' : undefined
                                                                        }
                                                                        onClick={dismiss}
                                                                    >
                                                                        {link.label}
                                                                    </a>
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        );
                    })}
                </nav>
                <div className="nav__actions">
                    <WhatsAppButton placement={place ? `menu atas ${place}` : 'menu atas'} chat={chat} />
                </div>
                <button
                    ref={toggle}
                    className="nav__toggle"
                    type="button"
                    aria-expanded={open}
                    aria-label="Menu"
                    onClick={() => setOpen((was) => !was)}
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

/**
 * The dark footer: a WhatsApp call, the menu, the head store, opening hours, the wordmark and the legal links.
 * An error page is sent no stores of its own, so there the footer lists them by name from the menu's shared props.
 */
export function SiteFooter({
    stores,
    home = false,
    place,
    chat,
}: {
    stores?: Store[];
    home?: boolean;
    place?: string;
    chat?: string;
}) {
    const links = usePage().props.menu?.stores ?? [];
    const headquarters = stores?.[0];

    return (
        <footer className="ens-footer" id="contact" aria-labelledby="close-h">
            <div className="wrap">
                <div className="ens-footer__cta" data-rv="up">
                    <div>
                        <h2 id="close-h">Konsultasi cincin dan perhiasan</h2>
                        <p>Sebutkan store terdekat dan ukuran jari saat menulis pesan.</p>
                    </div>
                    <WhatsAppButton placement={place ? `penutup ${place}` : 'penutup'} chat={chat} />
                </div>

                <div className="ens-footer__cols">
                    <div>
                        <p className="t-label">Menu</p>
                        <ul>
                            {footerLinks.map((link) => (
                                <li key={link.href}>
                                    <a href={linkTo(link.href, home)}>{link.label}</a>
                                </li>
                            ))}
                        </ul>
                    </div>
                    {stores && headquarters && (
                        <>
                            <div>
                                <p className="t-label">Store pusat</p>
                                <address className="footer__address">
                                    {`${headquarters.street},`}
                                    <br />
                                    {headquarters.area}
                                </address>
                                <p className="ens-footer__muted">Dua store lain ada di CSB Mall dan Paris Van Java.</p>
                            </div>
                            <div>
                                <p className="t-label">Jam buka store</p>
                                <Hours stores={stores} />
                            </div>
                        </>
                    )}
                    {!stores && links.length > 0 && (
                        <div>
                            <p className="t-label">Store</p>
                            <ul>
                                {links.map((store) => (
                                    <li key={store.slug}>
                                        <a href={storePath(store)}>{`${store.name}, ${store.city}`}</a>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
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
 * The WhatsApp bar along the bottom of a phone screen. It sits directly in `<body>` (via portal after hydration),
 * waits until the page's hero (or its primary action) scrolls off the top, and steps aside whenever another WhatsApp
 * CTA inside `<main>` or `<footer>` is on screen or while focus is inside the bar.
 */
export function PhoneBar({
    home: _home = false,
    place,
    season,
    chat,
}: {
    home?: boolean;
    place?: string;
    season?: string;
    chat?: string;
}) {
    const [mounted, setMounted] = useState(false);
    const [shown, setShown] = useState(false);
    const bar = useRef<HTMLElement>(null);

    useEffect(() => setMounted(true), []);

    useEffect(() => {
        const element = bar.current;
        if (!mounted || !element) return;

        const twins = () =>
            [
                ...document.querySelectorAll<HTMLElement>(
                    'main [data-track="whatsapp_click"], footer [data-track="whatsapp_click"]',
                ),
            ].filter((twin) => !element.contains(twin));

        if (!('IntersectionObserver' in window)) {
            setShown(true);
            return;
        }

        const hero = document.querySelector<HTMLElement>('main > .hero, main > .ens-page-hero');
        const lead =
            hero?.querySelector<HTMLElement>('.btn--primary') ??
            hero?.querySelector<HTMLElement>('.btn') ??
            hero ??
            null;
        let past = !lead;
        const visible = new Set<Element>();

        const update = () => {
            for (const entry of visible) {
                if (!entry.isConnected) visible.delete(entry);
            }
            const show = past && visible.size === 0;
            if (!show && element.contains(document.activeElement)) return;
            setShown(show);
        };

        let leadObserver: IntersectionObserver | undefined;
        if (lead) {
            leadObserver = new IntersectionObserver((entries) => {
                for (const entry of entries) {
                    past = !entry.isIntersecting && entry.boundingClientRect.top < 0;
                }
                update();
            });
            leadObserver.observe(lead);
        }

        // A button under the bar's own strip is covered by it, so it counts once above the strip.
        const twinObserver = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) visible.add(entry.target);
                    else visible.delete(entry.target);
                }
                update();
            },
            { rootMargin: '0px 0px -64px 0px' },
        );
        const observed = new WeakSet<Element>();
        const syncTwins = () => {
            for (const twin of twins()) {
                if (!observed.has(twin)) {
                    observed.add(twin);
                    twinObserver.observe(twin);
                }
            }
            update();
        };
        syncTwins();

        const added = new MutationObserver(syncTwins);
        added.observe(document.body, { childList: true, subtree: true });

        let focusTimer: number | undefined;
        const onFocusOut = () => {
            focusTimer = window.setTimeout(update, 0);
        };
        element.addEventListener('focusout', onFocusOut);

        return () => {
            window.clearTimeout(focusTimer);
            leadObserver?.disconnect();
            twinObserver.disconnect();
            added.disconnect();
            element.removeEventListener('focusout', onFocusOut);
        };
    }, [mounted]);

    if (!mounted) return null;

    return createPortal(
        <nav
            ref={bar}
            className="actionbar"
            aria-label="Aksi cepat"
            data-season={season}
            data-bar={shown ? 'shown' : 'hidden'}
            inert={!shown}
        >
            <a
                {...newTab}
                className="btn btn--primary"
                href={chat ?? whatsapp()}
                data-track="whatsapp_click"
                data-track-label={`Chat WhatsApp (bar aksi ponsel${place ? ` ${place}` : ''})`}
            >
                Chat WhatsApp
                <Arrow />
            </a>
        </nav>,
        document.body,
    );
}

/**
 * Every page beside the home page: the same menu bar, footer, phone bar and scroll entrances. `place` names the
 * page in the WhatsApp buttons' analytics labels, and `chat` sends those buttons to a store's own number. Only an
 * error page comes without `stores`.
 */
export function SitePage({
    stores,
    place,
    chat,
    children,
}: {
    stores?: Store[];
    place: string;
    chat?: string;
    children: ReactNode;
}) {
    useReveal();

    return (
        <>
            <SiteHeader place={place} chat={chat} />
            <main id="top" tabIndex={-1}>
                {children}
            </main>
            <SiteFooter stores={stores} place={place} chat={chat} />
            <PhoneBar place={place} chat={chat} />
            <ConsentBanner />
        </>
    );
}
