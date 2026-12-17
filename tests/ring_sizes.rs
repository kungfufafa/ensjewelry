use laravel::testing::prelude::*;
use laravel::url;

#[laravel::test]
async fn the_size_finder_is_a_page_of_its_own_for_search(app: Application) {
    let page = url::to("/ukuran-cincin");

    app.get("/ukuran-cincin")
        .await
        .assert_head()
        .title("Cek ukuran cincin dari rumah · En's Collections")
        .meta("og:url", &page)
        .link("canonical", &page)
        .meta("robots", "max-image-preview:large")
        .schema("WebPage")
        .schema("BreadcrumbList");
}

#[laravel::test]
async fn the_size_finder_gets_its_chart_from_the_server(app: Application) {
    app.get("/ukuran-cincin")
        .await
        .assert_ok()
        .assert_inertia()
        .component("RingSizes")
        .has_count("sizes", 27)
        .equals("sizes.0.number", 4)
        .equals("sizes.0.circumference", 44.0)
        .equals("sizes.0.diameter", 14.0)
        .equals("sizes.8.number", 12)
        .equals("sizes.8.circumference", 52.0)
        .equals("sizes.8.diameter", 16.6)
        .equals("sizes.26.number", 30)
        .equals("stores.0.slug", "karanggetas");
}

#[laravel::test]
async fn the_size_finder_is_listed_for_crawlers_and_assistants(app: Application) {
    let page = url::to("/ukuran-cincin");

    app.get("/sitemap.xml")
        .await
        .assert_see_html(&format!("<loc>{page}</loc>"));
    app.get("/llms.txt")
        .await
        .assert_see(&format!("[Cek ukuran cincin]({page})"));
}
