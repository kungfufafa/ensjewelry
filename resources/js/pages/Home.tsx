import '../../css/home.css';
import '../../css/reveal.css';

import { useEffect, useState } from 'react';

import ConsentBanner from '../analytics/ConsentBanner';
import { useAnalytics } from '../analytics/useAnalytics';
import NewsCards from '../components/NewsCards';
import { CategoryTiles, EnsGold, Services, StoreList } from '../components/Sections';
import { Arrow, PhoneBar, SiteFooter, SiteHeader, WhatsAppButton } from '../components/SiteChrome';
import { NEWS_PATH } from '../lib/news';
import type { ArticleCard } from '../lib/news';
import { photos } from '../lib/photos';
import { stagger, useReveal } from '../lib/reveal';
import { heroPhotoSizes, instagram, newTab, responsivePhoto, whatsapp } from '../lib/site';
import type { PhotoSource } from '../lib/site';
import type { Store } from '../lib/stores';
import { findSeason } from '../seasons';
import type { Season } from '../seasons';

interface Ring {
    material: string;
    name: string;
    photo: PhotoSource;
}

/** A post on @enscollections; its first image, in the post's own 4:5 shape, is saved as public/ens/feed/{post}.webp. */
interface FeedPost {
    post: string;
    alt: string;
}

