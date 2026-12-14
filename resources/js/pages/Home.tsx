import '../../css/home.css';
import '../../css/reveal.css';

import { Fragment, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import ConsentBanner from '../analytics/ConsentBanner';
import { useAnalytics } from '../analytics/useAnalytics';
import { stagger, useReveal } from '../lib/reveal';
import { heroPhotoSizes, instagram, newTab, responsivePhoto, threads, whatsapp } from '../lib/site';
import type { PhotoSource } from '../lib/site';
import { localNumber, storeLabel, storePath, storeWhatsapp } from '../lib/stores';
import type { Store } from '../lib/stores';
import { countdown, findSeason, SeasonContext, useSeason } from '../seasons';
import type { Season } from '../seasons';

interface Category {
    name: string;
    photo: PhotoSource;
    position?: string;
}

interface Ring {
    material: string;
    name: string;
    photo: PhotoSource;
}

interface Service {
    title: string;
    text: string;
    icon: ReactNode;
}

/** A post on @enscollections; its first image, in the post's own 4:5 shape, is saved as public/ens/feed/{post}.webp. */
interface FeedPost {
    post: string;
    alt: string;
}

/** Own photographs under public/ens/photos, with Unsplash placeholders for the slots not yet sent. */
const photos = {
    hero: {
        src: '/ens/photos/hero.webp',
        srcSet: '/ens/photos/hero-1200.webp 1200w, /ens/photos/hero.webp 2000w',
        width: 2000,
        height: 1250,
    },
    proposal: '1529519195486-16945f0fb37f',
    weddingBands: { src: '/ens/photos/wedding-bands.webp', width: 1000, height: 800 },
    diamonds: { src: '/ens/photos/diamonds.webp', width: 1000, height: 800 },
    gold: '1616837874254-8d5aaa63e273',
    weddingCouple: '1529634806980-85c3dd6d34ac',
    silverRings: '1562249004-1f7289c19c49',
    palladiumRings: '1550368566-f9cc32d7392d',
    goldRings: '1606800052052-a08af7148866',
    solitaire: '1598560917807-1bae44bd2be8',
    goldChain: '1602173574767-37ac01994b2a',
    showroom: { src: '/ens/photos/store-karanggetas.webp', width: 1000, height: 750 },
} satisfies Record<string, PhotoSource>;

const navLinks = [
    { href: '#koleksi', label: 'Koleksi' },
    { href: '#cincin-nikah', label: 'Cincin nikah' },
    { href: '#ens-gold', label: "En's Gold" },
    { href: '#showroom', label: 'Store' },
];

const categories: Category[] = [
    { name: 'Cincin lamaran', photo: photos.proposal },
    { name: 'Cincin nikah', photo: photos.weddingBands },
    { name: 'Perhiasan berlian', photo: photos.diamonds, position: '58% 50%' },
    { name: "Emas En's Gold", photo: photos.gold },
];

const rings: Ring[] = [
    { material: 'Emas berlian', name: 'Cincin nikah emas berlian', photo: photos.goldRings },
    { material: 'Silver berlian', name: 'Cincin nikah silver berlian', photo: photos.silverRings },
    { material: 'Palladium', name: 'Cincin nikah palladium', photo: photos.palladiumRings },
];

const goldPromises = ['Tanpa ongkos pembuatan', 'Tidak ada potongan di awal', 'Jual kembali dengan harga pasar'];

const services: Service[] = [
    {
        title: 'Resize dan grafir nama',
        text: 'Resize gratis untuk semua perhiasan. Grafir nama gratis untuk setiap cincin nikah.',
        icon: (
            <>
                <circle pathLength={1} cx="12" cy="14.5" r="6" />
                <path pathLength={1} d="M9.5 6.5 12 4l2.5 2.5L12 8.5Z" />
            </>
        ),
    },
    {
        title: 'Box eksklusif',
        text: 'Setiap cincin nikah datang dalam box eksklusif, gratis.',
        icon: (
            <>
                <rect pathLength={1} x="4" y="10" width="16" height="10" rx="1" />
                <path
                    pathLength={1}
                    d="M3 10h18M12 10v10M12 10C10 6 6.5 6 6.5 8s3.5 2 5.5 2c2 0 5.5 0 5.5-2s-3.5-2-5.5 2"
                />
            </>
        ),
    },
    {
        title: 'Cuci perhiasan selamanya',
        text: "Bawa perhiasan dari En's Collections ke store kapan saja untuk dicuci, gratis.",
        icon: (
            <path
                pathLength={1}
                d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"
            />
        ),
    },
    {
        title: 'Tiga store',
        text: 'Karanggetas dan CSB Mall di Cirebon, Paris Van Java di Bandung.',
        icon: (
            <>
                <path pathLength={1} d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11Z" />
                <circle pathLength={1} cx="12" cy="10" r="2.2" />
            </>
        ),
    },
];

const feed: FeedPost[] = [
    { post: 'DgZdmEnTwiL', alt: 'Welcome December: model memakai kalung dan anting berlian di samping pohon Natal' },
    {
        post: 'DfV7ESZE2C9',
        alt: 'Tangan pasangan pengantin dengan cincin nikah: 2026 segera berakhir, masih target nikah tahun ini?',
    },
    {
        post: 'DeYl4K5E3-H',
        alt: "Promo spesial anniversary En's Collections: cincin berlian dalam kotak beludru dan gelang berlian",
    },
    { post: 'DeDh838T51Q', alt: "Something Special is Coming: logo 25 tahun En's Collections tertutup kain satin" },
];

/** One of the seven reasons to shop at En's Collections, from REASONS in src/http/handlers/home.rs. */
interface Reason {
    title: string;
    body: string;
}

/** A question and its answer, from FAQS in src/http/handlers/home.rs, which also feeds the FAQPage schema. */
interface Faq {
    question: string;
    answer: string;
}

/**
 * The stores (src/http/handlers/stores.rs), the 7 reasons, the FAQ, and a seasonal preview's key from `/?tema=<key>`,
 * set only when the server knows it, with today's date in Asia/Jakarta for the season's countdown.
 */
interface HomeProps {
    stores: Store[];
    reasons: Reason[];
    faqs: Faq[];
    season?: string;
    today?: string;
}

export default function Home({ stores, reasons, faqs, season: seasonKey, today }: HomeProps) {
    const mounted = useMounted();
    const season = findSeason(seasonKey);
    useAnalytics();
    useReveal();

    useEffect(() => {
        if (mounted) void loadDesignSystem();
    }, [mounted]);

    const page = (
        <>
            <Header />
            {/* After the header in the DOM, so the skip link stays first in keyboard order; the bar is fixed
                above the header on screen. */}
            {season && <SeasonBar season={season.season} today={today} />}

            <main id="top">
                <Hero season={season?.season} today={today} />
                {season && <SeasonCampaign season={season.season} />}
                <Categories />
                <WeddingRings />
                <Story />
                <EnsGold />
                <Reasons reasons={reasons} />
                <Stores stores={stores} />
                <Feed />
                <Services />
                <Faqs faqs={faqs} />
            </main>

            <Footer stores={stores} />
            <ConsentBanner />
        </>
    );

    return (
        <>
            {season ? (
                <SeasonContext value={season.season}>
                    <div className="season-root" data-season={season.key}>
                        {page}
                    </div>
                </SeasonContext>
            ) : (
                page
            )}

            {/* system.js only wires the phone action bar as a direct child of <body>... */}
            {mounted && createPortal(<ActionBar season={season?.key} />, document.body)}
        </>
    );
}

/** The strip above the header; on the day itself its line becomes the season's greeting. */
function SeasonBar({ season, today }: { season: Season; today?: string }) {
    const onTheDay = countdown(season.event, today)?.kind === 'today';

    return (
        <aside className="season-bar" aria-label={`Pengumuman ${season.name}`}>
            <div className="wrap season-bar__inner">
                <span className="season-bar__text">{onTheDay ? season.event.greeting : season.bar.text}</span>
                <span className="season-bar__sep" aria-hidden="true">
                    ·
                </span>
                <a
                    {...newTab}
                    className="season-bar__link"
                    href={whatsapp(season.bar.message)}
                    data-track="whatsapp_click"
                    data-track-label={`Chat WhatsApp (bar ${season.name})`}
                >
                    <span className="season-bar__link-full">{season.bar.link}</span>
                    <span className="season-bar__link-short">WhatsApp</span>
                </a>
            </div>
        </aside>
    );
}

/** The season's band below the hero: a headline, one sentence and a WhatsApp button with the season's message. */
function SeasonCampaign({ season }: { season: Season }) {
    const { Art } = season.campaign;

    return (
        <section className="season-campaign" aria-labelledby="season-campaign-h">
            {Art && (
                <div className="season-campaign__art" aria-hidden="true">
                    <Art />
                </div>
            )}
            <div className="wrap season-campaign__inner">
                <SeasonOrnament className="season-campaign__emblem" />
                <div className="season-campaign__text">
                    <p className="t-label season-campaign__label">{season.campaign.label}</p>
                    <h2 id="season-campaign-h">{season.campaign.headline}</h2>
                    <p>{season.campaign.text}</p>
                </div>
                <a
                    {...newTab}
                    className="btn btn--primary season-campaign__cta"
                    href={whatsapp(season.campaign.message)}
                    data-track="whatsapp_click"
                    data-track-label={`Chat WhatsApp (kampanye ${season.name})`}
                >
                    {season.campaign.cta}
                    <Arrow />
                </a>
            </div>
        </section>
    );
}

/** The season's emblem, decorative; nothing renders without a season or when the season has none. */
function SeasonOrnament({ className }: { className: string }) {
    const Ornament = useSeason()?.Ornament;

    return Ornament ? (
        <span className={`season-ornament ${className}`} aria-hidden="true">
            <Ornament />
        </span>
    ) : null;
}

/** A small seasonal mark above a section heading. */
function HeadingOrnament() {
    return <SeasonOrnament className="season-heading-mark" />;
}

function Header() {
    return (
        <header className="nav nav--split">
            <div className="wrap nav__bar">
                <a className="skip-link" href="#top">
                    Lewati ke isi
                </a>
                <a className="nav__logo" href="#top">
                    <img src="/ens/logo-ring.webp" alt="" width={31} height={40} />
                    En's Collections
                </a>
                <nav className="nav__links" aria-label="Utama">
                    {navLinks.map((link) => (
                        <div className="nav__item" key={link.href}>
                            <a className="nav__link" href={link.href}>
                                {link.label}
                            </a>
                        </div>
                    ))}
                </nav>
                <div className="nav__actions">
                    <WhatsAppButton placement="menu atas" />
                </div>
                <button className="nav__toggle" type="button" aria-expanded="false" aria-label="Menu">
                    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                        <path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                </button>
            </div>
        </header>
    );
}

function Hero({ season, today }: { season?: Season; today?: string }) {
    const Scene = season?.Scene;
    const count = season && countdown(season.event, today);

    return (
        <section className="hero ens-hero" data-enter="" aria-labelledby="hero-h">
            {season?.photo ? (
                <img
                    className="ens-hero__photo"
                    data-enter-media=""
                    src={season.photo.src}
                    srcSet={season.photo.srcSet}
                    sizes={season.photo.sizes}
                    alt={season.photo.alt}
                    width={season.photo.width}
                    height={season.photo.height}
                    fetchPriority="high"
                />
            ) : (
                <img
                    className="ens-hero__photo"
                    data-enter-media=""
                    {...responsivePhoto(photos.hero, 2000, 1250, heroPhotoSizes)}
                    alt="Pengantin mengenakan kalung, anting, dan cincin berlian"
                    fetchPriority="high"
                />
            )}
            {Scene && (
                <div className="season-scene" aria-hidden="true">
                    <Scene />
                </div>
            )}
            <div className="wrap">
                <div className="ens-hero__text">
                    {season && (
                        <div className="season-eyebrow-row">
                            <p className="season-eyebrow">{season.eyebrow}</p>
                            {count && (
                                <p className="season-countdown" data-kind={count.kind}>
                                    <SeasonOrnament className="season-countdown__mark" />
                                    {count.kind === 'days' && (
                                        <span>
                                            {`${season.event.name} tinggal `}
                                            <strong className="season-countdown__n">{count.days}</strong>
                                            {' hari'}
                                        </span>
                                    )}
                                    {count.kind === 'date' && (
                                        <span>
                                            {`${season.event.name} · `}
                                            <strong className="season-countdown__date">{count.text}</strong>
                                        </span>
                                    )}
                                    {count.kind === 'today' && (
                                        <strong className="season-countdown__greeting">{count.text}</strong>
                                    )}
                                </p>
                            )}
                        </div>
                    )}
                    <h1 id="hero-h">Toko emas dan berlian di Cirebon dan Bandung</h1>
                    <p className="hero__lead">
                        {season?.lead ??
                            "Cincin lamaran, cincin nikah, perhiasan berlian, dan emas En's Gold di tiga store En's Collections."}
                    </p>
                    <div className="btn-row">
                        <WhatsAppButton placement="banner utama" />
                        <a
                            className="btn btn--secondary"
                            href="#koleksi"
                            data-track="cta_click"
                            data-track-label="Lihat koleksi"
                        >
                            Lihat koleksi
                        </a>
                    </div>
                </div>
            </div>
        </section>
    );
}

function Categories() {
    return (
        <section className="section ens-section" id="koleksi" aria-labelledby="koleksi-h">
            <div className="wrap">
                <div className="ens-head" data-rv="up">
                    <HeadingOrnament />
                    <h2 id="koleksi-h">Jelajahi koleksi</h2>
                </div>
                <div className="ens-categories">
                    {categories.map((category, index) => (
                        <a
                            {...newTab}
                            className="tile tile--portrait"
                            data-rv="tile"
                            style={stagger(index)}
                            href={whatsapp(
                                `Halo En's Collections, saya ingin melihat koleksi ${category.name.toLowerCase()}.`,
                            )}
                            key={category.name}
                            data-track="whatsapp_click"
                            data-track-label={`Tanya koleksi ${category.name.toLowerCase()}`}
                        >
                            <div className="tile__media">
                                <img
                                    {...responsivePhoto(category.photo, 800, 1000, '(max-width: 1023px) 50vw, 25vw')}
                                    style={category.position ? { objectPosition: category.position } : undefined}
                                    alt=""
                                    loading="lazy"
                                />
                            </div>
                            <div className="tile__head">
                                <h3>{category.name}</h3>
                            </div>
                            <span className="ens-more">
                                Tanya koleksi
                                <Arrow />
                            </span>
                        </a>
                    ))}
                </div>
            </div>
        </section>
    );
}

function WeddingRings() {
    return (
        <section className="section ens-section" id="cincin-nikah" aria-labelledby="cincin-nikah-h">
            <div className="wrap">
                <div className="ens-head ens-head--centre" data-rv="up">
                    <HeadingOrnament />
                    <h2 id="cincin-nikah-h">Cincin nikah</h2>
                    <p>
                        Cincin nikah atau cincin kawin: emas dan silver dengan mata berlian, atau palladium tanpa
                        berlian.
                    </p>
                </div>
                <div className="ens-feature">
                    <img
                        className="ens-feature__photo"
                        data-rv="media"
                        {...responsivePhoto(photos.weddingCouple, 1000, 1250, '(max-width: 1199px) 100vw, 55vw')}
                        alt="Pasangan pengantin memperlihatkan cincin nikah mereka"
                        loading="lazy"
                    />
                    <div className="ens-feature__side">
                        <ul className="ens-products">
                            {rings.map((ring, index) => (
                                <li key={ring.name} data-rv="tile" style={stagger(index + 1)}>
                                    <a
                                        {...newTab}
                                        className="ens-product"
                                        href={whatsapp(
                                            `Halo En's Collections, saya ingin tanya ${ring.name.toLowerCase()}.`,
                                        )}
                                        data-track="whatsapp_click"
                                        data-track-label={ring.name}
                                    >
                                        <span className="ens-product__media">
                                            <img
                                                {...responsivePhoto(
                                                    ring.photo,
                                                    600,
                                                    750,
                                                    '(max-width: 639px) 88px, (max-width: 1199px) 33vw, 15vw',
                                                )}
                                                alt=""
                                                loading="lazy"
                                            />
                                        </span>
                                        <span className="t-label ens-product__material">{ring.material}</span>
                                        <span className="ens-product__name">{ring.name}</span>
                                        <span className="ens-more">
                                            Tanya lewat WhatsApp
                                            <Arrow />
                                        </span>
                                    </a>
                                </li>
                            ))}
                        </ul>
                        <p className="ens-feature__note" data-rv="up">
                            Grafir nama dan box eksklusif gratis untuk setiap cincin nikah. Resize dan cuci selamanya
                            gratis untuk semua perhiasan.{' '}
                            <a className="link" href="/panduan/cara-memilih-cincin-nikah">
                                Baca panduan memilih cincin nikah
                            </a>
                        </p>
                        <a
                            {...newTab}
                            className="btn btn--primary"
                            data-rv="up"
                            href={whatsapp("Halo En's Collections, saya ingin konsultasi cincin nikah.")}
                            data-track="whatsapp_click"
                            data-track-label="Konsultasi cincin nikah"
                        >
                            Konsultasi cincin nikah
                            <Arrow />
                        </a>
                    </div>
                </div>
            </div>
        </section>
    );
}

function Story() {
    return (
        <section
            className="section ens-section ens-story"
            id="cerita"
            data-moment="word-highlight"
            aria-labelledby="cerita-h"
        >
            <div className="wrap">
                <div className="ens-story__grid">
                    <div className="ens-story__text" data-rv="up">
                        <h2 className="t-label ens-story__label" id="cerita-h">
                            Tentang kami
                        </h2>
                        <p className="mo-wh__text">
                            Lebih dari 25 tahun En's Collections menjadi toko perhiasan emas dan berlian untuk lamaran,
                            pernikahan, dan tabungan keluarga di Cirebon dan Bandung. Semua perhiasan kami{' '}
                            <strong>resize gratis dan cuci gratis selamanya</strong>.
                        </p>
                        <a
                            className="btn btn--secondary"
                            href="#showroom"
                            data-track="cta_click"
                            data-track-label="Kunjungi showroom"
                        >
                            Kunjungi store
                        </a>
                        <a className="link" href="/tentang-kami">
                            Selengkapnya tentang kami
                        </a>
                    </div>
                    <img
                        className="ens-story__photo"
                        data-rv="media"
                        {...responsivePhoto(photos.solitaire, 900, 900, '(max-width: 1023px) 100vw, 45vw')}
                        alt="Cincin emas dengan berlian solitaire"
                        loading="lazy"
                    />
                </div>
            </div>
        </section>
    );
}

function EnsGold() {
    return (
        <section className="section ens-section ens-gold" id="ens-gold" aria-labelledby="ens-gold-h">
            <div className="wrap">
                <div className="ens-gold__grid">
                    <img
                        className="ens-gold__photo"
                        data-rv="media"
                        {...responsivePhoto(photos.goldChain, 1000, 1000, '(max-width: 1023px) 100vw, 50vw')}
                        alt="Gelang rantai emas di atas majalah"
                        loading="lazy"
                    />
                    <div className="ens-gold__text">
                        <p className="t-label" data-rv="up">
                            En's Gold
                        </p>
                        <h2 id="ens-gold-h" data-rv="up" style={stagger(1)}>
                            Emas untuk tabungan keluarga
                        </h2>
                        <ul className="ens-gold__promises">
                            {goldPromises.map((promise, index) => (
                                <li key={promise} data-rv="up" style={stagger(index + 2)}>
                                    {promise}
                                </li>
                            ))}
                        </ul>
                        <a
                            {...newTab}
                            className="btn btn--primary"
                            data-rv="up"
                            style={stagger(goldPromises.length + 2)}
                            href={whatsapp("Halo En's Collections, saya ingin tanya tentang En's Gold.")}
                            data-track="whatsapp_click"
                            data-track-label="Tanya En's Gold"
                        >
                            Tanya En's Gold
                            <Arrow />
                        </a>
                    </div>
                </div>
            </div>
        </section>
    );
}

function Reasons({ reasons }: { reasons: Reason[] }) {
    return (
        <section className="section ens-section ens-reasons" id="keunggulan" aria-labelledby="keunggulan-h">
            <div className="wrap">
                <div className="ens-reasons__grid">
                    <div className="ens-reasons__intro" data-rv="up">
                        <HeadingOrnament />
                        <p className="t-label">Keunggulan kami</p>
                        <h2 id="keunggulan-h">7 alasan berbelanja di En's Collections</h2>
                        <p className="ens-reasons__lead">
                            Semua ini kami dedikasikan untuk kepuasan Anda, pelanggan setia kami.
                        </p>
                        <a
                            {...newTab}
                            className="btn btn--primary"
                            href={whatsapp("Halo En's Collections, saya ingin konsultasi dengan jewellery consultant.")}
                            data-track="whatsapp_click"
                            data-track-label="Konsultasi jewellery consultant (keunggulan)"
                        >
                            Konsultasi perhiasan
                            <Arrow />
                        </a>
                        <a className="link" href="/tentang-kami">
                            Selengkapnya tentang kami
                        </a>
                    </div>
                    <ol className="ens-reasons__list">
                        {reasons.map((reason, index) => (
                            <li key={reason.title} data-rv="up" style={stagger(Math.min(index, 3))}>
                                <span className="ens-reasons__num" aria-hidden="true">
                                    {String(index + 1).padStart(2, '0')}
                                </span>
                                <div className="ens-reasons__body">
                                    <h3>{reason.title}</h3>
                                    <p>{reason.body}</p>
                                </div>
                            </li>
                        ))}
                    </ol>
                </div>
            </div>
        </section>
    );
}

function Stores({ stores }: { stores: Store[] }) {
    return (
        <section className="section ens-section" id="showroom" aria-labelledby="showroom-h">
            <div className="wrap">
                <div className="ens-head" data-rv="up">
                    <HeadingOrnament />
                    <h2 id="showroom-h">Kunjungi store kami di Cirebon dan Bandung</h2>
                    <p>Coba cincin langsung dan konsultasi dengan tim kami di tiga store.</p>
                </div>
                <div className="ens-visit">
                    <img
                        className="ens-visit__photo"
                        data-rv="media"
                        {...responsivePhoto(photos.showroom, 1000, 1200, '(max-width: 1023px) 100vw, 40vw')}
                        alt="Interior dan etalase perhiasan di store En's Collections Karanggetas, Cirebon"
                        loading="lazy"
                        decoding="async"
                    />
                    <ul className="ens-visit__list">
                        {stores.map((store, index) => (
                            <li
                                className="ens-visit__item"
                                id={`showroom-${store.slug}`}
                                key={store.slug}
                                data-rv="up"
                                style={stagger(index + 1)}
                            >
                                <p className="t-label">{storeLabel(store)}</p>
                                <div className="ens-visit__head">
                                    <h3>
                                        <a href={storePath(store)}>{store.name}</a>
                                    </h3>
                                    <OpeningHours store={store} />
                                </div>
                                <address>{`${store.street}, ${store.area} ${store.postalCode}`}</address>
                                <div className="ens-visit__links">
                                    <a
                                        className="link"
                                        href={storePath(store)}
                                        data-track="cta_click"
                                        data-track-label={`Halaman store ${store.name}`}
                                    >
                                        {`Info store ${store.name}`}
                                    </a>
                                    <a
                                        {...newTab}
                                        className="link"
                                        href={storeWhatsapp(store)}
                                        data-track="whatsapp_click"
                                        data-track-label={`WhatsApp showroom ${store.name}`}
                                    >
                                        Chat WhatsApp<span className="sr-only">{` ${store.name}`}</span>
                                    </a>
                                    <a
                                        {...newTab}
                                        className="link"
                                        href={store.mapsUrl}
                                        data-track="map_click"
                                        data-track-label={`Google Maps showroom ${store.name}`}
                                    >
                                        Petunjuk arah<span className="sr-only">{` ke ${store.name}`}</span>
                                    </a>
                                    <a
                                        className="link"
                                        href={`tel:${store.phone}`}
                                        data-track="phone_click"
                                        data-track-label={`Telepon showroom ${store.name}`}
                                    >
                                        {`Telepon ${localNumber(store.phone)}`}
                                    </a>
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </section>
    );
}

function Feed() {
    return (
        <section className="section ens-section" aria-labelledby="feed-h">
            <div className="wrap">
                <div className="ens-head ens-head--centre" data-rv="up">
                    <HeadingOrnament />
                    <h2 id="feed-h">Ikuti kami di Instagram</h2>
                    <p>
                        <a {...newTab} className="link" href={instagram}>
                            @enscollections
                        </a>
                    </p>
                </div>
                <ul className="ens-feed">
                    {feed.map((item, index) => (
                        <li key={item.post} data-rv="tile" style={stagger(index)}>
                            <a {...newTab} href={`https://www.instagram.com/p/${item.post}/`}>
                                <img
                                    src={`/ens/feed/${item.post}.webp`}
                                    alt={item.alt}
                                    width={600}
                                    height={750}
                                    loading="lazy"
                                />
                            </a>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}

function Faqs({ faqs }: { faqs: Faq[] }) {
    return (
        <section className="section ens-section" aria-labelledby="faq-h">
            <div className="wrap">
                <div className="ens-head" data-rv="up">
                    <HeadingOrnament />
                    <h2 id="faq-h">Pertanyaan yang sering ditanyakan</h2>
                </div>
                <div className="faq ens-faq" data-rv="up">
                    {faqs.map(({ question, answer }) => (
                        <div className="faq__item" key={question}>
                            <h3>{question}</h3>
                            <p>{answer}</p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}

function Services() {
    return (
        <section className="section ens-section ens-services" aria-labelledby="layanan-h">
            <div className="wrap">
                {/* The cards speak for themselves visually; the heading keeps them out of the Instagram section's outline. */}
                <h2 className="sr-only" id="layanan-h">
                    Layanan En's Collections
                </h2>
                <ul className="ens-services__list">
                    {services.map((service, index) => (
                        <li key={service.title} data-rv="draw" style={stagger(index)}>
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                {service.icon}
                            </svg>
                            <h3>{service.title}</h3>
                            <p>{service.text}</p>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}

function Footer({ stores }: { stores: Store[] }) {
    const season = useSeason();
    const headquarters = stores[0];
    const FooterArt = season?.FooterArt;

    return (
        <footer className="ens-footer" id="contact" aria-labelledby="close-h">
            {FooterArt && (
                <div className="season-footer-art" aria-hidden="true">
                    <FooterArt />
                </div>
            )}
            <div className="wrap">
                <div className="ens-footer__cta" data-rv="up">
                    <div>
                        <h2 id="close-h">Konsultasi cincin dan perhiasan</h2>
                        <p>Sebutkan store terdekat dan ukuran jari saat menulis pesan.</p>
                    </div>
                    <WhatsAppButton placement="penutup" />
                </div>

                <div className="ens-footer__cols">
                    <div>
                        <p className="t-label">Menu</p>
                        <ul>
                            {navLinks.map((link) => (
                                <li key={link.href}>
                                    <a href={link.href}>{link.label}</a>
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

                {season && (
                    <p className="season-footer">
                        <SeasonOrnament className="season-footer__mark" />
                        <span>{season.footer}</span>
                    </p>
                )}

                <p className="ens-footer__word" aria-hidden="true">
                    En's Collections
                </p>

                <div className="ens-footer__legal">
                    <span>© 2026 En's Collections</span>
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

function ActionBar({ season }: { season?: string }) {
    return (
        <nav className="actionbar" aria-label="Aksi cepat" data-season={season}>
            <a
                {...newTab}
                className="btn btn--primary"
                href={whatsapp()}
                data-track="whatsapp_click"
                data-track-label="Chat WhatsApp (bar aksi ponsel)"
            >
                Chat lewat WhatsApp
            </a>
        </nav>
    );
}

function WhatsAppButton({ placement }: { placement: string }) {
    return (
        <a
            {...newTab}
            className="btn btn--primary"
            href={whatsapp()}
            data-track="whatsapp_click"
            data-track-label={`Chat WhatsApp (${placement})`}
        >
            Chat lewat WhatsApp
            <Arrow />
        </a>
    );
}

function Arrow() {
    return (
        <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
            <path className="m-arrow__stem" d="M1 6h8" />
            <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
        </svg>
    );
}

/** Shops and malls keep different hours, so every store lists its days with the opening and closing time. */
function OpeningHours({ store }: { store: Store }) {
    return (
        <p className="ens-visit__hours">
            {store.hours.map(({ days, time }) => (
                <span key={days}>{time ? `${days} ${time} WIB` : `${days} tutup`}</span>
            ))}
        </p>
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

function useMounted() {
    const [mounted, setMounted] = useState(false);

    useEffect(() => setMounted(true), []);

    return mounted;
}

/**
 * The design system's scripts query the rendered markup and resolve their own modules from their URL,
 * so they load from public/ens after the page is in the DOM rather than through Vite.
 */
async function loadDesignSystem() {
    for (const script of ['system.js', 'motion/motion.js', 'layout/layout.js']) {
        await import(/* @vite-ignore */ new URL(`/ens/assets/${script}`, window.location.origin).href);
    }
}
