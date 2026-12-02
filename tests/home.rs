use laravel::testing::prelude::*;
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
async fn the_home_page_describes_the_business_and_its_showrooms(app: Application) {
    app.get("/")
        .await
        .assert_head()
        .schema("WebSite")
        .schema("Organization")
        .schema("JewelryStore");
}

#[laravel::test]
async fn structured_data_holds_only_confirmed_showroom_facts(app: Application) {
    let origin = url::to("/");

    app.get("/")
        .await
        .assert_ok()
        .assert_see("Jl. Karanggetas No. 216, Pekalipan")
        .assert_see("Cirebon Super Block, lantai LG, Kesambi")
        .assert_see("Paris Van Java, RLB II, Sukajadi")
        .assert_see(&format!("{origin}/#organization"))
        .assert_dont_see("openingHours")
        .assert_dont_see("aggregateRating")
        .assert_dont_see("priceRange");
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
