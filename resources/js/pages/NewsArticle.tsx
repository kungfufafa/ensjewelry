import { useAnalytics } from '../analytics/useAnalytics';
import NewsCards from '../components/NewsCards';
import { Breadcrumbs } from '../components/ReadingPage';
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

/** One post (src/http/handlers/news.rs), with a few others below it. */
export default function NewsArticle({ article, related, preview, stores }: NewsArticleProps) {
    useAnalytics();

    return (
        <SitePage stores={stores} place="berita" current={NEWS_PATH}>
            <article>
                <div className={`ens-news-hero ens-article-hero${article.cover ? ' ens-article-hero--cover' : ''}`}>
                    <div className="wrap">
                        <Breadcrumbs
                            crumbs={[{ label: 'Berita', href: NEWS_PATH }, { label: article.title }]}
                            className="ens-news-hero__crumbs"
                        />
                        {preview && (
                            <p className="ens-article__preview" role="note">
                                <strong>Pratinjau.</strong> Begini tampilan versi tersimpan.{' '}
                                {article.publishedOn
                                    ? `Tampil untuk pengunjung mulai ${longDate(article.publishedOn)} bila statusnya Terbit.`
                                    : 'Belum tampil untuk pengunjung.'}
                            </p>
                        )}
                        <div className="ens-head ens-head--centre ens-news-hero__head">
                            <p className="t-label ens-article__meta">
                                <a href={article.category.path}>{article.category.label}</a>
                                {article.publishedOn && article.publishedAt && (
                                    <>
                                        <span aria-hidden="true">·</span>
                                        <time dateTime={article.publishedAt}>{longDate(article.publishedOn)}</time>
                                    </>
                                )}
                                <span aria-hidden="true">·</span>
                                <span>{`${article.readingMinutes} menit baca`}</span>
                            </p>
                            <h1>{article.title}</h1>
                            <p>{article.excerpt}</p>
                        </div>
                    </div>
                </div>

                {article.cover && (
                    <div className="wrap ens-article__figure">
                        <img
                            className="ens-article__cover"
                            src={article.cover.src}
                            srcSet={coverSrcSet(article.cover)}
                            sizes="(max-width: 1023px) 100vw, 960px"
                            width={article.cover.width}
                            height={article.cover.height}
                            alt={article.cover.alt}
                            fetchPriority="high"
                        />
                    </div>
                )}

                <div className="wrap ens-article__wrap">
                    {/* Sanitized on the server (src/news/body.rs) when saved and again when sent. */}
                    <div className="ens-article__body" dangerouslySetInnerHTML={{ __html: article.body }} />

                    {article.publishedOn && article.updatedOn > article.publishedOn && (
                        <p className="ens-article__updated">
                            Diperbarui <time dateTime={article.updatedOn}>{longDate(article.updatedOn)}</time>
                        </p>
                    )}

                    <aside className="ens-article__ask" aria-labelledby="tanya-h" data-rv="up">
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
                <section className="section ens-section ens-article-related" aria-labelledby="lainnya-h">
                    <div className="wrap">
                        <div className="ens-head ens-head--centre" data-rv="up">
                            <h2 id="lainnya-h">Berita lainnya</h2>
                            <p>Promo, acara di store, dan koleksi yang baru datang.</p>
                        </div>
                        <div data-rv="up">
                            <NewsCards articles={related} heading="h3" />
                        </div>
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
