use std::f64::consts::PI;
use std::ops::RangeInclusive;

use laravel::head::schema::{Breadcrumbs, Thing};
use laravel::head::{self, Head, Meta};
use laravel::inertia::{self, Page, props};
use serde::Serialize;
use serde_json::json;

use crate::http::handlers::{home, stores};
use crate::http::site_origin;

pub const PATH: &str = "/ukuran-cincin";

const TITLE: &str = "Cek ukuran cincin dari rumah · En's Collections";

pub const DESCRIPTION: &str = "Cek ukuran cincin dari rumah: ukur cincin yang sudah pas langsung di layar HP, atau \
                               ukur keliling jari dengan kertas. Dilengkapi tabel ukuran cincin dalam milimeter.";

/// Provisional until the owner's own chart is in: the numbering common among Indonesian jewellers, where a size
/// is the ring's inner circumference in millimetres less this offset.
const NUMBERS: RangeInclusive<u8> = 4..=30;
const CIRCUMFERENCE_OFFSET: f64 = 40.0;

/// One size of the chart, with the inside measurements of a ring of that size in millimetres.
#[derive(Serialize)]
pub struct RingSize {
    pub number: u8,
    pub circumference: f64,
    /// To one decimal, as a ruler reads it.
    pub diameter: f64,
}

/// The size finder and the chart it reads from, smallest size first. The page works a measurement out in the
/// browser, so nothing a visitor measures is sent here.
pub async fn index() -> Page {
    head::merge(structured_data(&site_origin()));

    inertia::render("RingSizes", props! { sizes => chart(), stores => stores::cards() })
}

pub fn chart() -> Vec<RingSize> {
    NUMBERS
        .map(|number| {
            let circumference = f64::from(number) + CIRCUMFERENCE_OFFSET;

            RingSize {
                number,
                circumference,
                diameter: (circumference / PI * 10.0).round() / 10.0,
            }
        })
        .collect()
}

fn structured_data(origin: &str) -> Head {
    let name = laravel::config().app.name.clone();
    let page = format!("{origin}{PATH}");
    let photo = format!("{origin}/ens/photos/wedding-bands.webp");
    let organization = home::organization(origin);

    Head::new()
        .exact_title(TITLE)
        .description(DESCRIPTION)
        .canonical_url(&page)
        .meta_tag(Meta::property("og:url", &page))
        .schema(
            Thing::new("WebPage")
                .set("@id", &page)
                .set("url", &page)
                .set("name", "Cek ukuran cincin dari rumah")
                .set("description", DESCRIPTION)
                .set("inLanguage", "id")
                .set("primaryImageOfPage", &photo)
                .set("isPartOf", json!({ "@id": format!("{origin}/#website") }))
                .set("publisher", organization.clone()),
        )
        .schema(
            Thing::new("WebApplication")
                .set("@id", format!("{page}#tool"))
                .set("name", "Alat Cek Ukuran Cincin En's Collections")
                .set("description", DESCRIPTION)
                .set("url", &page)
                .set("applicationCategory", "UtilitiesApplication")
                .set("operatingSystem", "Any")
                .set("inLanguage", "id")
                .set("isAccessibleForFree", true)
                .set("image", &photo)
                .set(
                    "offers",
                    json!({ "@type": "Offer", "price": "0", "priceCurrency": "IDR" }),
                )
                .set("publisher", organization)
                .set(
                    "featureList",
                    [
                        "Ukur diameter dalam cincin langsung di layar dengan kalibrasi kartu ATM, KTP, atau penggaris",
                        "Hitung perkiraan ukuran cincin dari keliling jari menggunakan kertas dalam milimeter",
                        "Tabel ukuran cincin Indonesia 4 sampai 30 lengkap dengan keliling dan diameter dalam milimeter",
                    ],
                ),
        )
        .schema(
            Thing::new("HowTo")
                .set("@id", format!("{page}#howto"))
                .set("name", "Cara cek ukuran cincin dari rumah")
                .set("description", DESCRIPTION)
                .set("inLanguage", "id")
                .set("image", &photo)
                .set(
                    "step",
                    [
                        json!({
                            "@type": "HowToSection",
                            "name": "Punya cincin yang sudah pas",
                            "itemListElement": [
                                { "@type": "HowToStep", "position": 1, "text": "Cocokkan kotak kalibrasi di layar dengan kartu ATM, KTP, atau penggaris 3–5 cm." },
                                { "@type": "HowToStep", "position": 2, "text": "Taruh cincin yang sudah pas di atas lingkaran dan besarkan sampai celah dalamnya hilang." },
                                { "@type": "HowToStep", "position": 3, "text": "Lihat perkiraan ukuran cincin Anda (nomor 4 sampai 30) beserta keliling dalam milimeter." },
                            ],
                        }),
                        json!({
                            "@type": "HowToSection",
                            "name": "Belum punya cincin: ukur jari dengan kertas",
                            "itemListElement": [
                                { "@type": "HowToStep", "position": 1, "text": "Lilitkan potongan kertas di pangkal jari yang akan memakai cincin." },
                                { "@type": "HowToStep", "position": 2, "text": "Tandai titik pertemuan ujung kertas dengan pulpen." },
                                { "@type": "HowToStep", "position": 3, "text": "Ukur panjang kertas dengan penggaris dalam milimeter lalu masukkan ke kalkulator." },
                            ],
                        }),
                    ],
                ),
        )
        .schema(
            Breadcrumbs::new()
                .item(&name, format!("{origin}/"))
                .item("Ukuran cincin", &page),
        )
}
