use laravel::head::schema::{Organization, WebSite};
use laravel::head::{self, Head, Meta};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::http::handlers::stores::{STORES, Store};
use crate::http::site_origin;

const INSTAGRAM: &str = "https://www.instagram.com/enscollections/";
const THREADS: &str = "https://www.threads.com/@enscollections";

/// A seasonal look the owner can preview with `/?tema=natal` before deciding to run it. Each one
/// matches a module in resources/js/seasons; anything else in `tema` is ignored and the page stays as it is.
#[derive(Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Season {
    Natal,
    Imlek,
    Lebaran,
    Valentine,
}

#[laravel::query]
pub struct HomeQuery {
    tema: Option<Season>,
}

pub async fn show(Query(query): Query<HomeQuery>) -> Page {
    head::merge(structured_data(&site_origin()));

    let stores: Vec<_> = STORES.iter().map(Store::card).collect();

    inertia::render(
        "Home",
        props! {
            stores,
            if let Some(season) = query.tema {
                season => season,
                today => jakarta_today(),
            }
        },
    )
}

/// Today's date in the showrooms' timezone ("2026-12-03"). A season counts down to its day from this,
/// so the server render and the browser agree on the number whatever the visitor's own clock says.
fn jakarta_today() -> String {
    let now = laravel::now();

    now.in_tz("Asia/Jakarta").unwrap_or(now).date().to_string()
}

/// Absolute URLs from `APP_URL`, so `@id`s match the canonical links on the production host.
fn structured_data(origin: &str) -> Head {
    let name = laravel::config().app.name.clone();
    let url = |path: &str| format!("{origin}{path}");
    let home = url("/");
    let organization_id = url("/#organization");

    // Each store's JewelryStore node lives on its own page (src/http/handlers/stores.rs), under that page's URL.
    let stores: Vec<_> = STORES
        .iter()
        .map(|store| json!({ "@id": url(&store.path()) }))
        .collect();

    // The hero photo comes from Unsplash, so open that connection while the HTML is still arriving.
    Head::new()
        .meta_tag(Meta::property("og:url", &home))
        .preconnect("https://images.unsplash.com")
        .schema(
            WebSite::new()
                .name(&name)
                .url(&home)
                .set("@id", url("/#website"))
                .set("inLanguage", "id")
                .set("publisher", json!({ "@id": organization_id })),
        )
        .schema(
            Organization::new()
                .name(&name)
                .url(&home)
                .logo(url("/ens/logo-alt.png"))
                .same_as([INSTAGRAM, THREADS])
                .set("@id", &organization_id)
                .set("location", stores)
                .set(
                    "description",
                    "Toko emas dan berlian di Cirebon dan Bandung: cincin lamaran, cincin nikah, \
                     perhiasan berlian, dan emas En's Gold.",
                )
                .set(
                    "contactPoint",
                    json!({
                        "@type": "ContactPoint",
                        "contactType": "customer service",
                        "telephone": "+6285724534336",
                        "availableLanguage": "id",
                    }),
                ),
        )
}
