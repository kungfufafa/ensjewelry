use laravel::prelude::*;

use crate::http::handlers::guides::GUIDES;
use crate::http::handlers::stores::STORES;
use crate::http::site_origin;

/// The public, indexable pages besides the stores'. Private pages answer with `noindex` and stay out of it.
const PAGES: [&str; 4] = ["/", "/tentang-kami", "/panduan", "/privasi"];

pub async fn show() -> Response {
    let origin = site_origin();
    let urls: String = PAGES
        .iter()
        .map(|path| (*path).to_owned())
        .chain(STORES.iter().map(|store| store.path()))
        .chain(GUIDES.iter().map(|guide| guide.path()))
        .map(|path| format!("  <url><loc>{origin}{path}</loc></url>\n"))
        .collect();
    let body = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n\
         <urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n\
         {urls}\
         </urlset>\n"
    );

    body.with_header("content-type", "application/xml; charset=utf-8")
}
