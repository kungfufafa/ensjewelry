import { useAnalytics } from '../analytics/useAnalytics';
import GuideCards from '../components/GuideCards';
import PageHero from '../components/PageHero';
import { CategoryTiles, EnsGold, Services, StoreList } from '../components/Sections';
import { Arrow, SitePage } from '../components/SiteChrome';
import type { GuideCard } from '../lib/guides';
import { photos } from '../lib/photos';
import { newTab, responsivePhoto, whatsapp } from '../lib/site';
import type { Store } from '../lib/stores';

interface AboutProps {
    stores: Store[];
    guides: GuideCard[];
}

/**
 * /tentang-kami (src/http/handlers/about.rs), told with the home page's own sections. Each line repeats something
 * the home page already says; no founding year, purity or buyback rule.
 */
export default function About({ stores, guides }: AboutProps) {
    useAnalytics();

    return (
        <SitePage stores={stores} place="tentang kami">
            <PageHero
                crumbs={[{ label: 'Tentang kami' }]}
                label="Cirebon · Bandung"
                title="Tentang En's Collections"
                lead="Lebih dari 25 tahun En's Collections menjadi toko perhiasan emas dan berlian alami berkualitas tinggi di tiga store, dua di Cirebon dan satu di Bandung."
            />

            <section className="section ens-section" aria-labelledby="koleksi-h">
                <div className="wrap">
                    <div className="ens-head" data-rv="up">
                        <h2 id="koleksi-h">Yang kami jual</h2>
                        <p>
                            Cincin nikah tersedia dalam emas dan silver dengan mata berlian, atau palladium tanpa
                            berlian. Untuk model dan harga, tanyakan langsung lewat WhatsApp atau datang ke store.
                        </p>
                    </div>
                    <CategoryTiles />
                </div>
            </section>

            <section className="section ens-section ens-section--surface" aria-label="Jaminan mutu dan desain custom">
                <div className="wrap">
                    <div className="ens-split">
                        <img
                            className="ens-split__photo"
                            data-rv="media"
                            {...responsivePhoto(photos.hero, 1000, 750, '(max-width: 1023px) 100vw, 50vw')}
                            style={{ objectPosition: '58% 14%' }}
                            alt="Pengantin mengenakan kalung, anting, dan cincin berlian"
                            loading="lazy"
                        />
                        <div className="ens-split__text" data-rv="up">
                            <p className="t-label">Berlian alami</p>
                            <h2>Jaminan mutu dan sertifikat GIA</h2>
                            <p>
                                Seluruh perhiasan berlian alami kami terjamin berat, mutu, dan kondisinya. Tersedia
                                sertifikat GIA sebagai jaminan kualitas berlian, dilengkapi service seumur hidup dan
                                purna jual yang jelas.
                            </p>
                            <a className="link" href="/panduan/memilih-cincin-lamaran-berlian">
                                Pelajari penilaian 4C
                            </a>
                        </div>
                    </div>

                    <div className="ens-split">
                        <img
                            className="ens-split__photo"
                            data-rv="media"
                            {...responsivePhoto(photos.solitaire, 1000, 750, '(max-width: 1023px) 100vw, 50vw')}
                            alt="Cincin emas dengan berlian solitaire"
                            loading="lazy"
                        />
                        <div className="ens-split__text" data-rv="up">
                            <p className="t-label">Desain custom</p>
                            <h2>D'Yours (Design Your Own Style)</h2>
                            <p>
                                Selain menghadirkan desain cantik dan eksklusif yang mengikuti tren fashion
                                internasional, kami menyediakan program custom D'Yours. Anda bebas menuangkan ide,
                                memilih model perhiasan sesuai selera, dan berkonsultasi langsung dengan jewellery
                                consultant mengenai desain serta budget.
                            </p>
                            <a
                                {...newTab}
                                className="btn btn--primary"
                                href={whatsapp("Halo En's Collections, saya ingin konsultasi program custom D'Yours.")}
                                data-track="whatsapp_click"
                                data-track-label="WhatsApp D'Yours (tentang kami)"
                            >
                                Konsultasi D'Yours
                                <Arrow />
                            </a>
                        </div>
                    </div>
                </div>
            </section>

            <EnsGold />

            <section className="section ens-section" aria-labelledby="store-h">
                <div className="wrap">
                    <div className="ens-head" data-rv="up">
                        <h2 id="store-h">Tiga store kami</h2>
                        <p>
                            Setiap store dirancang sebagai diamond jewellery showroom yang jelas, mudah, transparan, dan
                            nyaman, dengan promo mingguan dan bulanan. Koleksi juga bisa dilihat di website dan
                            Instagram, lalu dikonsultasikan secara online bersama jewellery consultant lewat WhatsApp.
                        </p>
                    </div>
                    <StoreList stores={stores} />
                </div>
            </section>

            <Services />

            <section className="section ens-section" aria-labelledby="panduan-h">
                <div className="wrap">
                    <div className="ens-head ens-head--centre" data-rv="up">
                        <h2 id="panduan-h">Panduan sebelum membeli</h2>
                    </div>
                    <div data-rv="up">
                        <GuideCards guides={guides} heading="h3" />
                    </div>
                </div>
            </section>
        </SitePage>
    );
}
