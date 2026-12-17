import '../../css/news.css';

import { longDate } from '../lib/guides';
import { coverSrcSet } from '../lib/news';
import type { ArticleCard } from '../lib/news';
import { stagger } from '../lib/reveal';

/** The grid of post cards on /berita, the home page and under a post. */
export default function NewsCards({
    articles,
    heading: Heading = 'h2',
    sizes = '(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 400px',
}: {
    articles: ArticleCard[];
    heading?: 'h2' | 'h3';
    sizes?: string;
}) {
    return (
        <ul className="ens-news">
            {articles.map((article, index) => (
                <li key={article.path} className="ens-news__card" data-rv="up" style={stagger(index % 3)}>
                    {article.cover ? (
                        <img
                            className="ens-news__cover"
                            src={article.cover.small}
                            srcSet={coverSrcSet(article.cover)}
                            sizes={sizes}
                            width={article.cover.width}
                            height={article.cover.height}
                            alt=""
                            loading="lazy"
                            decoding="async"
                        />
                    ) : (
                        <span className="ens-news__cover ens-news__cover--blank" aria-hidden="true">
                            <img src="/ens/logo-ring.webp" alt="" width={31} height={40} />
                        </span>
                    )}
                    <p className="ens-news__meta">
                        <span>{article.category.label}</span>
                        {article.publishedOn && (
                            <time dateTime={article.publishedOn}>{longDate(article.publishedOn)}</time>
                        )}
                    </p>
                    <Heading className="ens-news__title">
                        <a href={article.path}>{article.title}</a>
                    </Heading>
                    <p className="ens-news__excerpt">{article.excerpt}</p>
                </li>
            ))}
        </ul>
    );
}
