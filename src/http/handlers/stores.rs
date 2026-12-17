use laravel::head::schema::{Breadcrumbs, Thing};
use laravel::head::{self, Head, Meta};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::Serialize;
use serde_json::json;

use crate::http::handlers::home;
use crate::http::site_origin;

/// Only facts the owner has confirmed or published on the stores' own Google Maps listings.
pub struct Store {
    pub slug: &'static str,
    name: &'static str,
    /// Shown before the city on the home page's card, such as "Store pusat".
    tag: Option<&'static str>,
    street: &'static str,
    district: &'static str,
    city: &'static str,
    postal_code: &'static str,
    /// Where the store's Google Business Profile pins it.
    latitude: f64,
    longitude: f64,
    /// The store's Google Maps listing, by its customer id.
    maps_cid: &'static str,
    /// Shopping centre name when inside a mall.
    mall: Option<&'static str>,
    /// Also the store's WhatsApp number.
    telephone: &'static str,
    hours: &'static [Opening],
    title: &'static str,
    heading: &'static str,
    description: &'static str,
    /// The store's own photograph under `public/`, the one its page shows (`storePhotos` in
    /// resources/js/lib/stores.ts). A store still waiting for one shows a stand-in there, which is not a picture of
    /// the store, so its JSON-LD names no image.
    photo: Option<&'static str>,
}

/// Days a store keeps the same hours. Days left out of every entry are days the store is closed.
struct Opening {
    days: &'static [Day],
    opens: &'static str,
    closes: &'static str,
}

#[derive(Clone, Copy, PartialEq)]
enum Day {
    Monday,
    Tuesday,
    Wednesday,
    Thursday,
    Friday,
    Saturday,
    Sunday,
}

const WEEK: [Day; 7] = [
    Day::Monday,
    Day::Tuesday,
    Day::Wednesday,
    Day::Thursday,
    Day::Friday,
    Day::Saturday,
    Day::Sunday,
];

const EVERY_DAY_IN_THE_MALL: Opening = Opening {
    days: &WEEK,
    opens: "10:00",
    closes: "22:00",
};

/// Every store as the pages show it: the home page's list and the footer's address and opening hours.
pub fn cards() -> Vec<StoreCard> {
    STORES.iter().map(Store::card).collect()
}

/// What the menu shows of a store: its name, under its city.
#[derive(Serialize)]
pub struct StoreLink {
    slug: &'static str,
    name: &'static str,
    city: &'static str,
}

pub fn links() -> Vec<StoreLink> {
    STORES
        .iter()
        .map(|store| StoreLink {
            slug: store.slug,
            name: store.name,
            city: store.city,
        })
        .collect()
}

pub const STORES: [Store; 3] = [
    Store {
        slug: "karanggetas",
        name: "Karanggetas",
        tag: Some("Store pusat"),
        street: "Jl. Karanggetas No. 216",
        district: "Pekalipan",
        city: "Cirebon",
        postal_code: "45118",
        latitude: -6.7193724,
        longitude: 108.5654216,
        maps_cid: "3461222034995375058",
        mall: None,
        telephone: "+6285724534336",
        hours: &[Opening {
            days: &[
                Day::Monday,
                Day::Tuesday,
                Day::Wednesday,
                Day::Thursday,
                Day::Friday,
                Day::Saturday,
            ],
            opens: "09:00",
            closes: "16:45",
        }],
        title: "Toko emas dan berlian Karanggetas Cirebon · En's Collections",
        heading: "Toko emas dan berlian Karanggetas Cirebon",
        description: "Store pusat En's Collections di Jl. Karanggetas No. 216, Cirebon: cincin lamaran, cincin \
                      nikah, berlian, dan emas En's Gold. Buka Senin–Sabtu 09.00–16.45 WIB.",
        photo: Some("/ens/photos/store-karanggetas.webp"),
    },
    Store {
        slug: "csb-mall",
        name: "CSB Mall",
        tag: None,
        street: "Cirebon Super Block, lantai LG",
        district: "Kesambi",
        city: "Cirebon",
        postal_code: "45131",
        latitude: -6.7182363,
        longitude: 108.5499051,
        maps_cid: "14347032590424828644",
        mall: Some("Cirebon Super Block (CSB Mall)"),
        telephone: "+628112436363",
        hours: &[EVERY_DAY_IN_THE_MALL],
        title: "En's Collections CSB Mall Cirebon: toko emas dan berlian",
        heading: "En's Collections CSB Mall Cirebon",
        description: "En's Collections di Cirebon Super Block (CSB Mall) lantai LG: cincin lamaran, cincin \
                      nikah, berlian, dan emas En's Gold. Buka setiap hari 10.00–22.00 WIB.",
        photo: Some("/ens/photos/store-csb-mall.webp"),
    },
    Store {
        slug: "paris-van-java",
        name: "Paris Van Java",
        tag: Some("PVJ"),
        street: "Paris Van Java, RLB II",
        district: "Sukajadi",
        city: "Bandung",
        postal_code: "40162",
        latitude: -6.8892689,
        longitude: 107.5957655,
        maps_cid: "17033463332381620021",
        mall: Some("Paris Van Java (PVJ)"),
        telephone: "+6287809560536",
        hours: &[EVERY_DAY_IN_THE_MALL],
        title: "En's Collections Paris Van Java Bandung: emas dan berlian",
        heading: "En's Collections Paris Van Java (PVJ) Bandung",
        description: "En's Collections di Paris Van Java (PVJ) Bandung: cincin lamaran, cincin nikah, \
                      perhiasan berlian, dan emas En's Gold. Buka setiap hari 10.00–22.00 WIB.",
        photo: None,
    },
];

