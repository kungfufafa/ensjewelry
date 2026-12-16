use std::f64::consts::PI;
use std::ops::RangeInclusive;

use laravel::head::schema::{Breadcrumbs, Thing};
use laravel::head::{self, Head, Meta};
use laravel::inertia::{self, Page, props};
use serde::Serialize;
use serde_json::json;

use crate::http::handlers::stores;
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
    number: u8,
    circumference: f64,
    /// To one decimal, as a ruler reads it.
    diameter: f64,
}

/// The size finder and the chart it reads from, smallest size first. The page works a measurement out in the
/// browser, so nothing a visitor measures is sent here.
pub async fn index() -> Page {
    head::merge(structured_data(&site_origin()));

    inertia::render("RingSizes", props! { sizes => chart(), stores => stores::cards() })
}

fn chart() -> Vec<RingSize> {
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

    Head::new()
        .exact_title(TITLE)
        .description(DESCRIPTION)
        .meta_tag(Meta::property("og:url", &page))
        .schema(
            Thing::new("WebPage")
                .set("@id", &page)
                .set("url", &page)
                .set("name", "Cek ukuran cincin dari rumah")
                .set("description", DESCRIPTION)
                .set("inLanguage", "id")
                .set("isPartOf", json!({ "@id": format!("{origin}/#website") }))
                .set("publisher", json!({ "@id": format!("{origin}/#organization") })),
        )
        .schema(
            Breadcrumbs::new()
                .item(&name, format!("{origin}/"))
                .item("Ukuran cincin", &page),
        )
}
