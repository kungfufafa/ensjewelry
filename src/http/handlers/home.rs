use laravel::head::schema::{Organization, Thing, WebSite};
use laravel::head::{self, Head, Meta};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::http::handlers::stores::{STORES, Store};
use crate::http::site_origin;

const INSTAGRAM: &str = "https://www.instagram.com/enscollections/";
const THREADS: &str = "https://www.threads.com/@enscollections";

pub const DESCRIPTION: &str = "Toko emas dan berlian di Cirebon dan Bandung: cincin lamaran, cincin nikah, \
                               perhiasan berlian, dan emas En's Gold.";

/// Spellings of the name that local press and old directories use, so search engines and AI answers
/// tie them to this business.
const ALTERNATE_NAMES: [&str; 2] = ["En's Collection", "Ens Collections"];

/// A question on the home page and in its FAQPage schema.
#[derive(Serialize)]
pub struct Faq {
    pub question: &'static str,
    pub answer: &'static str,
}

/// Every answer repeats a fact the page already states; add a question only when its answer is confirmed too.
pub const FAQS: [Faq; 7] = [
    Faq {
        question: "Apakah resize perhiasan gratis?",
        answer: "Ya. Resize gratis untuk semua perhiasan En's Collections.",
    },
    Faq {
        question: "Berapa lama perhiasan bisa dicuci gratis?",
        answer: "Selamanya. Bawa perhiasan dari En's Collections ke store kapan saja untuk dicuci gratis.",
    },
    Faq {
        question: "Apa saja yang gratis saat membeli cincin nikah?",
        answer: "Grafir nama dan box eksklusif gratis untuk setiap cincin nikah, ditambah resize dan cuci gratis \
                 selamanya.",
    },
    Faq {
        question: "Cincin nikah tersedia dalam bahan apa saja?",
        answer: "Emas dan silver dengan mata berlian, atau palladium tanpa berlian.",
    },
    Faq {
        question: "Apa keuntungan menabung emas di En's Gold?",
        answer: "Tanpa ongkos pembuatan, tidak ada potongan di awal, dan bisa dijual kembali dengan harga pasar.",
    },
    Faq {
        question: "Jam berapa store En's Collections buka?",
        answer: "Karanggetas Cirebon buka Senin–Sabtu 09.00–16.45 WIB dan tutup hari Minggu. CSB Mall Cirebon dan \
                 Paris Van Java (PVJ) Bandung buka setiap hari 10.00–22.00 WIB.",
    },
    Faq {
        question: "Bagaimana cara tanya model atau harga cincin lamaran dan cincin nikah?",
        answer: "Chat lewat WhatsApp. Sebutkan store terdekat dan ukuran jari, atau datang langsung ke store untuk \
                 mencoba cincinnya.",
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

    let stores: Vec<_> = STORES.iter().map(Store::card).collect();

    inertia::render(
        "Home",
        props! {
            stores,
            faqs => FAQS,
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
                .set("alternateName", ALTERNATE_NAMES)
                .set("location", stores)
                .set("areaServed", areas_served())
                .set("description", DESCRIPTION)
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
        .schema(
            Thing::new("FAQPage")
                .set("@id", url("/#faq"))
                .set("inLanguage", "id")
                .set("mainEntity", FAQS.iter().map(Faq::schema).collect::<Vec<_>>()),
        )
}

/// The cities the stores are in, each once, in the order of the stores.
fn areas_served() -> Vec<serde_json::Value> {
    let mut cities: Vec<&str> = Vec::new();
    for store in &STORES {
        if !cities.contains(&store.city()) {
            cities.push(store.city());
        }
    }

    cities
        .into_iter()
        .map(|city| json!({ "@type": "City", "name": city }))
        .collect()
}

impl Faq {
    fn schema(&self) -> serde_json::Value {
        json!({
            "@type": "Question",
            "name": self.question,
            "acceptedAnswer": { "@type": "Answer", "text": self.answer },
        })
    }
}
