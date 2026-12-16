use laravel::prelude::*;

use crate::http::handlers::guides::GUIDES;
use crate::http::handlers::stores::STORES;
use crate::http::site_origin;
use crate::models::{Article, NewsCategory};
use crate::news;

/// The public, indexable pages besides the stores'. Private pages answer with `noindex` and stay out of it.
const PAGES: [&str; 5] = ["/", "/tentang-kami", "/panduan", "/berita", "/privasi"];

pub async fn show() -> laravel::Result<Response> {
    let origin = site_origin();
    let articles = Article::query()
        .filter(Article::live())
        .order_by(Article::published_at.desc())
        .get()
        .await?;
    // A category without a published post is an empty page, so it waits for its first one.
    let categories: Vec<String> = NewsCategory::query()
        .has_where(NewsCategory::articles, Article::live())
        .order_by(NewsCategory::position)
        .order_by(NewsCategory::id)
        .get()
        .await?
        .iter()
        .map(NewsCategory::path)
        .collect();

    let mut urls: String = PAGES
        .iter()
        .map(|path| (*path).to_owned())
        .chain(STORES.iter().map(|store| store.path()))
        .chain(GUIDES.iter().map(|guide| guide.path()))
        .chain(categories)
        .map(|path| format!("  <url><loc>{origin}{path}</loc></url>\n"))
        .collect();
    for article in &articles {
        urls.push_str(&format!(
            "  <url><loc>{origin}{}</loc><lastmod>{}</lastmod></url>\n",
            article.path(),
            news::local_date(article.updated_at)?,
        ));
    }

    let body = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n\
         <urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n\
         {urls}\
         </urlset>\n"
    );

    Ok(body.with_header("content-type", "application/xml; charset=utf-8"))
}
