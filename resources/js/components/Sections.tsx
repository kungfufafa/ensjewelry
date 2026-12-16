import type { ReactNode } from 'react';

import { photos } from '../lib/photos';
import { stagger } from '../lib/reveal';
import { newTab, responsivePhoto, whatsapp } from '../lib/site';
import type { PhotoSource } from '../lib/site';
import { localNumber, storeLabel, storePath, storeWhatsapp } from '../lib/stores';
import type { Store } from '../lib/stores';
import { Arrow } from './SiteChrome';

/* The home page's sections that other pages show as well, so a block looks and reads the same wherever it is. */

interface Category {
    name: string;
    photo: PhotoSource;
    position?: string;
}

interface Service {
    title: string;
    text: string;
    icon: ReactNode;
}

const categories: Category[] = [
    { name: 'Cincin lamaran', photo: photos.proposal },
    { name: 'Cincin nikah', photo: photos.weddingBands },
    { name: 'Perhiasan berlian', photo: photos.diamonds, position: '58% 50%' },
    { name: "Emas En's Gold", photo: photos.gold },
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

/** The four collections as portrait tiles; each opens a WhatsApp chat about its collection. */
export function CategoryTiles() {
    return (
        <div className="ens-categories">
            {categories.map((category, index) => (
                <a
                    {...newTab}
                    className="tile tile--portrait"
                    data-rv="tile"
                    style={stagger(index)}
                    href={whatsapp(`Halo En's Collections, saya ingin melihat koleksi ${category.name.toLowerCase()}.`)}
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
    );
}

/** En's Gold: a photograph and its three promises on the inverse ground. */
export function EnsGold() {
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

/** What every purchase comes with, as four line drawings on the surface ground. */
export function Services() {
    return (
        <section className="section ens-section ens-services" aria-labelledby="layanan-h">
            <div className="wrap">
                {/* The cards speak for themselves visually; the heading keeps them out of the outline of the section above. */}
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

/** One photograph beside the stores, each with its hours, its address and the ways to reach it. */
export function StoreList({ stores }: { stores: Store[] }) {
    return (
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
    );
}

/** Shops and malls keep different hours, so every store lists its days with the opening and closing time. */
export function OpeningHours({ store }: { store: Store }) {
    return (
        <p className="ens-visit__hours">
            {store.hours.map(({ days, time }) => (
                <span key={days}>{time ? `${days} ${time} WIB` : `${days} tutup`}</span>
            ))}
        </p>
    );
}