/// What the pages show of a store. The home page's cards and the store's own page read the same props.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StoreCard {
    slug: &'static str,
    name: &'static str,
    tag: Option<&'static str>,
    heading: &'static str,
    street: &'static str,
    area: String,
    city: &'static str,
    postal_code: &'static str,
    maps_url: String,
    phone: &'static str,
    whatsapp: String,
    /// Days that keep the same hours together, such as "Senin–Sabtu".
    hours: Vec<OpeningDays>,
    /// Monday to Sunday, one line each.
    week: Vec<OpeningDays>,
}

#[derive(Serialize)]
struct OpeningDays {
    days: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    time: Option<String>,
}

pub async fn show(Params(slug): Params<String>) -> laravel::Result<Page> {
    let Some(store) = STORES.iter().find(|store| store.slug == slug) else {
        return Err(laravel::abort(404));
    };

    head::merge(store.head(&site_origin()));

    let store_card = store.card();
    let others: Vec<_> = STORES
        .iter()
        .filter(|other| other.slug != store.slug)
        .map(Store::card)
        .collect();

    Ok(inertia::render(
        "Store",
        props! { store => store_card, others, stores => cards() },
    ))
}

impl Store {
    pub fn path(&self) -> String {
        format!("/store/{}", self.slug)
    }

