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
    'Resize gratis untuk semua perhiasan.',
    "Cuci gratis selamanya: bawa perhiasan dari En's Collections ke store kapan saja.",
    'Grafir nama dan box eksklusif gratis untuk setiap cincin nikah.',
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
        <ReadingPage crumbs={[{ label: 'Tentang kami' }]} place="tentang kami">
            <p className="t-label">Tentang kami</p>
            <h1>Tentang En's Collections</h1>
            <p className="ens-reading__lead">
                En's Collections adalah toko perhiasan emas dan berlian dengan tiga store, dua di Cirebon dan satu di
                Bandung. Pelanggan datang kepada kami untuk cincin lamaran, cincin nikah, perhiasan berlian, dan
                tabungan emas keluarga.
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
