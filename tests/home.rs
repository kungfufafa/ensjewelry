use laravel::testing::prelude::*;
use laravel::time::Timestamp;
use laravel::url;

#[laravel::test]
async fn the_home_page_renders(app: Application) {
    app.get("/").await.assert_inertia().component("Home");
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
        .link("canonical", &origin)
        .has("description")
        .has("icon")
        .has("apple-touch-icon")
        .missing("robots");
}

#[laravel::test]
async fn the_home_page_describes_the_business_and_its_stores(app: Application) {
    app.get("/")
        .await
        .assert_head()
        .schema("WebSite")
        .schema("Organization")
        .schema("JewelryStore");
}

#[laravel::test]
async fn structured_data_holds_only_confirmed_store_facts(app: Application) {
    let origin = url::to("/");

    app.get("/")
        .await
        .assert_ok()
        .assert_see("Jl. Karanggetas No. 216, Pekalipan")
        .assert_see("Cirebon Super Block, lantai LG, Kesambi")
        .assert_see("Paris Van Java, RLB II, Sukajadi")
        .assert_see(&format!("{origin}/#organization"))
        .assert_dont_see("aggregateRating")
        .assert_dont_see("priceRange");
}

#[laravel::test]
async fn each_store_links_to_its_google_maps_listing(app: Application) {
    app.get("/")
        .await
        .assert_ok()
        .assert_see("https://maps.google.com/?cid=3461222034995375058")
        .assert_see("https://maps.google.com/?cid=14347032590424828644")
        .assert_see("https://maps.google.com/?cid=17033463332381620021")
        .assert_see(r#""postalCode":"45118""#)
        .assert_see(r#""postalCode":"45131""#)
        .assert_see(r#""postalCode":"40162""#);
}

#[laravel::test]
async fn every_store_publishes_its_opening_hours(app: Application) {
    let response = app.get("/").await;
    let body = response.text();

    // The head is rendered into the HTML and repeated in the Inertia payload, so compare against the three stores.
    assert_eq!(
        body.matches("OpeningHoursSpecification").count(),
        body.matches("PostalAddress").count()
    );
    response
        .assert_see(r#""opens":"09:00""#)
        .assert_see(r#""closes":"16:45""#)
        .assert_see(r#""opens":"10:00""#)
        .assert_see(r#""closes":"22:00""#);
}

#[laravel::test]
async fn each_store_links_to_its_own_card_and_leaves_the_brand_profiles_to_the_organization(app: Application) {
    let origin = url::to("/");

    app.get("/")
        .await
        .assert_ok()
        .assert_see(&format!("\"url\":\"{origin}/#showroom-karanggetas\""))
        .assert_see(&format!("\"url\":\"{origin}/#showroom-csb-mall\""))
        .assert_see(&format!("\"url\":\"{origin}/#showroom-paris-van-java\""))
        .assert_dont_see(&format!("\"url\":\"{origin}/#showroom\""));
}

#[laravel::test]
async fn a_known_season_is_passed_to_the_page_for_preview(app: Application) {
    app.get("/?tema=natal")
        .await
        .assert_inertia()
        .component("Home")
        .equals("season", "natal");
}

#[laravel::test]
async fn a_season_preview_counts_down_from_today_in_jakarta(app: Application) -> laravel::Result<()> {
    // 18:00 UTC on 24 December is already 01:00 on Christmas Day in Jakarta.
    app.travel_to("2026-12-24T18:00:00Z".parse::<Timestamp>()?);

    app.get("/?tema=natal")
        .await
        .assert_inertia()
        .equals("today", "2026-12-25");

    Ok(())
}

#[laravel::test]
async fn the_page_without_a_season_gets_no_date(app: Application) {
    app.get("/").await.assert_inertia().missing("today");
}

#[laravel::test]
async fn an_unknown_or_missing_season_leaves_the_page_as_it_is(app: Application) {
    app.get("/?tema=foo").await.assert_inertia().missing("season");
    app.get("/").await.assert_inertia().missing("season");
}

/// The H1 is rendered by the React page (tests run without SSR); its markup has no season branch.
#[laravel::test]
async fn a_season_preview_keeps_the_page_metadata_and_canonical_link(app: Application) {
    let origin = url::to("/");

    app.get("/?tema=natal")
        .await
        .assert_head()
        .title("En's Collections: toko emas dan berlian di Cirebon dan Bandung")
        .meta(
            "og:description",
            "Cincin lamaran, cincin nikah, dan perhiasan berlian di Cirebon (Karanggetas, CSB Mall) dan Bandung \
             (Paris Van Java). Chat lewat WhatsApp.",
        )
        .link("canonical", &origin);
}
