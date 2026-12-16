/**
 * Renders the home page, a store page, the about page, a guide and the news with the built SSR bundle (`npm run build:ssr`) and fails when the HTML
 * lacks their main text. Crawlers that don't run JavaScript, AI crawlers included, only ever see this HTML.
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

const pages = [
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
            'Toko emas dan berlian di Cirebon dan Bandung',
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
            'Toko emas dan berlian di Cirebon dan Bandung',
            'Cincin lamaran, cincin nikah, perhiasan berlian',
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
        page: {
            component: 'Store',
            props: { errors: {}, store: karanggetas, others: [] },
            url: '/store/karanggetas',
            version: null,
        },
        expected: [
            '<h1',
            'Toko emas dan berlian Karanggetas Cirebon',
            'Jl. Karanggetas No. 216',
            'sertifikat GIA',
            '/ens/photos/store-karanggetas.webp',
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
];

const bundle = pathToFileURL(resolve('bootstrap/ssr/app.js')).href;
const { default: renderPage } = (await import(bundle)) as { default: RenderPage };

const missing: string[] = [];
for (const { page, expected } of pages) {
    const { body } = await renderPage(page);
    for (const text of expected) {
        if (!body.includes(text)) missing.push(`${page.url}: ${text}`);
    }
}

if (missing.length > 0) {
    console.error(`The SSR HTML is missing:\n${missing.join('\n')}`);
    process.exit(1);
}

console.log(`SSR renders the main text of ${pages.length} pages.`);
process.exit(0);
