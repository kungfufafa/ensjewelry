/** News posts as src/http/handlers/news.rs sends them. */
export interface CategoryLink {
    slug: string;
    label: string;
    path: string;
}

export interface Cover {
    /** 1600 × 900. */
    src: string;
    /** 800 × 450. */
    small: string;
    alt: string;
    width: number;
    height: number;
}

export interface ArticleCard {
    path: string;
    title: string;
    excerpt: string;
    category: CategoryLink;
    /** The day it went up in WIB, as YYYY-MM-DD. */
    publishedOn: string | null;
    cover: Cover | null;
}

export interface Listing {
    articles: ArticleCard[];
    currentPage: number;
    lastPage: number;
    previousPath: string | null;
    nextPath: string | null;
}

export interface ArticleView {
    path: string;
    title: string;
    excerpt: string;
    /** Sanitized HTML. */
    body: string;
    readingMinutes: number;
    category: CategoryLink;
    publishedAt: string | null;
    publishedOn: string | null;
    updatedOn: string;
    cover: Cover | null;
}

export const NEWS_PATH = '/berita';

export function coverSrcSet(cover: Cover) {
    return `${cover.small} 800w, ${cover.src} 1600w`;
}
