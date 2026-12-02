use laravel::head::schema::{Organization, Thing, WebSite};
use laravel::head::{self, Head};
use laravel::inertia::{self, Page};
use serde_json::json;

use crate::http::site_origin;

const INSTAGRAM: &str = "https://www.instagram.com/enscollections/";
const THREADS: &str = "https://www.threads.com/@enscollections";

struct Showroom {
    slug: &'static str,
    name: &'static str,
    street: &'static str,
    city: &'static str,
    telephone: &'static str,
}

/// Only facts the owner has confirmed. Opening hours, postal codes and coordinates are still
/// unconfirmed, so they stay out of the structured data until they are.
const SHOWROOMS: [Showroom; 3] = [
    Showroom {
        slug: "karanggetas",
        name: "Karanggetas",
        street: "Jl. Karanggetas No. 216, Pekalipan",
        city: "Cirebon",
        telephone: "+6285724534336",
    },
    Showroom {
        slug: "csb-mall",
        name: "CSB Mall",
        street: "Cirebon Super Block, lantai LG, Kesambi",
        city: "Cirebon",
        telephone: "+628112436363",
    },
    Showroom {
        slug: "paris-van-java",
        name: "Paris Van Java",
        street: "Paris Van Java, RLB II, Sukajadi",
        city: "Bandung",
        telephone: "+6287809560536",
    },
];

pub async fn show() -> Page {
    head::merge(structured_data(&site_origin()));

    inertia::render("Home", ())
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
                        "telephone": "+6285218396422",
                        "availableLanguage": "id",
                    }),
                ),
        );

    // Each store points at its own card on the page (id="showroom-<slug>" in Home.tsx). The brand's
    // Instagram and Threads stay on the Organization; a store gets its own sameAs once it has a Google profile.
    for showroom in &SHOWROOMS {
        let anchor = url(&format!("/#showroom-{}", showroom.slug));
        head = head.schema(
            Thing::new("JewelryStore")
                .set("@id", &anchor)
                .set("name", format!("{name} {}", showroom.name))
                .set("url", &anchor)
                .set("telephone", showroom.telephone)
                .set(
                    "address",
                    json!({
                        "@type": "PostalAddress",
                        "streetAddress": showroom.street,
                        "addressLocality": showroom.city,
                        "addressRegion": "Jawa Barat",
                        "addressCountry": "ID",
                    }),
                )
                .set("parentOrganization", json!({ "@id": organization_id })),
        );
    }

    head
}
