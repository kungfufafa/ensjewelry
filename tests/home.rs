use app::models::{SeasonLook, SeasonTheme, jakarta_today};
use laravel::model::update;
use laravel::testing::prelude::*;
use laravel::url;

#[laravel::test]
async fn the_home_page_renders(app: Application) {
    app.get("/").await.assert_inertia().component("Home");
}

#[laravel::test]
async fn a_page_that_sends_no_guides_of_its_own_still_carries_the_menus_stores_and_guides(app: Application) {
    app.get("/privasi")
        .await
        .assert_inertia()
        .component("Privacy")
        .has_count("stores", 3)
        .has_count("menu.stores", 3)
        .equals("menu.stores.0.slug", "karanggetas")
        .equals("menu.stores.0.city", "Cirebon")
        .equals("menu.stores.2.name", "Paris Van Java")
        .equals("menu.stores.2.city", "Bandung")
        .has_count("menu.guides", 3)
        .equals("menu.guides.0.slug", "cara-memilih-cincin-nikah")
        .equals("menu.guides.0.title", "Cara memilih cincin nikah")
        .equals("menu.guides.1.title", "Cara mengukur ukuran cincin di rumah");
}

#[laravel::test]
async fn the_home_page_has_search_and_share_metadata(app: Application) {
    let origin = url::to("/");

    app.get("/")
        .await
        .assert_head()
        .title("En's Collections: toko emas dan berlian di Cirebon dan Bandung")
        .meta(
            "og:description",
            "Cincin lamaran, cincin nikah, dan perhiasan berlian di Cirebon (Karanggetas, CSB Mall) dan Bandung \
             (Paris Van Java). Chat lewat WhatsApp.",
        )
        .meta("og:image", &format!("{origin}/ens/share-card.jpg"))
        .meta("og:image:width", "1200")
        .meta("og:image:height", "630")
        .link("canonical", &format!("{origin}/"))
        .has("description")
        .has("icon")
        .has("apple-touch-icon")
        .meta("robots", "max-image-preview:large");
}

