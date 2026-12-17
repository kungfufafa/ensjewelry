use std::collections::HashMap;

use laravel::prelude::*;
use laravel::time::civil::Date;

use crate::http::handlers::guides::GUIDES;
use crate::http::handlers::news::effective_modified;
use crate::http::handlers::ring_sizes;
use crate::http::handlers::stores::STORES;
use crate::http::site_origin;
use crate::models::{Article, NewsCategory};
use crate::news;

/// Static public, indexable pages besides the home page, stores, guides, and live news sections.
const STATIC_PAGES: [&str; 3] = ["/tentang-kami", ring_sizes::PATH, "/privasi"];

pub async fn show() -> laravel::Result<Response> {
    let origin = site_origin();
    let articles = Article::query()
        .filter(Article::live())
        .order_by(Article::published_at.desc())
        .order_by(Article::id.desc())
        .get()
        .await?;
    // A category without a published post is an empty page, so it waits for its first one.
    let categories: Vec<NewsCategory> = NewsCategory::query()
        .has_where(NewsCategory::articles, Article::live())
        .order_by(NewsCategory::position)
        .order_by(NewsCategory::id)
        .get()
        .await?;

    let guide_lastmod: Option<Date> = GUIDES
        .iter()
        .filter_map(|guide| guide.updated.parse::<Date>().ok())
        .max();

    let mut latest_news_date: Option<Date> = None;
    let mut category_dates: HashMap<i64, Date> = HashMap::new();
    let mut article_entries = Vec::with_capacity(articles.len());
    for article in &articles {
        let modified = news::local_date(effective_modified(article))?;
        latest_news_date = Some(latest_news_date.map_or(modified, |prev| prev.max(modified)));
        category_dates
            .entry(article.category_id)
            .and_modify(|prev| *prev = (*prev).max(modified))
            .or_insert(modified);
        article_entries.push((article.path(), modified));
    }

    let home_lastmod = [guide_lastmod, latest_news_date].into_iter().flatten().max();
    let mut urls = String::new();
    match home_lastmod {
        Some(date) => urls.push_str(&dated_url(&origin, "/", date)),
        None => urls.push_str(&plain_url(&origin, "/")),
    }
    match guide_lastmod {
        Some(date) => urls.push_str(&dated_url(&origin, "/panduan", date)),
        None => urls.push_str(&plain_url(&origin, "/panduan")),
    }
    for path in STATIC_PAGES
        .into_iter()
        .map(str::to_owned)
        .chain(STORES.iter().map(super::stores::Store::path))
    {
        urls.push_str(&plain_url(&origin, &path));
    }
    for guide in &GUIDES {
        urls.push_str(&dated_url(&origin, &guide.path(), guide.updated));
    }
    if let Some(news_date) = latest_news_date {
        urls.push_str(&dated_url(&origin, Article::INDEX_PATH, news_date));
        for category in categories {
            let path = category.path();
            match category_dates.get(&category.id) {
                Some(date) => urls.push_str(&dated_url(&origin, &path, date)),
                None => urls.push_str(&plain_url(&origin, &path)),
            }
        }
        for (path, date) in article_entries {
            urls.push_str(&dated_url(&origin, &path, date));
        }
    }

    let body = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n\
         <urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n\
         {urls}\
         </urlset>\n"
    );

    Ok(body
        .with_header("content-type", "application/xml; charset=utf-8")
        .with_header("cache-control", "public, max-age=300"))
}

fn plain_url(origin: &str, path: &str) -> String {
    format!("  <url><loc>{}</loc></url>\n", escape(&format!("{origin}{path}")))
}

/// A page that knows the day its text last changed, written as `YYYY-MM-DD`.
fn dated_url(origin: &str, path: &str, changed: impl std::fmt::Display) -> String {
    format!(
        "  <url><loc>{}</loc><lastmod>{changed}</lastmod></url>\n",
        escape(&format!("{origin}{path}")),
    )
}

fn escape(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&apos;")
}