const rings: Ring[] = [
    { material: 'Emas berlian', name: 'Cincin nikah emas berlian', photo: photos.goldRings },
    { material: 'Silver berlian', name: 'Cincin nikah silver berlian', photo: photos.silverRings },
    { material: 'Palladium', name: 'Cincin nikah palladium', photo: photos.palladiumRings },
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
 * The stores (src/http/handlers/stores.rs), the 7 reasons, the FAQ, and the theme the page wears: the one
 * scheduled for today in the dashboard, or one its managers are previewing.
 */
interface HomeProps {
    stores: Store[];
    reasons: Reason[];
    faqs: Faq[];
    /** The newest published posts, at most three. */
    news: ArticleCard[];
    season?: SeasonTheme;
}

/**
 * A theme changes the page's colours and lays one quiet effect over the hero; the words stay the site's own.
 * It may add one line above the menu, written in the dashboard.
 */
interface SeasonTheme {
    /** A look's key: resources/js/seasons/<look>.tsx. */
    look: string;
    name: string;
    banner: Banner | null;
    /** Only this signed-in manager sees it; visitors get the page as it is scheduled. */
    preview: boolean;
}

interface Banner {
    text: string;
    /** The post that tells the announcement in full, once it is out; without one the line offers a WhatsApp chat. */
    path: string | null;
}

export default function Home({ stores, reasons, faqs, news, season: theme }: HomeProps) {
    const mounted = useMounted();
    const season = findSeason(theme?.look);
    useAnalytics();
    useReveal();

    useEffect(() => {
        if (mounted) void loadHomeEnhancements();
    }, [mounted]);

    const page = (
        <>
            <SiteHeader home />
            {/* After the header in the DOM, so the skip link stays first in keyboard order; the bar is fixed
                above the header on screen. */}
            {season && theme?.banner && <SeasonBar banner={theme.banner} />}

            <main id="top" tabIndex={-1}>
                <Hero season={season?.season} />
                <Categories />
                <WeddingRings />
                <Story />
                <EnsGold />
                <Reasons reasons={reasons} />
                <Stores stores={stores} />
                {news.length > 0 && <LatestNews articles={news} />}
                <Feed />
                <Services />
                <Faqs faqs={faqs} />
            </main>

            <SiteFooter stores={stores} home />
            <ConsentBanner season={season?.key} />
        </>
    );

    return (
        <>
            {season ? (
                <div className="season-root" data-season={season.key}>
                    {page}
                </div>
            ) : (
                page
            )}

            <PhoneBar home season={season?.key} />
            {season && theme?.preview && (
                <p className="season-preview-note" role="status">
                    Pratinjau<span className="season-preview-note__more"> tema {theme.name}</span>
                    <span className="season-preview-note__more">. Pengunjung belum melihat tampilan ini.</span>
                </p>
            )}
        </>
    );
}

/**
 * One line above the header. Real text in the server's HTML, and where the announcement has a post of its own
 * the whole line links to it, so search engines read the offer and follow it to its page.
 */
function SeasonBar({ banner }: { banner: Banner }) {
    return (
        <aside className="season-bar" aria-label="Pengumuman">
            <div className="wrap season-bar__inner">
                {banner.path ? (
                    <a
                        className="season-bar__link season-bar__link--line"
                        href={banner.path}
                        data-track="cta_click"
                        data-track-label="Banner"
                    >
                        <span className="season-bar__text">{banner.text}</span>
                        <Arrow />
                    </a>
                ) : (
                    <>
                        <span className="season-bar__text">{banner.text}</span>
                        <span className="season-bar__sep" aria-hidden="true">
                            ·
                        </span>
                        <a
                            {...newTab}
                            className="season-bar__link"
                            href={whatsapp(
                                `Halo En's Collections, saya lihat "${banner.text}" di website. Boleh info lengkapnya?`,
                            )}
                            data-track="whatsapp_click"
                            data-track-label="Chat WhatsApp (banner)"
                        >
                            <span className="season-bar__link-prefix">Tanya lewat </span>WhatsApp
                        </a>
                    </>
                )}
            </div>
        </aside>
    );
}

function Hero({ season }: { season?: Season }) {
    const Scene = season?.Scene;

    return (
        <section className="hero ens-hero" data-enter="" aria-labelledby="hero-h">
            <img
                className="ens-hero__photo"
                data-enter-media=""
                {...responsivePhoto(photos.hero, 2000, 1250, heroPhotoSizes)}
                alt="Pengantin mengenakan kalung, anting, dan cincin berlian"
                fetchPriority="high"
            />
            {Scene && (
                <div className="season-scene" aria-hidden="true">
                    <Scene />
                </div>
            )}
            <div className="wrap">
                <div className="ens-hero__text">
                    <h1 id="hero-h">Lebih dari Perhiasan, Ada Cerita di Setiap Kilau.</h1>
                    <p className="hero__lead">
                        Hadirkan makna dalam setiap momen istimewa bersama koleksi cincin lamaran, cincin nikah,
                        perhiasan emas, dan berlian En's Collections di Cirebon dan Bandung.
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
                <CategoryTiles />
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
                            </a>{' '}
                            <a className="link" href="/ukuran-cincin">
                                Cek ukuran cincin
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

function Reasons({ reasons }: { reasons: Reason[] }) {
    return (
        <section className="section ens-section ens-reasons" id="keunggulan" aria-labelledby="keunggulan-h">
            <div className="wrap">
                <div className="ens-reasons__grid">
                    <div className="ens-reasons__intro" data-rv="up">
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
                    <h2 id="showroom-h">Kunjungi store kami di Cirebon dan Bandung</h2>
                    <p>Coba cincin langsung dan konsultasi dengan tim kami di tiga store.</p>
                </div>
                <StoreList stores={stores} />
            </div>
        </section>
    );
}

function LatestNews({ articles }: { articles: ArticleCard[] }) {
    return (
        <section className="section ens-section" id="berita" aria-labelledby="berita-h">
            <div className="wrap">
                <div className="ens-head ens-head--centre" data-rv="up">
                    <h2 id="berita-h">Berita terbaru</h2>
                    <p>Promo, acara di store, dan koleksi yang baru datang.</p>
                </div>
                <NewsCards articles={articles} heading="h3" />
                <p className="ens-news-more" data-rv="up">
                    <a className="link" href={NEWS_PATH}>
                        Lihat semua berita
                    </a>
                </p>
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

function useMounted() {
    const [mounted, setMounted] = useState(false);

    useEffect(() => setMounted(true), []);

    return mounted;
}

/**
 * Home-only motion and moments enhancements loaded from `public/ens/assets` after the DOM renders.
 */
async function loadHomeEnhancements() {
    const motion = (await import(
        /* @vite-ignore */ new URL('/ens/assets/motion/motion.js', window.location.origin).href
    )) as {
        refresh?: () => void;
    };
    motion.refresh?.();

    if (document.querySelector('[data-moment]')) {
        const moments = (await import(
            /* @vite-ignore */ new URL('/ens/assets/moments/moments.js', window.location.origin).href
        )) as {
            mountAll?: (root?: ParentNode) => Promise<unknown>;
        };
        await moments.mountAll?.(document);
    }
}
