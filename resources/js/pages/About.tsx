import { useAnalytics } from '../analytics/useAnalytics';
import ReadingPage from '../components/ReadingPage';
import { guidePath } from '../lib/guides';
import type { GuideCard } from '../lib/guides';
import { instagram, newTab, threads, whatsapp } from '../lib/site';
import { storeLabel, storePath } from '../lib/stores';
import type { Store } from '../lib/stores';

/** Each line repeats something the home page already says; no founding year, purity or buyback rule. */
const products = [
    'Cincin lamaran',
    'Cincin nikah emas berlian, silver berlian, dan palladium',
    'Perhiasan berlian',
    "Emas untuk tabungan keluarga lewat En's Gold",
];

const services = [
    'Service seumur hidup (resize dan cuci gratis selamanya) dengan purna jual yang jelas.',
    'Grafir nama dan box eksklusif gratis untuk setiap cincin nikah.',
    'Konsultasi desain, ukuran, dan budget bersama jewellery consultant kami.',
];

const goldPromises = ['Tanpa ongkos pembuatan.', 'Tidak ada potongan di awal.', 'Jual kembali dengan harga pasar.'];

interface AboutProps {
    stores: Store[];
    guides: GuideCard[];
}

/** /tentang-kami (src/http/handlers/about.rs). */
export default function About({ stores, guides }: AboutProps) {
    useAnalytics();

    return (
        <ReadingPage crumbs={[{ label: 'Tentang kami' }]} place="tentang kami" stores={stores}>
            <p className="t-label">Tentang kami</p>
            <h1>Tentang En's Collections</h1>
            <p className="ens-reading__lead">
                Lebih dari 25 tahun En's Collections menjadi toko perhiasan emas dan berlian alami berkualitas tinggi di
                tiga store, dua di Cirebon dan satu di Bandung. Pelanggan datang kepada kami untuk cincin lamaran,
                cincin nikah, perhiasan berlian bersertifikat GIA, desain custom D'Yours, dan tabungan emas keluarga.
            </p>

            <section aria-labelledby="koleksi-h">
                <h2 id="koleksi-h">Yang kami jual</h2>
                <ul>
                    {products.map((product) => (
                        <li key={product}>{product}</li>
                    ))}
                </ul>
                <p>
                    Cincin nikah tersedia dalam emas dan silver dengan mata berlian, atau palladium tanpa berlian. Untuk
                    model dan harga, tanyakan langsung lewat WhatsApp atau datang ke store.
                </p>
            </section>

            <section aria-labelledby="layanan-h">
                <h2 id="layanan-h">Layanan gratis</h2>
                <ul>
                    {services.map((service) => (
                        <li key={service}>{service}</li>
                    ))}
                </ul>
            </section>

            <section aria-labelledby="jaminan-h">
                <h2 id="jaminan-h">Jaminan mutu dan sertifikat GIA</h2>
                <p>
                    Seluruh perhiasan berlian alami di En's Collections terjamin berat, mutu, dan kondisinya. Tersedia
                    sertifikat GIA sebagai jaminan kualitas berlian, dilengkapi service seumur hidup serta purna jual
                    yang jelas. Pelajari dasar penilaian 4C di{' '}
                    <a href="/panduan/memilih-cincin-lamaran-berlian">panduan memilih cincin lamaran berlian</a>.
                </p>
            </section>

            <section aria-labelledby="dyours-h">
                <h2 id="dyours-h">D'Yours (Design Your Own Style)</h2>
                <p>
                    Selain menghadirkan desain cantik dan eksklusif yang mengikuti tren fashion internasional, kami
                    menyediakan program custom <strong>D'Yours (Design Your Own Style)</strong>. Anda bebas menuangkan
                    ide, memilih model perhiasan sesuai selera, dan berkonsultasi langsung dengan jewellery consultant
                    mengenai desain serta budget melalui{' '}
                    <a
                        {...newTab}
                        href={whatsapp("Halo En's Collections, saya ingin konsultasi program custom D'Yours.")}
                        data-track="whatsapp_click"
                        data-track-label="WhatsApp D'Yours (tentang kami)"
                    >
                        WhatsApp
                    </a>
                    .
                </p>
            </section>

            <section aria-labelledby="pengalaman-h">
                <h2 id="pengalaman-h">Belanja di showroom maupun online</h2>
                <p>
                    Setiap store kami dirancang sebagai <em>diamond jewellery showroom</em> yang jelas, mudah,
                    transparan, dan nyaman, dengan promo mingguan, bulanan, serta program menarik lainnya. Anda juga
                    dapat melihat pilihan koleksi di website dan Instagram kami, lalu berbelanja atau berkonsultasi
                    secara online bersama jewellery consultant lewat WhatsApp.
                </p>
            </section>

            <section aria-labelledby="ens-gold-h">
                <h2 id="ens-gold-h">En's Gold</h2>
                <p>En's Gold adalah emas untuk tabungan keluarga, dengan tiga janji:</p>
                <ul>
                    {goldPromises.map((promise) => (
                        <li key={promise}>{promise}</li>
                    ))}
                </ul>
            </section>

            <section aria-labelledby="store-h">
                <h2 id="store-h">Tiga store kami</h2>
                <ul className="ens-reading__cards">
                    {stores.map((store) => (
                        <li key={store.slug}>
                            <span className="t-label">{storeLabel(store)}</span>
                            <h3>
                                <a href={storePath(store)}>{store.heading}</a>
                            </h3>
                            <address>{`${store.street}, ${store.area} ${store.postalCode}`}</address>
                            <p>
                                {store.hours
                                    .map(({ days, time }) => (time ? `${days} ${time} WIB` : `${days} tutup`))
                                    .join(', ')}
                            </p>
                        </li>
                    ))}
                </ul>
            </section>

            <section aria-labelledby="kontak-h">
                <h2 id="kontak-h">Hubungi kami</h2>
                <p>
                    Chat lewat{' '}
                    <a
                        {...newTab}
                        href={whatsapp("Halo En's Collections, saya ingin bertanya.")}
                        data-track="whatsapp_click"
                        data-track-label="WhatsApp (tentang kami)"
                    >
                        WhatsApp
                    </a>
                    , sebutkan store terdekat dan ukuran jari, atau datang langsung ke store. Koleksi terbaru kami
                    bagikan di{' '}
                    <a {...newTab} href={instagram}>
                        Instagram
                    </a>{' '}
                    dan{' '}
                    <a {...newTab} href={threads}>
                        Threads
                    </a>
                    .
                </p>
            </section>

            <section aria-labelledby="panduan-h">
                <h2 id="panduan-h">Panduan sebelum membeli</h2>
                <ul className="ens-reading__cards">
                    {guides.map((guide) => (
                        <li key={guide.slug}>
                            <h3>
                                <a href={guidePath(guide)}>{guide.title}</a>
                            </h3>
                            <p>{guide.description}</p>
                        </li>
                    ))}
                </ul>
            </section>
        </ReadingPage>
    );
}
