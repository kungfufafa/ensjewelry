import '../../css/store.css';

import { Fragment } from 'react';

import { useAnalytics } from '../analytics/useAnalytics';
import PageHero from '../components/PageHero';
import { OpeningHours, Services } from '../components/Sections';
import { Arrow, SitePage } from '../components/SiteChrome';
import { stagger } from '../lib/reveal';
import { newTab, responsivePhoto } from '../lib/site';
import { localNumber, storeLabel, storePath, storePhoto, storeWhatsapp } from '../lib/stores';
import type { Store } from '../lib/stores';

/** One store's page (src/http/handlers/stores.rs), with the other two stores below it. */
interface StoreProps {
    store: Store;
    others: Store[];
    /** Every store, for the footer's address and opening hours. */
    stores: Store[];
}

export default function StorePage({ store, others, stores }: StoreProps) {
    useAnalytics();

    const address = `${store.street}, ${store.area} ${store.postalCode}`;
    const chat = storeWhatsapp(store, `Halo En's Collections ${store.name}, saya ingin tanya koleksi perhiasan.`);
    const photo = storePhoto(store);

    return (
        <SitePage stores={stores} place={`store ${store.name}`} chat={chat}>
            <PageHero
                crumbs={[{ label: 'Store', href: `/#showroom-${store.slug}` }, { label: store.name }]}
                label={storeLabel(store)}
                title={store.heading}
                lead={`Cincin lamaran, cincin nikah, perhiasan berlian alami bersertifikat GIA, desain custom D'Yours, dan emas En's Gold. Coba cincin langsung di diamond jewellery showroom dan konsultasi bersama jewellery consultant di store ${store.name}, ${store.city}.`}
            >
                <a
                    {...newTab}
                    className="btn btn--primary"
                    href={chat}
                    data-track="whatsapp_click"
                    data-track-label={`WhatsApp showroom ${store.name}`}
                >
                    Chat WhatsApp store {store.name}
                    <Arrow />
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
            </PageHero>

            <section className="section ens-section" aria-label={`Alamat dan jam buka store ${store.name}`}>
                <div className="wrap">
                    <div className="ens-visit">
                        <img
                            className="ens-visit__photo"
                            {...responsivePhoto(photo.source, 1000, 1200, '(max-width: 1023px) 100vw, 40vw')}
                            style={photo.position ? { objectPosition: photo.position } : undefined}
                            alt={photo.alt}
                            fetchPriority="high"
                        />
                        <div className="ens-visit__list ens-store__facts">
                            <div className="ens-visit__item" data-rv="up" style={stagger(1)}>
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
                            <div className="ens-visit__item" data-rv="up" style={stagger(2)}>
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
                            <div className="ens-visit__item" data-rv="up" style={stagger(3)}>
                                <h2 className="t-label">Kontak</h2>
                                <div className="ens-visit__links">
                                    <a
                                        className="link"
                                        href={`tel:${store.phone}`}
                                        data-track="phone_click"
                                        data-track-label={`Telepon showroom ${store.name}`}
                                    >
                                        {`Telepon ${localNumber(store.phone)}`}
                                    </a>
                                    <a
                                        {...newTab}
                                        className="link"
                                        href={chat}
                                        data-track="whatsapp_click"
                                        data-track-label={`WhatsApp showroom ${store.name}`}
                                    >
                                        Chat WhatsApp
                                    </a>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <Services />

            <section className="section ens-section" aria-labelledby="store-lain-h">
                <div className="wrap">
                    <div className="ens-head" data-rv="up">
                        <h2 id="store-lain-h">Store En's Collections lainnya</h2>
                    </div>
                    <ul className="ens-store__others">
                        {others.map((other, index) => {
                            const otherPhoto = storePhoto(other);

                            return (
                                <li key={other.slug} data-rv="tile" style={stagger(index)}>
                                    <a
                                        className="tile tile--wide"
                                        href={storePath(other)}
                                        data-track="cta_click"
                                        data-track-label={`Halaman store ${other.name}`}
                                    >
                                        <div className="tile__media">
                                            <img
                                                {...responsivePhoto(
                                                    otherPhoto.source,
                                                    1000,
                                                    563,
                                                    '(max-width: 639px) 100vw, 50vw',
                                                )}
                                                style={
                                                    otherPhoto.position
                                                        ? { objectPosition: otherPhoto.position }
                                                        : undefined
                                                }
                                                alt=""
                                                loading="lazy"
                                            />
                                        </div>
                                        <div className="ens-store__other">
                                            <p className="t-label">{storeLabel(other)}</p>
                                            <h3>{other.name}</h3>
                                            <address>{`${other.street}, ${other.area} ${other.postalCode}`}</address>
                                            <OpeningHours store={other} />
                                        </div>
                                    </a>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            </section>
        </SitePage>
    );
}
