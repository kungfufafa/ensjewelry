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
                               perhiasan berlian alami bersertifikat GIA, desain custom D'Yours, dan emas \
                               En's Gold.";

/// Spellings of the name that local press and old directories use, so search engines and AI answers
/// tie them to this business.
const ALTERNATE_NAMES: [&str; 2] = ["En's Collection", "Ens Collections"];

/// A question on the home page and in its FAQPage schema.
#[derive(Serialize)]
pub struct Faq {
    pub question: &'static str,
    pub answer: &'static str,
}

/// One of the seven reasons to shop at En's Collections, shared by the home page and llms.txt.
#[derive(Serialize)]
pub struct Reason {
    pub title: &'static str,
    pub body: &'static str,
}

pub const REASONS: [Reason; 7] = [
    Reason {
        title: "Berpengalaman sejak dulu, kini, dan nanti",
        body: "Berlian menjadi salah satu identitas utama En's Collections. Lebih dari 25 tahun kami \
               berpengalaman mewujudkan impian dan harapan pelanggan dengan kilau berlian alami berkualitas tinggi.",
    },
    Reason {
        title: "Produk terbaik dengan inovasi terbaru",
        body: "Dari waktu ke waktu, En's Collections selalu menyesuaikan minat pelanggan mengikuti perkembangan \
               tren fashion dan gaya hidup, menghadirkan pilihan desain cantik dan eksklusif yang setara standar \
               internasional.",
    },
    Reason {
        title: "Jaminan produk dan layanan bermutu",
        body: "Seluruh perhiasan berlian di En's Collections terjamin berat, mutu, dan kondisinya. Tersedia pula \
               sertifikat GIA sebagai jaminan kualitas berlian, serta service seumur hidup (resize dan cuci gratis \
               selamanya) dengan purna jual yang jelas.",
    },
    Reason {
        title: "D'Yours (Design Your Own Style)",
        body: "Keputusan pelanggan adalah prioritas utama kami. Melalui program custom D'Yours, Anda bebas \
               menuangkan ide, memilih desain perhiasan sesuai selera, dan berkonsultasi langsung dengan jewellery \
               consultant mengenai model serta budget yang diinginkan.",
    },
    Reason {
        title: "Program dan promosi menarik",
        body: "En's Collections menghadirkan berbagai program dan promosi menarik untuk kepuasan pelanggan, mulai \
               dari promo mingguan, bulanan, hingga kejutan lainnya yang selalu dinantikan.",
    },
    Reason {
        title: "Diamond Jewellery Showroom",
        body: "Setiap pelanggan dapat melihat perhiasan berlian secara jelas, mudah, transparan, dan nyaman. Diamond \
               jewellery showroom pada toko offline kami di Cirebon dan Bandung dirancang khusus untuk pengalaman \
               berbelanja yang berkesan.",
    },
    Reason {
        title: "Kemudahan berbelanja dengan Online Shopping",
        body: "Memilih perhiasan kini tidak hanya dilakukan di toko offline, tetapi juga melalui online shopping. \
               Jelajahi pilihan koleksi di website dan Instagram En's Collections, lalu diskusikan model, ukuran, \
               dan pemesanan secara online bersama jewellery consultant kami lewat WhatsApp.",
    },
];

/// Every answer repeats a fact the page already states; add a question only when its answer is confirmed too.
pub const FAQS: [Faq; 10] = [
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
    Faq {
        question: "Apakah berlian di En's Collections dilengkapi sertifikat GIA?",
        answer: "Ya. Perhiasan berlian alami di En's Collections terjamin berat, mutu, dan kondisinya, serta tersedia \
                 sertifikat GIA sebagai jaminan kualitas berlian, ditambah service seumur hidup dan purna jual yang \
                 jelas.",
    },
    Faq {
        question: "Apakah bisa pesan desain perhiasan custom di En's Collections?",
        answer: "Bisa. Melalui program D'Yours (Design Your Own Style), Anda dapat memilih desain perhiasan sesuai \
                 selera dan berkonsultasi dengan jewellery consultant mengenai model serta budget yang diinginkan.",
    },
    Faq {
        question: "Apakah bisa berbelanja atau konsultasi secara online?",
        answer: "Bisa. Selain berkunjung ke diamond jewellery showroom di Cirebon dan Bandung, Anda dapat melihat \
                 pilihan koleksi di website lalu berkonsultasi dan berbelanja secara online bersama jewellery \
                 consultant kami lewat WhatsApp.",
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
            reasons => REASONS,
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

    Head::new()
        .meta_tag(Meta::property("og:url", &home))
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
                .set(
                    "knowsAbout",
                    [
                        "Berlian alami",
                        "Perhiasan berlian bersertifikat GIA",
                        "Cincin lamaran",
                        "Cincin nikah",
                        "Desain perhiasan custom (D'Yours)",
                        "Emas tabungan En's Gold",
                    ],
                )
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
