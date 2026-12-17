use laravel::head::schema::{Breadcrumbs, Thing};
use laravel::head::{self, Head, Meta};
use laravel::inertia::{self, Page, props};
use serde_json::json;

use crate::http::handlers::guides::GUIDES;
use crate::http::handlers::home;
use crate::http::handlers::stores;
use crate::http::site_origin;

pub const PATH: &str = "/tentang-kami";

pub const TITLE: &str = "Tentang En's Collections: emas dan berlian Cirebon, Bandung";

pub const DESCRIPTION: &str = "Lebih dari 25 tahun menghadirkan berlian alami bersertifikat GIA, desain custom \
                               D'Yours, cincin nikah, dan En's Gold di Cirebon dan Bandung. Service seumur hidup.";

/// The about page states only confirmed facts: what the stores sell, natural diamonds, GIA certification,
/// D'Yours custom design, lifetime service, clear after-sales policy, showroom, online consultation, En's Gold,
/// and the three stores. No exact founding year, gold purity, or buyback percentages until confirmed.
pub async fn show() -> Page {
    head::merge(structured_data(&site_origin()));

    let stores = stores::cards();
    let guides: Vec<_> = GUIDES.iter().map(|guide| guide.card()).collect();

    inertia::render("About", props! { stores, guides })
}

fn structured_data(origin: &str) -> Head {
    let name = laravel::config().app.name.clone();
    let page = format!("{origin}{PATH}");

    Head::new()
        .exact_title(TITLE)
        .description(DESCRIPTION)
        .canonical_url(&page)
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
                .set("mainEntity", home::organization(origin)),
        )
        .schema(
            Breadcrumbs::new()
                .item(&name, format!("{origin}/"))
                .item("Tentang kami", &page),
        )
}
