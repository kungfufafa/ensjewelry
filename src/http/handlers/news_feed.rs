use laravel::prelude::*;
use laravel::time::fmt::rfc2822;

use super::news::{FEED_PATH, FEED_TITLE, INDEX_DESCRIPTION};
use crate::http::site_origin;
use crate::models::Article;
use crate::news;

const ITEMS: u64 = 20;

/// `/berita/feed.xml`: the newest posts as RSS 2.0, for feed readers and for search engines to find new posts.
pub async fn show() -> laravel::Result<Response> {
    let origin = site_origin();
    let articles = Article::query()
        .with(Article::category)
        .filter(Article::live())
        .order_by(Article::published_at.desc())
        .order_by(Article::id.desc())
        .limit(ITEMS)
        .get()
        .await?;

    let mut items = String::new();
    for article in &articles {
        let link = format!("{origin}{}", article.path());
        let published = match article.published_at {
            Some(at) => format!(
                "      <pubDate>{}</pubDate>\n",
                rfc2822::to_string(&at.in_tz(news::TIMEZONE)?)?
            ),
            None => String::new(),
        };
        items.push_str(&format!(
            "    <item>\n\
             \x20     <title>{title}</title>\n\
             \x20     <link>{link}</link>\n\
             \x20     <guid isPermaLink=\"true\">{link}</guid>\n\
             {published}\
             \x20     <category>{category}</category>\n\
             \x20     <description>{description}</description>\n\
             \x20   </item>\n",
            title = escape(&article.title),
            category = escape(&article.category.name),
            description = escape(&article.excerpt),
        ));
    }

    let body = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n\
         <rss version=\"2.0\" xmlns:atom=\"http://www.w3.org/2005/Atom\">\n\
         \x20 <channel>\n\
         \x20   <title>{title}</title>\n\
         \x20   <link>{origin}{index}</link>\n\
         \x20   <atom:link href=\"{origin}{FEED_PATH}\" rel=\"self\" type=\"application/rss+xml\"/>\n\
         \x20   <description>{description}</description>\n\
         \x20   <language>id</language>\n\
         {items}\
         \x20 </channel>\n\
         </rss>\n",
        title = escape(FEED_TITLE),
        index = Article::INDEX_PATH,
        description = escape(INDEX_DESCRIPTION),
    );

    Ok(body.with_header("content-type", "application/rss+xml; charset=utf-8"))
}

fn escape(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&apos;")
}
