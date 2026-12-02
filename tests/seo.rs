use laravel::testing::prelude::*;
use laravel::url;

#[laravel::test]
async fn robots_txt_allows_crawling_and_points_to_the_sitemap(app: Application) {
    let origin = url::to("/");

    app.get("/robots.txt")
        .await
        .assert_ok()
        .assert_header("content-type", "text/plain; charset=utf-8")
        .assert_see_in_order(&["User-agent: *", "Allow: /", "Disallow: /api/"])
        .assert_see(&format!("Sitemap: {origin}/sitemap.xml"))
        // Private pages must stay fetchable so crawlers can read their noindex.
        .assert_dont_see("Disallow: /login")
        .assert_dont_see("Disallow: /analytics");
}

#[laravel::test]
async fn the_sitemap_lists_only_public_pages(app: Application) {
    let origin = url::to("/");

    app.get("/sitemap.xml")
        .await
        .assert_ok()
        .assert_header("content-type", "application/xml; charset=utf-8")
        .assert_see_html(&format!("<loc>{origin}/</loc>"))
        .assert_see_html(&format!("<loc>{origin}/privasi</loc>"))
        .assert_dont_see("/login")
        .assert_dont_see("/analytics");
}

#[laravel::test]
async fn public_pages_have_a_canonical_link(app: Application) {
    app.get("/privasi")
        .await
        .assert_head()
        .link("canonical", &url::to("/privasi"));
}

#[laravel::test]
async fn a_trailing_slash_redirects_permanently_to_the_canonical_url(app: Application) {
    app.get("/privasi/")
        .await
        .assert_moved_permanently()
        .assert_redirect_to("/privasi");
    app.get("/privasi/?utm_source=ig")
        .await
        .assert_moved_permanently()
        .assert_redirect_to("/privasi?utm_source=ig");
}

#[laravel::test]
async fn a_double_slash_path_is_never_redirected_off_site(app: Application) {
    app.get("//example.com/").await.assert_not_found();
    app.get("/\\example.com/").await.assert_header_missing("location");
}

#[laravel::test]
async fn private_pages_stay_out_of_search(app: Application) {
    app.get("/login")
        .await
        .assert_ok()
        .assert_header("x-robots-tag", "noindex, nofollow")
        .assert_head()
        .meta("robots", "noindex, nofollow");
}
