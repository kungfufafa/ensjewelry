use laravel::prelude::*;

use crate::http::site_origin;

/// `/login` and `/analytics` stay crawlable on purpose: they answer with `noindex`, and a crawler
/// has to fetch a page to see that. `/api/` only receives the analytics beacon, and `/up` is the
/// uptime check, which answers before any middleware and so can't carry a noindex header.
pub async fn show() -> Response {
    let body = format!(
        "User-agent: *\n\
         Allow: /\n\
         Disallow: /api/\n\
         Disallow: /up\n\
         \n\
         Sitemap: {}/sitemap.xml\n",
        site_origin(),
    );

    body.with_header("content-type", "text/plain; charset=utf-8")
}
