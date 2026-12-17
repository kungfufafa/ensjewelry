import { useAnalytics } from '../analytics/useAnalytics';
import NewsCards from '../components/NewsCards';
import PageHero, { PageCover } from '../components/PageHero';
import { Arrow, SitePage } from '../components/SiteChrome';
import { longDate } from '../lib/guides';
import { NEWS_PATH, coverSrcSet } from '../lib/news';
import type { ArticleCard, ArticleView } from '../lib/news';
import { newTab, whatsapp } from '../lib/site';
import type { Store } from '../lib/stores';

interface NewsArticleProps {
    article: ArticleView;
    related: ArticleCard[];
    /** An editor's look at a post before it goes up (src/http/handlers/article_previews.rs). */
    preview: boolean;
    stores: Store[];
}

function longDateTimeWib(iso: string): string {
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return iso;
    const wib = new Date(ms + 7 * 60 * 60 * 1000).toISOString();
    return `${longDate(wib.slice(0, 10))}, ${wib.slice(11, 16).replace(':', '.')} WIB`;
}

/** One post (src/http/handlers/news.rs), with a few others below it. */
export default function NewsArticle({ article, related, preview, stores }: NewsArticleProps) {
    useAnalytics();

    return (
        <SitePage stores={stores} place="berita">
            <article>
                <PageHero
                    crumbs={[{ label: 'Berita', href: NEWS_PATH }, { label: article.title }]}
                    note={
                        preview && (
                            <p className="ens-article__preview" role="note">
                                <strong>Pratinjau.</strong> Begini tampilan versi tersimpan.{' '}
                                {article.publishedOn && article.publishedAt
                                    ? `Tampil untuk pengunjung mulai ${longDateTimeWib(article.publishedAt)} bila statusnya Terbit.`
                                    : 'Belum tampil untuk pengunjung.'}
                            </p>
                        )
                    }
                    label={
                        <span className="ens-article__meta">
                            <a href={article.category.path}>{article.category.label}</a>
                            {article.publishedOn && article.publishedAt && (
                                <>
                                    <span aria-hidden="true">·</span>
                                    <time dateTime={article.publishedAt}>{longDate(article.publishedOn)}</time>
                                </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{`${article.readingMinutes} menit baca`}</span>
                        </span>
                    }
                    title={article.title}
                    lead={article.excerpt}
                    cover={article.cover !== null}
                />

                {article.cover && (
                    <PageCover>
                        <img
                            src={article.cover.src}
                            srcSet={coverSrcSet(article.cover)}
                            sizes="(max-width: 1023px) 100vw, 960px"
                            width={article.cover.width}
                            height={article.cover.height}
                            alt={article.cover.alt}
                            fetchPriority="high"
                        />
                    </PageCover>
                )}

                <div className="wrap ens-page-body">
                    {/* Sanitized on the server (src/news/body.rs) when saved and again when sent. */}
                    <div className="ens-prose" dangerouslySetInnerHTML={{ __html: article.body }} />

                    {article.publishedOn && article.updatedOn > article.publishedOn && (
                        <p className="ens-article__updated">
                            Diperbarui <time dateTime={article.updatedOn}>{longDate(article.updatedOn)}</time>
                        </p>
                    )}

                    <aside className="ens-ask" aria-labelledby="tanya-h" data-rv="up">
                        <div>
                            <h2 id="tanya-h">Ada pertanyaan?</h2>
                            <p>
                                Tanyakan lewat WhatsApp atau datang ke salah satu <a href="/#showroom">store kami</a> di
                                Cirebon dan Bandung.
                            </p>
                        </div>
                        <a
                            {...newTab}
                            className="btn btn--primary"
                            href={whatsapp(`Halo En's Collections, saya baru membaca berita "${article.title}".`)}
                            data-track="whatsapp_click"
                            data-track-label="WhatsApp (berita)"
                        >
                            Tanya lewat WhatsApp
                            <Arrow />
                        </a>
                    </aside>
                </div>
            </article>

            {related.length > 0 && (
                <section className="section ens-section ens-section--surface" aria-labelledby="lainnya-h">
                    <div className="wrap">
                        <div className="ens-head ens-head--centre" data-rv="up">
                            <h2 id="lainnya-h">Berita lainnya</h2>
                            <p>Promo, acara di store, dan koleksi yang baru datang.</p>
                        </div>
                        <NewsCards articles={related} heading="h3" />
                        <p className="ens-news-more" data-rv="up">
                            <a className="link" href={NEWS_PATH}>
                                Lihat semua berita
                            </a>
                        </p>
                    </div>
                </section>
            )}
        </SitePage>
    );
}
