import { useAnalytics } from '../analytics/useAnalytics';
import ReadingPage from '../components/ReadingPage';
import { guidePath, longDate } from '../lib/guides';
import type { Guide, GuideCard } from '../lib/guides';
import { newTab, whatsapp } from '../lib/site';
import type { Store } from '../lib/stores';

interface GuideProps {
    guide: Guide;
    others: GuideCard[];
    stores: Store[];
}

/** One buyer's guide (src/http/handlers/guides.rs), with the other guides below it. */
export default function GuidePage({ guide, others, stores }: GuideProps) {
    useAnalytics();

    return (
        <ReadingPage
            crumbs={[{ label: 'Panduan', href: '/panduan' }, { label: guide.title }]}
            place="panduan"
            stores={stores}
        >
            <article className="ens-reading__wrap">
                <p className="t-label">
                    Panduan · diperbarui <time dateTime={guide.updated}>{longDate(guide.updated)}</time>
                </p>
                <h1>{guide.title}</h1>
                <p className="ens-reading__lead">{guide.description}</p>

                {guide.sections.map((section, index) => {
                    const id = `bagian-${index + 1}`;
                    const List = section.ordered ? 'ol' : 'ul';

                    return (
                        <section key={section.heading} aria-labelledby={id}>
                            <h2 id={id}>{section.heading}</h2>
                            {section.paragraphs.map((paragraph) => (
                                <p key={paragraph}>{paragraph}</p>
                            ))}
                            {section.points.length > 0 && (
                                <List>
                                    {section.points.map((point) => (
                                        <li key={point}>{point}</li>
                                    ))}
                                </List>
                            )}
                        </section>
                    );
                })}

                <section aria-labelledby="tanya-h">
                    <h2 id="tanya-h">Masih ragu?</h2>
                    <p>
                        Tanyakan lewat{' '}
                        <a
                            {...newTab}
                            href={whatsapp(`Halo En's Collections, saya baru membaca panduan "${guide.title}".`)}
                            data-track="whatsapp_click"
                            data-track-label={`WhatsApp (panduan ${guide.slug})`}
                        >
                            WhatsApp
                        </a>{' '}
                        atau datang ke salah satu <a href="/#showroom">store kami</a> di Cirebon dan Bandung.
                    </p>
                </section>

                <section aria-labelledby="lainnya-h">
                    <h2 id="lainnya-h">Panduan lainnya</h2>
                    <ul className="ens-reading__cards">
                        {others.map((other) => (
                            <li key={other.slug}>
                                <h3>
                                    <a href={guidePath(other)}>{other.title}</a>
                                </h3>
                                <p>{other.description}</p>
                            </li>
                        ))}
                    </ul>
                </section>
            </article>
        </ReadingPage>
    );
}
