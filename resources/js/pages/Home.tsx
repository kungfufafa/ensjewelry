import '../../css/home.css';
import '../../css/reveal.css';

import { Fragment, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import ConsentBanner from '../analytics/ConsentBanner';
import { useAnalytics } from '../analytics/useAnalytics';
import { stagger, useReveal } from '../lib/reveal';
import { instagram, newTab, threads, whatsapp } from '../lib/site';

type Row = [string, string];

interface Category {
    name: string;
    photo: string;
}

interface Ring {
    material: string;
    name: string;
    photo: string;
}

interface Service {
    title: string;
    text: string;
    icon: ReactNode;
}

interface Showroom {
    /** Matches the store's slug in src/http/handlers/home.rs, whose structured data links to #showroom-{slug}. */
    slug: string;
    name: string;
    city: string;
    street: string;
    area: string;
    mapQuery: string;
    closes: string;
    whatsapp: string;
    phone: string;
    tag?: string;
}

/** A post on @enscollections; its first image, in the post's own 4:5 shape, is saved as public/ens/feed/{post}.jpg. */
interface FeedPost {
    post: string;
    alt: string;
}

/** Unsplash placeholders until En's Collections sends its own photographs (put those in public/ens/photos). */
const photos = {
    hero: '1465495976277-4387d4b0b4c6',
    proposal: '1529519195486-16945f0fb37f',
    weddingBands: '1622398925373-3f91b1e275f5',
    diamonds: '1762505464446-c0760d740aee',
    gold: '1616837874254-8d5aaa63e273',
    weddingCouple: '1529634806980-85c3dd6d34ac',
    silverRings: '1562249004-1f7289c19c49',
    palladiumRings: '1550368566-f9cc32d7392d',
    goldRings: '1606800052052-a08af7148866',
    solitaire: '1598560917807-1bae44bd2be8',
    goldChain: '1602173574767-37ac01994b2a',
    showroom: '1622704776938-bed6cd156e04',
};

const navLinks = [
    { href: '#koleksi', label: 'Koleksi' },
    { href: '#cincin-nikah', label: 'Cincin nikah' },
    { href: '#ens-gold', label: "En's Gold" },
    { href: '#showroom', label: 'Showroom' },
];

const categories: Category[] = [
    { name: 'Cincin lamaran', photo: photos.proposal },
    { name: 'Cincin nikah', photo: photos.weddingBands },
    { name: 'Perhiasan berlian', photo: photos.diamonds },
    { name: "Emas En's Gold", photo: photos.gold },
];

const rings: Ring[] = [
    { material: 'Silver berlian', name: 'Cincin nikah silver berlian', photo: photos.silverRings },
    { material: 'Palladium', name: 'Cincin nikah palladium', photo: photos.palladiumRings },
    { material: 'Emas berlian', name: 'Cincin nikah emas berlian', photo: photos.goldRings },
];

const goldPromises = ['Tanpa ongkos pembuatan', 'Tidak ada potongan di awal', 'Jual kembali dengan harga pasar'];

const showrooms: Showroom[] = [
    {
        slug: 'karanggetas',
        name: 'Karanggetas',
        city: 'Cirebon',
        street: 'Jl. Karanggetas No. 216',
        area: 'Pekalipan, Cirebon',
        mapQuery: "En's Collections, Jl. Karanggetas No. 216, Pekalipan, Cirebon",
        closes: '17.00',
        whatsapp: '6285724534336',
        phone: '+6285724534336',
        tag: 'Showroom pusat',
    },
    {
        slug: 'csb-mall',
        name: 'CSB Mall',
        city: 'Cirebon',
        street: 'Cirebon Super Block, lantai LG',
        area: 'Kesambi, Cirebon',
        mapQuery: "En's Collections, Cirebon Super Block, Kesambi, Cirebon",
        closes: '22.00',
        whatsapp: '628112436363',
        phone: '+628112436363',
    },
    {
        slug: 'paris-van-java',
        name: 'Paris Van Java',
        city: 'Bandung',
        street: 'Paris Van Java, RLB II',
        area: 'Sukajadi, Bandung',
        mapQuery: "En's Collections, Paris Van Java, Sukajadi, Bandung",
        closes: '22.00',
        whatsapp: '6287809560536',
        phone: '+6287809560536',
    },
];

const headquarters = showrooms[0];

const services: Service[] = [
    {
        title: 'Resize dan grafir nama',
        text: 'Gratis untuk setiap cincin nikah.',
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
        title: 'Cuci berlian selamanya',
        text: 'Bawa cincin nikah berlian ke showroom kapan saja untuk dicuci, gratis.',
        icon: (
            <path
                pathLength={1}
                d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"
            />
        ),
    },
    {
        title: 'Tiga showroom',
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

export default function Home() {
    const mounted = useMounted();
    useAnalytics();
    useReveal();

    useEffect(() => {
        if (mounted) void loadDesignSystem();
    }, [mounted]);

    return (
        <>
            <Header />

            <main id="top">
                <Hero />
                <Categories />
                <WeddingRings />
                <Story />
                <EnsGold />
                <Showrooms />
                <Feed />
                <Services />
            </main>

            <Footer />

            {/* system.js only wires the phone action bar as a direct child of <body>... */}
            {mounted && createPortal(<ActionBar />, document.body)}
            <ConsentBanner />
        </>
    );
}

function Header() {
    return (
        <header className="nav nav--split">
            <div className="wrap nav__bar">
                <a className="skip-link" href="#top">
                    Lewati ke isi
                </a>
                <a className="nav__logo" href="#top">
                    <img src="/ens/logo-ring.png" alt="" width={31} height={40} />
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

function Hero() {
    return (
        <section className="hero ens-hero" data-enter="" aria-labelledby="hero-h">
            <img
                className="ens-hero__photo"
                data-enter-media=""
                src={photo(photos.hero, 2000, 1250)}
                alt="Sepasang tangan dengan cincin nikah di atas buket bunga"
                width={2000}
                height={1250}
                fetchPriority="high"
            />
            <div className="wrap">
                <div className="ens-hero__text">
                    <h1 id="hero-h">Toko emas dan berlian di Cirebon dan Bandung</h1>
                    <p className="hero__lead">
                        Cincin lamaran, cincin nikah, perhiasan berlian, dan emas En's Gold di tiga showroom En's
                        Collections.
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
                                    src={photo(category.photo, 800, 1000)}
                                    alt=""
                                    width={800}
                                    height={1000}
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
                    <h2 id="cincin-nikah-h">Cincin nikah</h2>
                    <p>Silver, palladium, atau emas, dengan berlian di setiap pasangan cincin.</p>
                </div>
                <div className="ens-feature">
                    <img
                        className="ens-feature__photo"
                        data-rv="media"
                        src={photo(photos.weddingCouple, 1000, 1250)}
                        alt="Pasangan pengantin memperlihatkan cincin nikah mereka"
                        width={1000}
                        height={1250}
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
                                                src={photo(ring.photo, 600, 750)}
                                                alt=""
                                                width={600}
                                                height={750}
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
                            Resize, grafir nama, box eksklusif, dan cuci berlian selamanya, gratis untuk setiap cincin
                            nikah.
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
                            Lebih dari 25 tahun En's Collections membuat perhiasan emas dan berlian untuk lamaran,
                            pernikahan, dan tabungan keluarga di Cirebon dan Bandung. Setiap cincin nikah berlian kami{' '}
                            <strong>cuci gratis selamanya</strong>.
                        </p>
                        <a
                            className="btn btn--secondary"
                            href="#showroom"
                            data-track="cta_click"
                            data-track-label="Kunjungi showroom"
                        >
                            Kunjungi showroom
                        </a>
                    </div>
                    <img
                        className="ens-story__photo"
                        data-rv="media"
                        src={photo(photos.solitaire, 900, 900)}
                        alt="Cincin emas dengan berlian solitaire"
                        width={900}
                        height={900}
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
                        src={photo(photos.goldChain, 1000, 1000)}
                        alt="Gelang rantai emas di atas majalah"
                        width={1000}
                        height={1000}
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

function Showrooms() {
    return (
        <section className="section ens-section" id="showroom" aria-labelledby="showroom-h">
            <div className="wrap">
                <div className="ens-head" data-rv="up">
                    <h2 id="showroom-h">Kunjungi showroom kami di Cirebon dan Bandung</h2>
                    <p>Coba cincin langsung dan konsultasi dengan tim kami di tiga showroom.</p>
                </div>
                <div className="ens-visit">
                    <img
                        className="ens-visit__photo"
                        data-rv="media"
                        src={photo(photos.showroom, 1000, 1200)}
                        alt="Etalase perhiasan emas di showroom yang terang"
                        width={1000}
                        height={1200}
                        loading="lazy"
                        decoding="async"
                    />
                    <ul className="ens-visit__list">
                        {showrooms.map((showroom, index) => (
                            <li
                                className="ens-visit__item"
                                id={`showroom-${showroom.slug}`}
                                key={showroom.slug}
                                data-rv="up"
                                style={stagger(index + 1)}
                            >
                                <p className="t-label">
                                    {showroom.tag ? `${showroom.city} · ${showroom.tag}` : showroom.city}
                                </p>
                                <div className="ens-visit__head">
                                    <h3>{showroom.name}</h3>
                                    <p className="ens-visit__hours" data-assumed="">
                                        {`Tutup ${showroom.closes} WIB`}
                                    </p>
                                </div>
                                <address>{`${showroom.street}, ${showroom.area}`}</address>
                                <div className="ens-visit__links">
                                    <a
                                        {...newTab}
                                        className="link"
                                        href={`https://wa.me/${showroom.whatsapp}`}
                                        data-track="whatsapp_click"
                                        data-track-label={`WhatsApp showroom ${showroom.name}`}
                                    >
                                        Chat WhatsApp
                                    </a>
                                    <a
                                        {...newTab}
                                        className="link"
                                        href={mapUrl(showroom.mapQuery)}
                                        data-track="map_click"
                                        data-track-label={`Google Maps showroom ${showroom.name}`}
                                    >
                                        Petunjuk arah
                                    </a>
                                    <a
                                        className="link"
                                        href={`tel:${showroom.phone}`}
                                        data-track="phone_click"
                                        data-track-label={`Telepon showroom ${showroom.name}`}
                                    >
                                        {`Telepon ${localNumber(showroom.phone)}`}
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
                                    src={`/ens/feed/${item.post}.jpg`}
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

function Footer() {
    return (
        <footer className="ens-footer" id="contact" aria-labelledby="close-h">
            <div className="wrap">
                <div className="ens-footer__cta" data-rv="up">
                    <div>
                        <h2 id="close-h">Konsultasi cincin dan perhiasan</h2>
                        <p>Sebutkan showroom terdekat dan ukuran jari saat menulis pesan.</p>
                    </div>
                    <WhatsAppButton placement="penutup" />
                </div>

                <div className="ens-footer__cols">
                    <div>
                        <p className="t-label">Koleksi</p>
                        <ul>
                            {navLinks.map((link) => (
                                <li key={link.href}>
                                    <a href={link.href}>{link.label}</a>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div>
                        <p className="t-label">Showroom pusat</p>
                        <address className="footer__address">
                            {`${headquarters.street},`}
                            <br />
                            {headquarters.area}
                        </address>
                        <p className="ens-footer__muted">Dua showroom lain ada di CSB Mall dan Paris Van Java.</p>
                    </div>
                    <div>
                        <p className="t-label">Jam tutup showroom</p>
                        <Hours rows={showrooms.map((showroom): Row => [showroom.name, showroom.closes])} />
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

function ActionBar() {
    return (
        <nav className="actionbar" aria-label="Aksi cepat">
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

/** Closing times are not confirmed by the client yet, so they stay marked as assumed. */
function Hours({ rows }: { rows: Row[] }) {
    return (
        <dl className="hours" data-assumed="">
            {rows.map(([label, time]) => (
                <Fragment key={label}>
                    <dt>{label}</dt>
                    <dd>{time}</dd>
                </Fragment>
            ))}
        </dl>
    );
}

/** +6285724534336 → 0857-2453-4336, the way the number is written on cards and in the shops. */
function localNumber(phone: string) {
    const digits = `0${phone.replace(/^\+62/, '')}`;

    return [digits.slice(0, 4), digits.slice(4, 8), digits.slice(8)].join('-');
}

function photo(id: string, width: number, height: number) {
    return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&h=${height}&q=80`;
}

function mapUrl(query: string) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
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
