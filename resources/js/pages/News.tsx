import { useAnalytics } from '../analytics/useAnalytics';
import NewsCards from '../components/NewsCards';
import { Breadcrumbs } from '../components/ReadingPage';
import type { Crumb } from '../components/ReadingPage';
import { Arrow, SitePage, WhatsAppButton } from '../components/SiteChrome';
import { longDate } from '../lib/guides';
import { NEWS_PATH, coverSrcSet } from '../lib/news';
import type { ArticleCard, CategoryLink, Listing } from '../lib/news';
import type { Store } from '../lib/stores';

interface NewsProps {
    listing: Listing;
    categories: CategoryLink[];
    /** The category's slug on /berita/kategori/{slug}; null on /berita. */
    current: string | null;
    description: string;
    stores: Store[];
}

/** /berita and /berita/kategori/{slug} (src/http/handlers/news.rs): published posts, newest first. */
export default function News({ listing, categories, current, description, stores }: NewsProps) {
    useAnalytics();
    const category = categories.find((item) => item.slug === current);
    const crumbs: Crumb[] = category
        ? [{ label: 'Berita', href: NEWS_PATH }, { label: category.label }]
        : [{ label: 'Berita' }];
    const page = listing.currentPage > 1 ? ` · halaman ${listing.currentPage}` : '';
    // Each page's newest post leads it; the rest (twelve on a full page) fill the card grid's rows evenly.
    const [featured, ...rest] = listing.articles;

    return (
        <SitePage stores={stores} place="berita" current={NEWS_PATH}>
            <section className="ens-news-hero" aria-labelledby="news-h">
                <div className="wrap">
                    <Breadcrumbs crumbs={crumbs} className="ens-news-hero__crumbs" />
                    <div className="ens-head ens-head--centre ens-news-hero__head">
                        <p className="t-label">{category ? 'Kategori berita' : "Kabar En's Collections"}</p>
                        <h1 id="news-h">
                            {category ? category.label : 'Berita, promo, dan acara'}
                            {page && <span className="sr-only">{page}</span>}
                        </h1>
                        <p>{description}</p>
                    </div>
                    {categories.length > 0 && (
                        <nav aria-label="Kategori berita">
                            <ul className="ens-news-chips">
                                <li>
                                    <a href={NEWS_PATH} aria-current={category ? undefined : 'page'}>
                                        Semua
                                    </a>
                                </li>
                                {categories.map((item) => (
                                    <li key={item.slug}>
                                        <a href={item.path} aria-current={item.slug === current ? 'page' : undefined}>
                                            {item.label}
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </nav>
                    )}
                </div>
            </section>

            <section className="section ens-section ens-news-list" aria-label="Daftar berita">
                <div className="wrap">
                    {featured && <FeaturedArticle article={featured} />}

                    {rest.length > 0 && (
                        <div className="ens-news-list__grid" data-rv="up">
                            <NewsCards articles={rest} />
                        </div>
                    )}

                    {listing.articles.length === 0 && <EmptyNews category={category} />}

                    {listing.lastPage > 1 && (
                        <nav className="ens-news-pager" aria-label="Halaman berita">
                            <span className="ens-news-pager__prev">
                                {listing.previousPath && (
                                    <a className="btn btn--secondary btn--sm" href={listing.previousPath} rel="prev">
                                        Lebih baru
                                    </a>
                                )}
                            </span>
                            <span className="ens-news-pager__count">
                                Halaman {listing.currentPage} dari {listing.lastPage}
                            </span>
                            <span className="ens-news-pager__next">
                                {listing.nextPath && (
                                    <a className="btn btn--secondary btn--sm" href={listing.nextPath} rel="next">
                                        Lebih lama
                                    </a>
                                )}
                            </span>
                        </nav>
                    )}
                </div>
            </section>
        </SitePage>
    );
}

/** The newest post, large: its photo beside the title and summary, the whole block one link. */
function FeaturedArticle({ article }: { article: ArticleCard }) {
    return (
        <article className="ens-news-feature">
            <div className="ens-news-feature__media">
                {article.cover ? (
                    <img
                        className="ens-news-feature__cover"
                        src={article.cover.src}
                        srcSet={coverSrcSet(article.cover)}
                        sizes="(max-width: 899px) 100vw, 680px"
                        width={article.cover.width}
                        height={article.cover.height}
                        alt=""
                        fetchPriority="high"
                    />
                ) : (
                    <span className="ens-news-feature__cover ens-news-feature__cover--blank" aria-hidden="true">
                        <img src="/ens/logo-ring.webp" alt="" width={62} height={80} />
                    </span>
                )}
            </div>
            <div className="ens-news-feature__text" data-rv="up">
                <p className="ens-news__meta">
                    <span>{article.category.label}</span>
                    {article.publishedOn && <time dateTime={article.publishedOn}>{longDate(article.publishedOn)}</time>}
                </p>
                <h2 className="ens-news-feature__title">
                    <a href={article.path}>{article.title}</a>
                </h2>
                <p className="ens-news-feature__excerpt">{article.excerpt}</p>
                <span className="ens-more" aria-hidden="true">
                    Baca selengkapnya
                    <Arrow />
                </span>
            </div>
        </article>
    );
}

function EmptyNews({ category }: { category?: CategoryLink }) {
    return (
        <div className="ens-news-empty" data-rv="up">
            <img src="/ens/logo-ring.webp" alt="" width={31} height={40} />
            <h2>{category ? `Belum ada berita ${category.label.toLowerCase()}` : 'Belum ada berita'}</h2>
            <p>
                Promo dan acara terbaru segera tampil di sini. Sementara itu, tanya koleksi terbaru langsung lewat
                WhatsApp.
            </p>
            {category ? (
                <a className="btn btn--secondary" href={NEWS_PATH}>
                    Lihat semua berita
                </a>
            ) : (
                <WhatsAppButton placement="berita kosong" />
            )}
        </div>
    );
}
