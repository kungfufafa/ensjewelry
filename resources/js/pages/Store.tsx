import '../../css/home.css';
import '../../css/store.css';

import { Fragment } from 'react';

import ConsentBanner, { LegalLinks } from '../analytics/ConsentBanner';
import { useAnalytics } from '../analytics/useAnalytics';
import { instagram, newTab, responsivePhoto, threads, whatsapp } from '../lib/site';
import { localNumber, storeLabel, storePath, storePhoto, storeWhatsapp } from '../lib/stores';
import type { Store } from '../lib/stores';

/** Every line repeats a promise the home page already makes for all stores. */
const services = [
    'Berlian alami berkualitas dengan pilihan sertifikat GIA dan purna jual yang jelas.',
    "Program custom D'Yours (Design Your Own Style): konsultasi desain dan budget bersama jewellery consultant.",
    'Resize gratis untuk semua perhiasan.',
    'Grafir nama dan box eksklusif gratis untuk setiap cincin nikah.',
    "Cuci gratis selamanya untuk perhiasan dari En's Collections.",
];

/** One store's page (src/http/handlers/stores.rs), with the other two stores below it. */
interface StoreProps {
    store: Store;
    others: Store[];
}

export default function StorePage({ store, others }: StoreProps) {
    useAnalytics();

    const address = `${store.street}, ${store.area} ${store.postalCode}`;
    const message = `Halo En's Collections ${store.name}, saya ingin tanya koleksi perhiasan.`;
    const photo = storePhoto(store);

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
                            href={storeWhatsapp(store, message)}
                            data-track="whatsapp_click"
                            data-track-label={`Chat WhatsApp (menu atas store ${store.name})`}
                        >
                            WhatsApp
                        </a>
                    </div>
                </div>
            </header>

            <main id="top" className="ens-store">
                <div className="wrap">
                    <nav className="ens-store__crumbs" aria-label="Breadcrumb">
                        <a href="/">Beranda</a>
                        <span aria-hidden="true">/</span>
                        <a href={`/#showroom-${store.slug}`}>Store</a>
                        <span aria-hidden="true">/</span>
                        <span aria-current="page">{store.name}</span>
                    </nav>

                    <div className="ens-store__grid">
                        <div className="ens-store__intro">
                            <p className="t-label">{storeLabel(store)}</p>
                            <h1>{store.heading}</h1>
                            <p className="ens-store__lead">
                                Cincin lamaran, cincin nikah, perhiasan berlian alami bersertifikat GIA, desain custom
                                D'Yours, dan emas En's Gold. Coba cincin langsung di diamond jewellery showroom dan
                                konsultasi bersama jewellery consultant di store {store.name}, {store.city}.
                            </p>
                            <div className="btn-row">
                                <a
                                    {...newTab}
                                    className="btn btn--primary"
                                    href={storeWhatsapp(store, message)}
                                    data-track="whatsapp_click"
                                    data-track-label={`WhatsApp showroom ${store.name}`}
                                >
                                    Chat WhatsApp store {store.name}
                                </a>
                                <a
                                    {...newTab}
                                    className="btn btn--secondary"
                                    href={store.mapsUrl}
                                    data-track="map_click"
                                    data-track-label={`Google Maps showroom ${store.name}`}
                                >
                                    Petunjuk arah
                                </a>
                            </div>
                        </div>

                        <img
                            className="ens-store__photo"
                            {...responsivePhoto(photo.source, 1000, 750, '(max-width: 1023px) 100vw, 50vw')}
                            style={photo.position ? { objectPosition: photo.position } : undefined}
                            alt={photo.alt}
                            fetchPriority="high"
                        />
                    </div>

                    <section className="ens-store__facts" aria-label={`Alamat dan jam buka store ${store.name}`}>
                        <div>
                            <h2 className="t-label">Alamat</h2>
                            <address>{address}</address>
                            <a
                                {...newTab}
                                className="link"
                                href={store.mapsUrl}
                                data-track="map_click"
                                data-track-label={`Google Maps showroom ${store.name}`}
                            >
                                Buka di Google Maps
                            </a>
                        </div>
                        <div>
                            <h2 className="t-label">Jam buka</h2>
                            <dl className="hours">
                                {store.week.map(({ days, time }) => (
                                    <Fragment key={days}>
                                        <dt>{days}</dt>
                                        <dd>{time ? `${time} WIB` : 'Tutup'}</dd>
                                    </Fragment>
                                ))}
                            </dl>
                        </div>
                        <div>
                            <h2 className="t-label">Kontak</h2>
                            <ul className="ens-store__contact">
                                <li>
                                    <a
                                        className="link"
                                        href={`tel:${store.phone}`}
                                        data-track="phone_click"
                                        data-track-label={`Telepon showroom ${store.name}`}
                                    >
                                        {`Telepon ${localNumber(store.phone)}`}
                                    </a>
                                </li>
                                <li>
                                    <a
                                        {...newTab}
                                        className="link"
                                        href={storeWhatsapp(store, message)}
                                        data-track="whatsapp_click"
                                        data-track-label={`WhatsApp showroom ${store.name}`}
                                    >
                                        Chat WhatsApp
                                    </a>
                                </li>
                            </ul>
                        </div>
                    </section>

                    <section className="ens-store__section" aria-labelledby="layanan-h">
                        <h2 id="layanan-h">Layanan di semua store</h2>
                        <ul className="ens-store__services">
                            {services.map((service) => (
                                <li key={service}>{service}</li>
                            ))}
                        </ul>
                    </section>

                    <section className="ens-store__section" aria-labelledby="store-lain-h">
                        <h2 id="store-lain-h">Store En's Collections lainnya</h2>
                        <ul className="ens-store__others">
                            {others.map((other) => (
                                <li key={other.slug}>
                                    <p className="t-label">{storeLabel(other)}</p>
                                    <h3>
                                        <a href={storePath(other)}>{other.name}</a>
                                    </h3>
                                    <address>{`${other.street}, ${other.area} ${other.postalCode}`}</address>
                                    <p className="ens-store__summary">
                                        {other.hours.map(({ days, time }) => (
                                            <span key={days}>{time ? `${days} ${time} WIB` : `${days} tutup`}</span>
                                        ))}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    </section>
                </div>
            </main>

            <footer className="ens-footer ens-store__footer">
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
