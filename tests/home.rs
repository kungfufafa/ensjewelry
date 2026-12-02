use laravel::testing::prelude::*;

#[laravel::test]
async fn the_home_page_renders(app: Application) {
    app.get("/").await.assert_inertia().component("Home");
}

#[laravel::test]
async fn the_home_page_has_search_and_share_metadata(app: Application) {
    app.get("/")
        .await
        .assert_head()
        .title("En's Collections: toko emas dan berlian di Cirebon dan Bandung")
        .meta(
            "og:description",
            "Cincin lamaran, cincin nikah, dan perhiasan berlian di tiga showroom En's Collections.",
        )
        .has("description")
        .has("og:image")
        .has("icon");
}
