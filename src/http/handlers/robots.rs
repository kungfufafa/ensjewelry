use laravel::prelude::*;

/// `/login` and `/analytics` stay crawlable on purpose: they answer with `noindex`, and a crawler
/// has to fetch a page to see that. `/api/` only receives the analytics beacon.
pub async fn show(request: Request) -> Response {
    let body = format!(
        "User-agent: *\n\
         Allow: /\n\
         Disallow: /api/\n\
         \n\
         Sitemap: {}/sitemap.xml\n",
        request.origin(),
    );

    body.with_header("content-type", "text/plain; charset=utf-8")
}