#[laravel::test]
async fn the_home_page_describes_the_business_and_leaves_each_store_to_its_own_page(app: Application) {
    let origin = url::to("/");

    app.get("/")
        .await
        .assert_ok()
        .assert_see(r#""@type":"WebSite""#)
        .assert_see(r#""@type":"Organization""#)
        .assert_see(&format!(
            r#""location":[{{"@id":"{origin}/store/karanggetas"}},{{"@id":"{origin}/store/csb-mall"}},{{"@id":"{origin}/store/paris-van-java"}}]"#
        ))
        .assert_dont_see("JewelryStore")
        .assert_dont_see("aggregateRating")
        .assert_dont_see("priceRange");
}

#[laravel::test]
async fn the_home_page_gets_its_store_cards_from_the_server(app: Application) {
    app.get("/")
        .await
        .assert_inertia()
        .component("Home")
        .equals("stores.0.slug", "karanggetas")
        .equals("stores.0.tag", "Store pusat")
        .equals("stores.0.postalCode", "45118")
        .equals("stores.0.mapsUrl", "https://maps.google.com/?cid=3461222034995375058")
        .equals("stores.0.hours.0.days", "Senin–Sabtu")
        .equals("stores.0.hours.0.time", "09.00–16.45")
        .equals("stores.0.hours.1.days", "Minggu")
        .missing("stores.0.hours.1.time")
        .equals("stores.1.slug", "csb-mall")
        .equals("stores.1.hours.0.days", "Setiap hari")
        .equals("stores.2.slug", "paris-van-java")
        .equals("stores.2.tag", "PVJ")
        .has_count("stores", 3);
}

#[laravel::test]
async fn the_home_page_gets_its_faq_from_the_server(app: Application) {
    app.get("/")
        .await
        .assert_inertia()
        .component("Home")
        .equals("faqs.0.question", "Apakah resize perhiasan gratis?")
        .equals(
            "faqs.3.answer",
            "Emas dan silver dengan mata berlian, atau palladium tanpa berlian.",
        )
        .equals(
            "faqs.7.question",
            "Apakah berlian di En's Collections dilengkapi sertifikat GIA?",
        )
        .equals(
            "faqs.8.question",
            "Apakah bisa pesan desain perhiasan custom di En's Collections?",
        )
        .has_count("faqs", 10);
}

#[laravel::test]
async fn the_home_page_gets_its_seven_reasons_from_the_server(app: Application) {
    app.get("/")
        .await
        .assert_inertia()
        .component("Home")
        .equals("reasons.0.title", "Berpengalaman sejak dulu, kini, dan nanti")
        .equals("reasons.3.title", "D'Yours (Design Your Own Style)")
        .has_count("reasons", 7);

    app.get("/")
        .await
        .assert_ok()
        .assert_see("sertifikat GIA")
        .assert_dont_see("19 tahun");
}

#[laravel::test]
async fn the_home_page_publishes_its_faq_as_structured_data(app: Application) {
    let origin = url::to("/");

    app.get("/").await.assert_head().schema("FAQPage");

    app.get("/")
        .await
        .assert_ok()
        .assert_see(&format!(r#""@id":"{origin}/#faq""#))
        .assert_see(r#""@type":"Question""#)
        .assert_see(r#""name":"Apakah resize perhiasan gratis?""#)
        .assert_see(r#""text":"Emas dan silver dengan mata berlian, atau palladium tanpa berlian.""#);
}

#[laravel::test]
async fn the_business_names_its_other_spellings_and_the_cities_it_serves(app: Application) {
    app.get("/")
        .await
        .assert_ok()
        .assert_see(r#""alternateName":["En's Collection","Ens Collections"]"#)
        .assert_see(r#""areaServed":[{"@type":"City","name":"Cirebon"},{"@type":"City","name":"Bandung"}]"#)
        .assert_see("Perhiasan berlian bersertifikat GIA")
        .assert_see("Desain perhiasan custom (D'Yours)");
}

/// Themes and their previews have their own tests (tests/seasons.rs); a visitor's `tema` changes nothing.
#[laravel::test]
async fn a_visitor_cannot_ask_for_a_theme(app: Application) {
    app.get("/?tema=foo").await.assert_inertia().missing("season");
    app.get("/?tema=1").await.assert_inertia().missing("season");
    app.get("/").await.assert_inertia().missing("season");
}

/// The H1 is rendered by the React page (tests run without SSR); its markup has no season branch.
#[laravel::test]
async fn a_themed_home_page_keeps_its_metadata_and_canonical_link(app: Application) -> laravel::Result<()> {
    let origin = url::to("/");
    let today = jakarta_today();
    let mut natal = SeasonTheme::query()
        .filter(SeasonTheme::look.eq(SeasonLook::Natal))
        .first()
        .await?
        .expect("a starting theme");
    update!(natal {
        starts_on: Some(today),
        ends_on: Some(today),
    })
    .await?;

    app.get("/").await.assert_inertia().equals("season.look", "natal");
    app.get("/")
        .await
        .assert_head()
        .title("En's Collections: toko emas dan berlian di Cirebon dan Bandung")
        .meta(
            "og:description",
            "Cincin lamaran, cincin nikah, dan perhiasan berlian di Cirebon (Karanggetas, CSB Mall) dan Bandung \
             (Paris Van Java). Chat lewat WhatsApp.",
        )
        .link("canonical", &format!("{origin}/"));
    Ok(())
}

#[laravel::test]
async fn the_home_page_names_its_url(app: Application) {
    let origin = url::to("/");
    let origin = origin.trim_end_matches('/');

    app.get("/")
        .await
        .assert_ok()
        .assert_see(&format!(r#"property="og:url" content="{origin}/""#));
}

#[laravel::test]
async fn each_store_has_its_own_page(app: Application) {
    for (slug, heading) in [
        ("karanggetas", "Toko emas dan berlian Karanggetas Cirebon"),
        ("csb-mall", "En's Collections CSB Mall Cirebon"),
        ("paris-van-java", "En's Collections Paris Van Java (PVJ) Bandung"),
    ] {
        app.get(format!("/store/{slug}"))
            .await
            .assert_inertia()
            .component("Store")
            .equals("store.slug", slug)
            .equals("store.heading", heading)
            .has_count("others", 2)
            .has_count("stores", 3);
    }
}

#[laravel::test]
async fn a_store_page_lists_its_address_hours_and_contacts(app: Application) {
    app.get("/store/karanggetas")
        .await
        .assert_inertia()
        .equals("store.street", "Jl. Karanggetas No. 216")
        .equals("store.area", "Pekalipan, Cirebon")
        .equals("store.postalCode", "45118")
        .equals("store.phone", "+6285724534336")
        .equals("store.whatsapp", "6285724534336")
        .equals("store.mapsUrl", "https://maps.google.com/?cid=3461222034995375058")
        .has_count("store.week", 7)
        .equals("store.week.0.days", "Senin")
        .equals("store.week.0.time", "09.00–16.45")
        .equals("store.week.5.days", "Sabtu")
        .equals("store.week.6.days", "Minggu")
        .missing("store.week.6.time")
        .equals("others.0.slug", "csb-mall")
        .equals("others.1.slug", "paris-van-java");

    app.get("/store/paris-van-java")
        .await
        .assert_inertia()
        .equals("store.area", "Sukajadi, Bandung")
        .equals("store.postalCode", "40162")
        .equals("store.week.6.time", "10.00–22.00");
}

#[laravel::test]
async fn an_unknown_store_is_not_found(app: Application) {
    app.get("/store/jakarta").await.assert_not_found();
}
