import { useAnalytics } from '../analytics/useAnalytics';
import GuideCards from '../components/GuideCards';
import PageHero, { PageCover } from '../components/PageHero';
import { Arrow, SitePage } from '../components/SiteChrome';
import { guidePhoto, longDate } from '../lib/guides';
import type { Guide, GuideCard } from '../lib/guides';
import { newTab, responsivePhoto, whatsapp } from '../lib/site';
import type { Store } from '../lib/stores';

interface GuideProps {
    guide: Guide;
    others: GuideCard[];
    stores: Store[];
}

/** One buyer's guide (src/http/handlers/guides.rs), laid out like a news post, with the other guides below it. */
export default function GuidePage({ guide, others, stores }: GuideProps) {
    useAnalytics();
    const photo = guidePhoto(guide);

    return (
        <SitePage stores={stores} place="panduan">
            <article>
                <PageHero
                    crumbs={[{ label: 'Panduan', href: '/panduan' }, { label: guide.title }]}
                    label={
                        <>
                            Panduan · diperbarui <time dateTime={guide.updated}>{longDate(guide.updated)}</time>
                        </>
                    }
                    title={guide.title}
                    lead={guide.description}
                    cover
                />

                <PageCover>
                    <img
                        {...responsivePhoto(photo.source, 1600, 900, '(max-width: 1023px) 100vw, 960px')}
                        style={photo.position ? { objectPosition: photo.position } : undefined}
                        alt={photo.alt}
                        fetchPriority="high"
                    />
                </PageCover>

                <div className="wrap ens-page-body">
                    <div className="ens-prose">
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
                    </div>

                    <aside className="ens-ask" aria-labelledby="tanya-h" data-rv="up">
                        <div>
                            <h2 id="tanya-h">Masih ragu?</h2>
                            <p>
                                <a href="/ukuran-cincin">Cek ukuran cincin</a> di layar HP, tanyakan lewat WhatsApp,
                                atau datang ke salah satu <a href="/#showroom">store kami</a> di Cirebon dan Bandung.
                            </p>
                        </div>
                        <a
                            {...newTab}
                            className="btn btn--primary"
                            href={whatsapp(`Halo En's Collections, saya baru membaca panduan "${guide.title}".`)}
                            data-track="whatsapp_click"
                            data-track-label={`WhatsApp (panduan ${guide.slug})`}
                        >
                            Tanya lewat WhatsApp
                            <Arrow />
                        </a>
                    </aside>
                </div>
            </article>

            {others.length > 0 && (
                <section className="section ens-section ens-section--surface" aria-labelledby="lainnya-h">
                    <div className="wrap">
                        <div className="ens-head ens-head--centre" data-rv="up">
                            <h2 id="lainnya-h">Panduan lainnya</h2>
                        </div>
                        <div data-rv="up">
                            <GuideCards guides={others} heading="h3" />
                        </div>
                    </div>
                </section>
            )}
        </SitePage>
    );
}
