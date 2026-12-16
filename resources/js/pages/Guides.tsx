import { useAnalytics } from '../analytics/useAnalytics';
import ReadingPage from '../components/ReadingPage';
import { guidePath } from '../lib/guides';
import type { GuideCard } from '../lib/guides';
import type { Store } from '../lib/stores';

/** /panduan (src/http/handlers/guides.rs): every buyer's guide. */
export default function Guides({ guides, stores }: { guides: GuideCard[]; stores: Store[] }) {
    useAnalytics();

    return (
        <ReadingPage crumbs={[{ label: 'Panduan' }]} place="panduan" stores={stores}>
            <p className="t-label">Panduan</p>
            <h1>Panduan membeli cincin dan perhiasan</h1>
            <p className="ens-reading__lead">
                Hal-hal yang perlu diketahui sebelum memilih cincin lamaran, cincin nikah, atau perhiasan berlian.
            </p>

            <section aria-label="Daftar panduan">
                <ul className="ens-reading__cards">
                    {guides.map((guide) => (
                        <li key={guide.slug}>
                            <h2>
                                <a href={guidePath(guide)}>{guide.title}</a>
                            </h2>
                            <p>{guide.description}</p>
                        </li>
                    ))}
                </ul>
            </section>
        </ReadingPage>
    );
}
