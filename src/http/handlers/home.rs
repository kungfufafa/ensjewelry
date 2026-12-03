use laravel::head::schema::{Organization, Thing, WebSite};
use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::http::site_origin;

const INSTAGRAM: &str = "https://www.instagram.com/enscollections/";
const THREADS: &str = "https://www.threads.com/@enscollections";

struct Store {
    slug: &'static str,
    name: &'static str,
    street: &'static str,
    city: &'static str,
    telephone: &'static str,
    hours: &'static [Opening],
}

/// Days a store keeps the same hours. Days left out of every entry are days the store is closed.
struct Opening {
    days: &'static [&'static str],
    opens: &'static str,
    closes: &'static str,
}

/// Only facts the owner has confirmed. Postal codes and coordinates are still unconfirmed, so they
/// stay out of the structured data until they are.
const EVERY_DAY_IN_THE_MALL: Opening = Opening {
    days: &[
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
    ],
    opens: "10:00",
    closes: "22:00",
};

const STORES: [Store; 3] = [
    Store {
        slug: "karanggetas",
        name: "Karanggetas",
        street: "Jl. Karanggetas No. 216, Pekalipan",
        city: "Cirebon",
        telephone: "+6285724534336",
        hours: &[Opening {
            days: &["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
            opens: "09:00",
            closes: "16:45",
        }],
    },
    Store {
        slug: "csb-mall",
        name: "CSB Mall",
        street: "Cirebon Super Block, lantai LG, Kesambi",
        city: "Cirebon",
        telephone: "+628112436363",
        hours: &[EVERY_DAY_IN_THE_MALL],
    },
    Store {
        slug: "paris-van-java",
        name: "Paris Van Java",
        street: "Paris Van Java, RLB II, Sukajadi",
        city: "Bandung",
        telephone: "+6287809560536",
        hours: &[EVERY_DAY_IN_THE_MALL],
    },
];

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

    inertia::render(
        "Home",
        props! {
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

    let mut head = Head::new()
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
        );

    // Each store points at its own card on the page (id="showroom-<slug>" in Home.tsx). The brand's
    // Instagram and Threads stay on the Organization; a store gets its own sameAs once it has a Google profile.
    for store in &STORES {
        let anchor = url(&format!("/#showroom-{}", store.slug));
        let mut thing = Thing::new("JewelryStore")
            .set("@id", &anchor)
            .set("name", format!("{name} {}", store.name))
            .set("url", &anchor)
            .set("telephone", store.telephone)
            .set(
                "address",
                json!({
                    "@type": "PostalAddress",
                    "streetAddress": store.street,
                    "addressLocality": store.city,
                    "addressRegion": "Jawa Barat",
                    "addressCountry": "ID",
                }),
            )
            .set("parentOrganization", json!({ "@id": organization_id }));
        if !store.hours.is_empty() {
            let hours: Vec<_> = store
                .hours
                .iter()
                .map(|opening| {
                    json!({
                        "@type": "OpeningHoursSpecification",
                        "dayOfWeek": opening.days,
                        "opens": opening.opens,
                        "closes": opening.closes,
                    })
                })
                .collect();
            thing = thing.set("openingHoursSpecification", hours);
        }
        head = head.schema(thing);
    }

    head
}
