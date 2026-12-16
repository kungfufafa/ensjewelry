import { layout } from '@/components/analytics/AnalyticsLayout';
import { IconExternal } from '@/components/analytics/icons';
import { Badge, PageHeader, buttonClass } from '@/components/analytics/ui';
import { ArticleForm, BackToArticles } from '@/components/articles/ArticleForm';
import { formatTimestamp } from '@/lib/analytics-format';
import type { ArticleEditProps } from '@/types/articles';

export default function EditArticle({ article, categories, site }: ArticleEditProps) {
    const live = article.publication === 'published';

    return (
        <>
            <BackToArticles />
            <PageHeader
                title="Ubah berita"
                description={
                    <span className="inline-flex flex-wrap items-center gap-2">
                        <Badge tone={live ? 'green' : article.publication === 'scheduled' ? 'brand' : 'neutral'}>
                            {article.publicationLabel}
                        </Badge>
                        Terakhir disimpan {formatTimestamp(article.updatedAt)}
                    </span>
                }
                actions={
                    live && (
                        <a href={article.url} target="_blank" rel="noopener" className={buttonClass}>
                            Lihat di situs
                            <IconExternal />
                        </a>
                    )
                }
            />
            <ArticleForm key={article.id} article={article} categories={categories} site={site} />
        </>
    );
}

EditArticle.layout = layout;
