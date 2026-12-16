import type { Paginator } from './analytics';

export type ArticleStatus = 'draft' | 'published';
export type Publication = 'draft' | 'scheduled' | 'published';

export interface CategoryChoice {
    value: number;
    label: string;
}

export interface ArticleRow {
    id: number;
    title: string;
    url: string;
    previewUrl: string;
    category: string;
    publication: Publication;
    publicationLabel: string;
    publishedAt: string | null;
    updatedAt: string;
    author: string | null;
    thumbnail: string | null;
}

export interface StatusTab {
    value: Publication | null;
    label: string;
    count: number;
}

export type ArticleSort = 'title' | 'published_at' | 'updated_at';
export type SortDirection = 'asc' | 'desc';

/** articles/Index. */
export interface ArticleFilters {
    search: string | null;
    status: Publication | null;
    category: number | null;
    sort: ArticleSort | null;
    dir: SortDirection | null;
}

export interface ArticlesIndexProps {
    articles: Paginator<ArticleRow>;
    filters: ArticleFilters;
    tabs: StatusTab[];
    categories: CategoryChoice[];
}

/** The edit form's starting values (src/http/handlers/articles.rs ArticleDraft). */
export interface ArticleDraft {
    id: number;
    title: string;
    slug: string;
    categoryId: number;
    excerpt: string;
    body: string;
    coverUrl: string | null;
    coverAlt: string | null;
    metaTitle: string | null;
    metaDescription: string | null;
    status: ArticleStatus;
    publishedAt: string | null;
    publication: Publication;
    publicationLabel: string;
    url: string;
    previewUrl: string;
    updatedAt: string;
}

/** articles/Create. */
export interface ArticleCreateProps {
    categories: CategoryChoice[];
    site: string;
}

/** articles/Edit. */
export interface ArticleEditProps extends ArticleCreateProps {
    article: ArticleDraft;
}

/** What POST /articles/images answers with. */
export interface BodyImage {
    url: string;
    width: number;
    height: number;
}

/** A row of articles/Categories (src/http/handlers/article_categories.rs CategoryRow). */
export interface CategoryRow {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    /** What the category page says, the generic text when no description is set. */
    pageDescription: string;
    path: string;
    articleCount: number;
    updatedAt: string;
}

/** articles/Categories. */
export interface CategoriesProps {
    categories: CategoryRow[];
    site: string;
}
