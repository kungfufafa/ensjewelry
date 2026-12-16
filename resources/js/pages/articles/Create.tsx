import { layout } from '@/components/analytics/AnalyticsLayout';
import { PageHeader } from '@/components/analytics/ui';
import { ArticleForm, BackToArticles } from '@/components/articles/ArticleForm';
import type { ArticleCreateProps } from '@/types/articles';

export default function CreateArticle({ categories, site }: ArticleCreateProps) {
    return (
        <>
            <BackToArticles />
            <PageHeader
                title="Tulis berita"
                description="Mulai sebagai draf. Berita baru tampil setelah diterbitkan."
            />
            <ArticleForm categories={categories} site={site} />
        </>
    );
}

CreateArticle.layout = layout;
