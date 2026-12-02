pub mod handlers;
pub mod middleware;

/// The site's public origin from `APP_URL`, such as `https://example.com`, for the URLs search engines keep:
/// the sitemap, robots.txt and structured data. A request's own origin follows its `Host` header and, behind
/// an untrusted proxy, says `http`, so it could put another host or scheme into the index.
pub fn site_origin() -> String {
    laravel::config().app.url.trim_end_matches('/').to_owned()
}
