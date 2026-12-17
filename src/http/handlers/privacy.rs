use laravel::head::schema::{Breadcrumbs, Thing};
use laravel::head::{self, Head, Meta};
use laravel::inertia::{self, Page, props};
use serde_json::json;

use crate::http::handlers::{home, stores};
use crate::http::site_origin;

const PATH: &str = "/privasi";
const DESCRIPTION: &str =
    "Cara En's Collections mengukur kunjungan situs secara anonim dan menghormati pilihan cookie Anda.";

/// The policy's text is the page's own; the stores are for its footer's address and opening hours.
pub async fn show() -> Page {
    head::merge(structured_data(&site_origin()));

    inertia::render("Privacy", props! { stores => stores::cards() })
}

fn structured_data(origin: &str) -> Head {
    let name = laravel::config().app.name.clone();
    let page = format!("{origin}{PATH}");

    Head::new()
        .canonical_url(&page)
        .meta_tag(Meta::property("og:url", &page))
        .schema(
            Thing::new("WebPage")
                .set("@id", &page)
                .set("url", &page)
                .set("name", "Kebijakan Privasi")
                .set("description", DESCRIPTION)
                .set("inLanguage", "id")
                .set("isPartOf", json!({ "@id": format!("{origin}/#website") }))
                .set("publisher", home::organization(origin)),
        )
        .schema(
            Breadcrumbs::new()
                .item(&name, format!("{origin}/"))
                .item("Kebijakan privasi", &page),
        )
}
