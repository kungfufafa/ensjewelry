/**
 * Renders the home page and a store page with the built SSR bundle (`npm run build:ssr`) and fails when the HTML
 * lacks their main text. Crawlers that don't run JavaScript, AI crawlers included, only ever see this HTML.
 *
 * Run with `npm run ssr:check`. Importing the bundle also starts its SSR server, so the check ends the process.
 */
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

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

const pages = [
    {
        page: {
            component: 'Home',
            props: {
                errors: {},
                stores: [karanggetas],
                faqs: [{ question: 'Apakah resize perhiasan gratis?', answer: 'Ya, gratis.' }],
            },
            url: '/',
            version: null,
        },
        expected: [
            '<h1',
            'Toko emas dan berlian di Cirebon dan Bandung',
            'Apakah resize perhiasan gratis?',
            'Jl. Karanggetas No. 216',
        ],
    },
    {
        page: {
            component: 'Store',
            props: { errors: {}, store: karanggetas, others: [] },
            url: '/store/karanggetas',
            version: null,
        },
        expected: ['<h1', 'Toko emas dan berlian Karanggetas Cirebon', 'Jl. Karanggetas No. 216'],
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
