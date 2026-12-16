import { useAnalytics } from '../analytics/useAnalytics';
import GuideCards from '../components/GuideCards';
import PageHero from '../components/PageHero';
import { SitePage } from '../components/SiteChrome';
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
        </SitePage>
    );
}
