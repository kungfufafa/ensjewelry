use laravel::auth::Auth;
use laravel::head::schema::{Organization, Thing, WebSite};
use laravel::head::{self, Head, Meta};
use laravel::inertia::{self, props};
use laravel::prelude::*;
use serde::Serialize;
use serde_json::json;

use crate::http::handlers::news::ArticleCard;
use crate::http::handlers::stores::{self, STORES};
use crate::http::site_origin;
use crate::models::{Article, Permission, SeasonLook, SeasonTheme, User, jakarta_today};

const INSTAGRAM: &str = "https://www.instagram.com/enscollections/";
const THREADS: &str = "https://www.threads.com/@enscollections";
const LOGO_PATH: &str = "/ens/logo-alt.png";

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

/// `/?tema=<id>` shows a theme, scheduled or not, to the people who run them. For anyone else it is ignored.
#[laravel::query]
pub struct HomeQuery {
    tema: Option<i64>,
}

/// The theme the page wears, without the schedule: visitors get the look, not the plan.
#[derive(Serialize)]
struct SeasonOnPage {
    look: SeasonLook,
    name: String,
    banner: Option<Banner>,
    /// Only the signed-in manager looking at it sees this theme; the site shows something else today.
    preview: bool,
}

/// The line above the menu. `path` is the post it links to, once that post is out; without one the page offers
/// a WhatsApp chat instead.
#[derive(Serialize)]
struct Banner {
    text: String,
    path: Option<String>,
}

impl SeasonOnPage {
    async fn new(theme: SeasonTheme, preview: bool) -> laravel::Result<Self> {
        let banner = match theme.banner_text {
            Some(text) => Some(Banner {
                text,
                path: if preview {
                    preview_post_path(theme.banner_article_id).await?
                } else {
                    live_post_path(theme.banner_article_id).await?
                },
            }),
            None => None,
        };

        Ok(Self {
            look: theme.look,
            name: theme.name,
            banner,
            preview,
        })
    }
}

async fn live_post_path(id: Option<i64>) -> laravel::Result<Option<String>> {
    let Some(id) = id else {
        return Ok(None);
    };

    Ok(Article::query()
        .filter(Article::id.eq(id))
        .filter(Article::live())
        .first()
        .await?
        .map(|article| article.path()))
}

async fn preview_post_path(id: Option<i64>) -> laravel::Result<Option<String>> {
    let Some(id) = id else {
        return Ok(None);
    };

    Ok(Article::find(id).await?.map(|article| {
        if article.is_live() {
            article.path()
        } else {
            article.preview_path()
        }
    }))
}

async fn previewed(auth: &Auth<User>, id: i64) -> laravel::Result<Option<SeasonTheme>> {
    let allowed = auth
        .user()
        .await?
        .is_some_and(|user| user.can_access(Permission::SeasonsManage));
    if !allowed {
        return Ok(None);
    }

    SeasonTheme::find(id).await
}

const LATEST_NEWS: u64 = 3;

pub async fn show(auth: Auth<User>, Query(query): Query<HomeQuery>) -> laravel::Result<Response> {
    head::merge(structured_data(&site_origin()));

    let preview = match query.tema {
        Some(id) => previewed(&auth, id).await?,
        None => None,
    };
    let live = SeasonTheme::live_on(jakarta_today()).await?;
    let worn = match preview {
        Some(theme) => {
            let unseen = live.is_none_or(|live| live.id != theme.id);
            Some((theme, unseen))
        }
        None => live.map(|theme| (theme, false)),
    };
    let preview_active = worn.as_ref().is_some_and(|(_, preview)| *preview);
    let season = match worn {
        Some((theme, preview)) => Some(SeasonOnPage::new(theme, preview).await?),
        None => None,
    };
    let stores = stores::cards();
    let mut news = Vec::new();
    for article in Article::query()
        .with(Article::category)
        .filter(Article::live())
        .order_by(Article::published_at.desc())
        .order_by(Article::id.desc())
        .limit(LATEST_NEWS)
        .get()
        .await?
    {
        news.push(ArticleCard::from_article(&article).await?);
    }

    let mut response = inertia::render(
        "Home",
        props! {
            stores,
            news,
            reasons => REASONS,
            faqs => FAQS,
            if let Some(season) = season {
                season => season,
            }
        },
    )
    .into_response();

    if preview_active {
        response = response
            .with_header("cache-control", "private, no-store")
            .with_header("x-robots-tag", "noindex, nofollow");
    }

    Ok(response)
}

/// Absolute URLs from `APP_URL`, so `@id`s match the canonical links on the production host.
fn structured_data(origin: &str) -> Head {
    let name = laravel::config().app.name.clone();
    let url = |path: &str| format!("{origin}{path}");
    let home = url("/");
    let organization_id = url("/#organization");
    let website_id = url("/#website");

    // Each store's JewelryStore node lives on its own page (src/http/handlers/stores.rs), under that page's URL.
    let stores: Vec<_> = STORES
        .iter()
        .map(|store| json!({ "@id": url(&store.path()) }))
        .collect();

    Head::new()
        .canonical_url(&home)
        .meta_tag(Meta::property("og:url", &home))
        .schema(
            WebSite::new()
                .name(&name)
                .url(&home)
                .set("@id", &website_id)
                .set("inLanguage", "id")
                .set("publisher", json!({ "@id": organization_id })),
        )
        .schema(
            Organization::new()
                .name(&name)
                .url(&home)
                .logo(url(LOGO_PATH))
                .same_as([INSTAGRAM, THREADS])
                .set("@id", &organization_id)
                .set("image", url("/ens/share-card.jpg"))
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
                        "url": "https://wa.me/6285724534336",
                        "areaServed": "ID",
                        "availableLanguage": "id",
                    }),
                ),
        )
        .schema(
            Thing::new("FAQPage")
                .set("@id", url("/#faq"))
                .set("url", &home)
                .set("isPartOf", json!({ "@id": website_id }))
                .set("inLanguage", "id")
                .set("mainEntity", FAQS.iter().map(Faq::schema).collect::<Vec<_>>()),
        )
}

/// The organization as another page names it, such as a post's author or a store's parent. Search engines don't
/// follow an `@id` to the home page, so its name, URL and logo go along.
pub fn organization(origin: &str) -> serde_json::Value {
    json!({
        "@type": "Organization",
        "@id": format!("{origin}/#organization"),
        "name": laravel::config().app.name,
        "url": format!("{origin}/"),
        "logo": format!("{origin}{LOGO_PATH}"),
    })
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
