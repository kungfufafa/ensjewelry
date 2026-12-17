/**
 * Renders the home page, a store page, the about page, a guide, the size finder, the privacy policy, the news and
 * an error with the built SSR bundle (`npm run build:ssr`) and fails when the HTML lacks their main text. Crawlers that don't run JavaScript, AI crawlers included, only ever see this HTML.
 *
 * Run with `npm run ssr:check`. Importing the bundle also starts its SSR server, so the check ends the process.
 */
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import type { GuideCard } from './lib/guides';
import type { ArticleCard, CategoryLink } from './lib/news';
import type { Store } from './lib/stores';

interface RenderedPage {
    head: string[];
    body: string;
}

type RenderPage = (page: object) => Promise<RenderedPage>;

const karanggetas: Store = {
    slug: 'karanggetas',
    name: 'Karanggetas',
    tag: 'Store pusat',
    heading: 'Toko emas dan berlian Karanggetas Cirebon',
    street: 'Jl. Karanggetas No. 216',
    area: 'Pekalipan, Cirebon',
    city: 'Cirebon',
    postalCode: '45118',
    mapsUrl: 'https://maps.google.com/?cid=3461222034995375058',
    phone: '+6285724534336',
    whatsapp: '6285724534336',
    hours: [{ days: 'Senin–Sabtu', time: '09.00–16.45' }, { days: 'Minggu' }],
    week: [
        { days: 'Senin', time: '09.00–16.45' },
        { days: 'Selasa', time: '09.00–16.45' },
        { days: 'Rabu', time: '09.00–16.45' },
        { days: 'Kamis', time: '09.00–16.45' },
        { days: 'Jumat', time: '09.00–16.45' },
        { days: 'Sabtu', time: '09.00–16.45' },
        { days: 'Minggu' },
    ],
};

const guideCard: GuideCard = {
    slug: 'cara-memilih-cincin-nikah',
    title: 'Cara memilih cincin nikah: bahan, model, dan ukuran',
    description: 'Panduan memilih cincin nikah.',
};

const promo: CategoryLink = { slug: 'promo', label: 'Promo', path: '/berita/kategori/promo' };

const newsCard: ArticleCard = {
    path: '/berita/promo-cincin-nikah',
    title: 'Promo cincin nikah akhir tahun',
    excerpt: 'Potongan harga cincin nikah di ketiga store.',
    category: promo,
    publishedOn: '2026-12-12',
    cover: null,
};

/** What every page is sent for its menu (src/http/middleware/handle_inertia_requests.rs). */
const menu = {
    stores: [
        { slug: 'karanggetas', name: 'Karanggetas', city: 'Cirebon' },
        { slug: 'paris-van-java', name: 'Paris Van Java', city: 'Bandung' },
    ],
    guides: [{ slug: guideCard.slug, title: 'Cara memilih cincin nikah' }],
};

interface CheckedPage {
    page: { component: string; props: object; url: string; version: null };
    expected: string[];
    /** What the HTML must not hold. */
    absent?: string[];
}