    pub fn city(&self) -> &'static str {
        self.city
    }

    pub fn card_whatsapp(&self) -> String {
        self.telephone.trim_start_matches('+').to_owned()
    }

    /// One Markdown list item for llms.txt: the store page, then its address, hours and number in words.
    pub fn llms_entry(&self, origin: &str) -> String {
        let hours: Vec<_> = self
            .grouped_hours()
            .into_iter()
            .map(|opening| match opening.time {
                Some(time) => format!("{} {time} WIB", opening.days),
                None => format!("{} tutup", opening.days),
            })
            .collect();
        let tag = self.tag.map(|tag| format!("{tag}. ")).unwrap_or_default();
        let whatsapp = self.telephone.trim_start_matches('+');

        format!(
            "- [{} {}]({origin}{}): {tag}{}, {}, {} {}. Jam buka: {}. Telepon dan WhatsApp {}. Chat WhatsApp: https://wa.me/{whatsapp}. Google Maps: {}",
            self.name,
            self.city,
            self.path(),
            self.street,
            self.district,
            self.city,
            self.postal_code,
            hours.join(", "),
            self.telephone,
            self.maps_url(),
        )
    }

    pub fn detailed_hours(&self) -> Vec<String> {
        self.week()
            .into_iter()
            .map(|opening| match opening.time {
                Some(time) => format!("{}: {time} WIB", opening.days),
                None => format!("{}: Tutup", opening.days),
            })
            .collect()
    }

    pub fn card(&self) -> StoreCard {
        StoreCard {
            slug: self.slug,
            name: self.name,
            tag: self.tag,
            heading: self.heading,
            street: self.street,
            area: format!("{}, {}", self.district, self.city),
            city: self.city,
            postal_code: self.postal_code,
            maps_url: self.maps_url(),
            phone: self.telephone,
            whatsapp: self.telephone.trim_start_matches('+').to_owned(),
            hours: self.grouped_hours(),
            week: self.week(),
        }
    }

    fn maps_url(&self) -> String {
        format!("https://maps.google.com/?cid={}", self.maps_cid)
    }

    fn opening_on(&self, day: Day) -> Option<&Opening> {
        self.hours.iter().find(|opening| opening.days.contains(&day))
    }

    fn week(&self) -> Vec<OpeningDays> {
        WEEK.iter()
            .map(|&day| OpeningDays {
                days: day.name().to_owned(),
                time: self.opening_on(day).map(Opening::time),
            })
            .collect()
    }

    /// Runs of days with the same hours: "Setiap hari" for the whole week, else "Senin–Sabtu" and "Minggu".
    fn grouped_hours(&self) -> Vec<OpeningDays> {
        let mut runs: Vec<(Day, Day, Option<String>)> = Vec::new();
        for &day in &WEEK {
            let time = self.opening_on(day).map(Opening::time);
            match runs.last_mut() {
                Some((_, last, run_time)) if *run_time == time => *last = day,
                _ => runs.push((day, day, time)),
            }
        }

        runs.into_iter()
            .map(|(first, last, time)| {
                let days = match (first, last) {
                    (Day::Monday, Day::Sunday) => "Setiap hari".to_owned(),
                    _ if first == last => first.name().to_owned(),
                    _ => format!("{}–{}", first.name(), last.name()),
                };
                OpeningDays { days, time }
            })
            .collect()
    }

    /// Title, description and the store's JSON-LD, with absolute URLs from `APP_URL` so they match the canonical link.
    fn head(&self, origin: &str) -> Head {
        let name = laravel::config().app.name.clone();
        let page = format!("{origin}{}", self.path());
        let maps = self.maps_url();
        let hours: Vec<_> = self
            .hours
            .iter()
            .map(|opening| {
                json!({
                    "@type": "OpeningHoursSpecification",
                    "dayOfWeek": opening.days.iter().map(|day| day.schema_name()).collect::<Vec<_>>(),
                    "opens": opening.opens,
                    "closes": opening.closes,
                })
            })
            .collect();

        let mut store = Thing::new("JewelryStore")
            .set("@id", &page)
            .set("name", format!("{name} {}", self.name))
            .set("description", self.description)
            .set("url", &page)
            .set("telephone", self.telephone)
            .set("currenciesAccepted", "IDR")
            .set("areaServed", json!({ "@type": "City", "name": self.city }))
            .set(
                "contactPoint",
                json!({
                    "@type": "ContactPoint",
                    "contactType": "customer service",
                    "telephone": self.telephone,
                    "url": format!("https://wa.me/{}", self.telephone.trim_start_matches('+')),
                    "availableLanguage": "id",
                }),
            )
            .set(
                "address",
                json!({
                    "@type": "PostalAddress",
                    "streetAddress": format!("{}, {}", self.street, self.district),
                    "addressLocality": self.city,
                    "addressRegion": "Jawa Barat",
                    "postalCode": self.postal_code,
                    "addressCountry": "ID",
                }),
            )
            .set(
                "geo",
                json!({
                    "@type": "GeoCoordinates",
                    "latitude": self.latitude,
                    "longitude": self.longitude,
                }),
            )
            .set("hasMap", &maps)
            .set("sameAs", [&maps])
            .set("openingHoursSpecification", hours)
            .set("parentOrganization", home::organization(origin));
        if let Some(mall) = self.mall {
            store = store.set("containedInPlace", json!({ "@type": "ShoppingCenter", "name": mall }));
        }
        if let Some(photo) = self.photo {
            store = store.set("image", format!("{origin}{photo}"));
        }

        Head::new()
            .exact_title(self.title)
            .description(self.description)
            .canonical_url(&page)
            .meta_tag(Meta::property("og:url", &page))
            .schema(store)
            .schema(
                Breadcrumbs::new()
                    .item(&name, format!("{origin}/"))
                    .item("Store", format!("{origin}/#showroom-{}", self.slug))
                    .item(self.name, &page),
            )
    }
}

impl Opening {
    fn time(&self) -> String {
        format!("{}–{}", self.opens.replace(':', "."), self.closes.replace(':', "."))
    }
}

impl Day {
    fn name(self) -> &'static str {
        match self {
            Day::Monday => "Senin",
            Day::Tuesday => "Selasa",
            Day::Wednesday => "Rabu",
            Day::Thursday => "Kamis",
            Day::Friday => "Jumat",
            Day::Saturday => "Sabtu",
            Day::Sunday => "Minggu",
        }
    }

    fn schema_name(self) -> &'static str {
        match self {
            Day::Monday => "Monday",
            Day::Tuesday => "Tuesday",
            Day::Wednesday => "Wednesday",
            Day::Thursday => "Thursday",
            Day::Friday => "Friday",
            Day::Saturday => "Saturday",
            Day::Sunday => "Sunday",
        }
    }
}
