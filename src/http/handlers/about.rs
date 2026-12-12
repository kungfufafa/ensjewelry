use laravel::head::schema::{Breadcrumbs, Thing};
use laravel::head::{self, Head, Meta};
use laravel::inertia::{self, Page, props};
use serde_json::json;

use crate::http::handlers::guides::GUIDES;
use crate::http::handlers::stores::{STORES, Store};
use crate::http::site_origin;

pub const PATH: &str = "/tentang-kami";

pub const TITLE: &str = "Tentang En's Collections: toko emas dan berlian di Cirebon dan Bandung";

pub const DESCRIPTION: &str = "En's Collections menjual cincin lamaran, cincin nikah, perhiasan berlian, dan emas \
                               En's Gold di tiga store: Karanggetas dan CSB Mall di Cirebon, Paris Van Java di \
                               Bandung. Resize gratis dan cuci gratis selamanya.";

/// The about page says only what the rest of the site already states: what the stores sell, the free services,
/// En's Gold and the three stores. No founding year, gold purity, certificate or buyback rule until the owner
/// confirms one.
pub async fn show() -> Page {
    head::merge(structured_data(&site_origin()));

    let stores: Vec<_> = STORES.iter().map(Store::card).collect();
    let guides: Vec<_> = GUIDES.iter().map(|guide| guide.card()).collect();

    inertia::render("About", props! { stores, guides })
}

fn structured_data(origin: &str) -> Head {
    let name = laravel::config().app.name.clone();
    let page = format!("{origin}{PATH}");

    Head::new()
        .exact_title(TITLE)
        .description(DESCRIPTION)
        .meta_tag(Meta::property("og:url", &page))
        .schema(
            Thing::new("AboutPage")
                .set("@id", &page)
                .set("url", &page)
                .set("name", TITLE)
                .set("description", DESCRIPTION)
                .set("inLanguage", "id")
                .set("isPartOf", json!({ "@id": format!("{origin}/#website") }))
                .set("about", json!({ "@id": format!("{origin}/#organization") }))
                .set("mainEntity", json!({ "@id": format!("{origin}/#organization") })),
        )
        .schema(
            Breadcrumbs::new()
                .item(&name, format!("{origin}/"))
                .item("Tentang kami", &page),
        )
}
