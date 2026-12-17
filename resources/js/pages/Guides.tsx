import { useAnalytics } from '../analytics/useAnalytics';
import GuideCards from '../components/GuideCards';
import PageHero from '../components/PageHero';
import { Arrow, SitePage } from '../components/SiteChrome';
import type { GuideCard } from '../lib/guides';
import type { Store } from '../lib/stores';

/** /panduan (src/http/handlers/guides.rs): every buyer's guide. */
export default function Guides({ guides, stores }: { guides: GuideCard[]; stores: Store[] }) {
    useAnalytics();

    return (
        <SitePage stores={stores} place="panduan">
            <PageHero
                crumbs={[{ label: 'Panduan' }]}
                label="Sebelum membeli"
                title="Panduan membeli cincin dan perhiasan"
                lead="Hal-hal yang perlu diketahui sebelum memilih cincin lamaran, cincin nikah, atau perhiasan berlian."
            />

            <section className="section ens-section" aria-label="Daftar panduan">
                <div className="wrap">
                    <div data-rv="up">
                        <GuideCards guides={guides} />
                    </div>
                </div>
            </section>

            <section className="section ens-section ens-section--surface" aria-labelledby="ukur-tool-h">
                <div className="wrap ens-ask-band">
                    <aside className="ens-ask" data-rv="up">
                        <div>
                            <h2 id="ukur-tool-h">Sudah siap mengecek ukuran jari?</h2>
                            <p>
                                Ukur cincin yang sudah pas di layar HP atau hitung keliling jari dari rumah dengan
                                kertas, lalu lihat tabel ukuran lengkapnya.
                            </p>
                        </div>
                        <a className="btn btn--primary" href="/ukuran-cincin">
                            Cek ukuran cincin
                            <Arrow />
                        </a>
                    </aside>
                </div>
            </section>
        </SitePage>
    );
}