const pages: CheckedPage[] = [
    {
        page: {
            component: 'Home',
            props: {
                errors: {},
                stores: [karanggetas],
                reasons: [{ title: "D'Yours (Design Your Own Style)", body: 'Program desain perhiasan custom.' }],
                faqs: [{ question: 'Apakah resize perhiasan gratis?', answer: 'Ya, gratis.' }],
                news: [newsCard],
            },
            url: '/',
            version: null,
        },
        expected: [
            '<h1',
            'Lebih dari Perhiasan, Ada Cerita di Setiap Kilau.',
            '7 alasan berbelanja di En&#x27;s Collections',
            'Design Your Own Style',
            'Apakah resize perhiasan gratis?',
            'Jl. Karanggetas No. 216',
            '/ens/photos/hero.webp',
            'Berita terbaru',
            newsCard.title,
        ],
    },
    {
        // A theme scheduled in the dashboard: the look's colours and lights are in the server HTML, and the
        // page's own words and photograph stay. Its banner is real text there, linking to the promotion's post.
        page: {
            component: 'Home',
            props: {
                errors: {},
                stores: [karanggetas],
                reasons: [],
                faqs: [],
                news: [],
                season: {
                    look: 'natal',
                    name: 'Natal',
                    banner: { text: 'Promo cincin nikah akhir tahun', path: '/berita/promo-cincin-nikah' },
                    preview: false,
                },
            },
            url: '/',
            version: null,
        },
        expected: [
            'data-season="natal"',
            'class="season-bar"',
            'href="/berita/promo-cincin-nikah"',
            'Promo cincin nikah akhir tahun',
            'class="season-scene"',
            'fx-speck',
            'Lebih dari Perhiasan, Ada Cerita di Setiap Kilau.',
            'cincin lamaran, cincin nikah, perhiasan emas',
            '/ens/photos/hero.webp',
        ],
    },
    {
        // A manager previewing a theme added for a moment of its own, in the look for any moment and with no
        // banner: nothing is added above the header.
        page: {
            component: 'Home',
            props: {
                errors: {},
                stores: [karanggetas],
                reasons: [],
                faqs: [],
                news: [],
                season: { look: 'kilau', name: 'Hari Ibu', banner: null, preview: true },
            },
            url: '/',
            version: null,
        },
        expected: ['data-season="kilau"', 'fx-glint', 'season-preview-note', 'Hari Ibu'],
    },
    {
        // A banner without a linked news post offers a WhatsApp chat whose SSR anchor reads cleanly without duplicate text.
        page: {
            component: 'Home',
            props: {
                errors: {},
                stores: [karanggetas],
                reasons: [],
                faqs: [],
                news: [],
                season: {
                    look: 'valentine',
                    name: 'Valentine',
                    banner: { text: 'Koleksi Valentine siap dipesan', path: null },
                    preview: false,
                },
            },
            url: '/',
            version: null,
        },
        expected: ['class="season-bar"', 'Koleksi Valentine siap dipesan', 'Tanya lewat ', 'WhatsApp'],
        absent: ['Tanya lewat WhatsAppWhatsApp'],
    },
    {
        page: {
            component: 'Store',
            props: { errors: {}, store: karanggetas, others: [], stores: [karanggetas] },
            url: '/store/karanggetas',
            version: null,
        },
        // The menu's second level is links in the HTML, on a page whose own props name no other store or guide.
        expected: [
            '<h1',
            'Toko emas dan berlian Karanggetas Cirebon',
            'Jl. Karanggetas No. 216',
            'sertifikat GIA',
            '/ens/photos/store-karanggetas.webp',
            'href="/store/paris-van-java"',
            'href="/ukuran-cincin"',
            'href="/panduan/cara-memilih-cincin-nikah"',
            'href="/tentang-kami"',
        ],
    },
    {
        page: {
            component: 'About',
            props: { errors: {}, stores: [karanggetas], guides: [guideCard] },
            url: '/tentang-kami',
            version: null,
        },
        expected: ['<h1', 'Tentang En&#x27;s Collections', 'sertifikat GIA', 'Design Your Own Style', guideCard.title],
    },
    {
        page: {
            component: 'Guides',
            props: { errors: {}, guides: [guideCard], stores: [karanggetas] },
            url: '/panduan',
            version: null,
        },
        expected: ['<h1', 'Panduan membeli cincin dan perhiasan', guideCard.title, 'href="/ukuran-cincin"'],
    },
    {
        page: {
            component: 'Guide',
            props: {
                errors: {},
                guide: {
                    ...guideCard,
                    updated: '2026-12-12',
                    sections: [
                        {
                            heading: 'Pilih bahan cincin',
                            paragraphs: ['Emas, silver, atau palladium.'],
                            points: [],
                            ordered: false,
                        },
                    ],
                },
                others: [],
                stores: [karanggetas],
            },
            url: '/panduan/cara-memilih-cincin-nikah',
            version: null,
        },
        expected: ['<h1', guideCard.title, 'Pilih bahan cincin', '12 Desember 2026'],
    },
    {
        page: {
            component: 'RingSizes',
            props: {
                errors: {},
                sizes: [
                    { number: 12, circumference: 52, diameter: 16.6 },
                    { number: 13, circumference: 53, diameter: 16.9 },
                ],
                stores: [karanggetas],
            },
            url: '/ukuran-cincin',
            version: null,
        },
        expected: [
            '<h1',
            'Cek ukuran cincin dari rumah',
            'Punya cincin yang sudah pas?',
            'Tabel ukuran cincin',
            '16,6',
        ],
    },
    {
        page: {
            component: 'Privacy',
            props: { errors: {}, stores: [karanggetas] },
            url: '/privasi',
            version: null,
        },
        expected: ['<h1', 'Kebijakan privasi', 'Data yang kami catat', 'Jl. Karanggetas No. 216'],
    },
    {
        page: {
            component: 'News',
            props: {
                errors: {},
                listing: { articles: [newsCard], currentPage: 1, lastPage: 1, previousPath: null, nextPath: null },
                categories: [promo],
                current: null,
                description: 'Kabar terbaru dari En’s Collections.',
                stores: [karanggetas],
            },
            url: '/berita',
            version: null,
        },
        expected: [
            '<h1',
            'Berita, promo, dan acara',
            newsCard.title,
            newsCard.excerpt,
            '12 Desember 2026',
            'Konsultasi cincin dan perhiasan',
            'Jl. Karanggetas No. 216',
        ],
    },
    {
        page: {
            component: 'News',
            props: {
                errors: {},
                listing: {
                    articles: [newsCard],
                    currentPage: 2,
                    lastPage: 2,
                    previousPath: '/berita/kategori/promo',
                    nextPath: null,
                },
                categories: [promo],
                current: 'promo',
                description: 'Promo perhiasan dari En’s Collections.',
                stores: [karanggetas],
            },
            url: '/berita/kategori/promo?page=2',
            version: null,
        },
        expected: ['<h1', 'Promo', 'Halaman <!-- -->2<!-- --> dari <!-- -->2', 'Lebih baru', newsCard.title],
    },
    {
        page: {
            component: 'News',
            props: {
                errors: {},
                listing: { articles: [], currentPage: 1, lastPage: 1, previousPath: null, nextPath: null },
                categories: [promo],
                current: null,
                description: 'Kabar terbaru dari En’s Collections.',
                stores: [karanggetas],
            },
            url: '/berita',
            version: null,
        },
        expected: ['<h1', 'Belum ada berita', 'Chat WhatsApp'],
    },
    {
        page: {
            component: 'NewsArticle',
            props: {
                errors: {},
                article: {
                    ...newsCard,
                    body: '<h2>Syarat</h2><p>Berlaku untuk sepasang cincin.</p>',
                    readingMinutes: 1,
                    publishedAt: '2026-12-12T02:00:00Z',
                    updatedOn: '2026-12-12',
                },
                related: [],
                preview: false,
                stores: [karanggetas],
            },
            url: newsCard.path,
            version: null,
        },
        expected: ['<h1', newsCard.title, '<h2>Syarat</h2>', '12 Desember 2026', '1 menit baca'],
    },
    {
        // The server names one `Error` component for every error. On the public site it renders under the menu bar
        // and footer, with the stores from the menu's shared props, since an error page is sent none of its own.
        page: {
            component: 'Error',
            props: { errors: {}, error: { status: 404, message: 'Not Found' } },
            url: '/halaman-yang-tidak-ada',
            version: null,
        },
        expected: [
            '<h1',
            'Halaman tidak ditemukan',
            'class="nav nav--split',
            'Konsultasi cincin dan perhiasan',
            'href="/store/paris-van-java"',
        ],
    },
    {
        // The same error inside the dashboard keeps the plain page: its shell carries no public stylesheet.
        page: {
            component: 'Error',
            props: { errors: {}, error: { status: 404, message: 'Not Found' } },
            url: '/analytics/halaman-yang-tidak-ada',
            version: null,
        },
        expected: ['<h1', 'Halaman tidak ditemukan', 'Kembali ke beranda'],
        absent: ['class="nav nav--split', 'ens-footer'],
    },
];

const bundle = pathToFileURL(resolve('bootstrap/ssr/app.js')).href;
const { default: renderPage } = (await import(bundle)) as { default: RenderPage };

const missing: string[] = [];
const unwanted: string[] = [];
for (const { page, expected, absent = [] } of pages) {
    const { body } = await renderPage({ ...page, props: { ...page.props, menu } });
    for (const text of expected) {
        if (!body.includes(text)) missing.push(`${page.url}: ${text}`);
    }
    for (const text of absent) {
        if (body.includes(text)) unwanted.push(`${page.url}: ${text}`);
    }
}

if (missing.length > 0 || unwanted.length > 0) {
    if (missing.length > 0) console.error(`The SSR HTML is missing:\n${missing.join('\n')}`);
    if (unwanted.length > 0) console.error(`The SSR HTML should not hold:\n${unwanted.join('\n')}`);
    process.exit(1);
}

console.log(`SSR renders the main text of ${pages.length} pages.`);
process.exit(0);
