mod support;

use app::http::handlers::guides::GUIDES;
use laravel::testing::prelude::*;
use laravel::url;
use support::organization;

#[laravel::test]
async fn robots_txt_allows_crawling_and_points_to_the_sitemap(app: Application) {
    let origin = url::to("/");

    app.get("/robots.txt")
        .await
        .assert_ok()
        .assert_header("content-type", "text/plain; charset=utf-8")
        .assert_see_in_order(&["User-agent: *", "Allow: /", "Disallow: /api/", "Disallow: /up"])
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
        .assert_see_html(&format!("<loc>{origin}/tentang-kami</loc>"))
        .assert_see_html(&format!("<loc>{origin}/panduan</loc>"))
        .assert_see_html(&format!("<loc>{origin}/panduan/cara-memilih-cincin-nikah</loc>"))
        .assert_see_html(&format!("<loc>{origin}/panduan/cara-mengukur-ukuran-cincin</loc>"))
        .assert_see_html(&format!("<loc>{origin}/panduan/memilih-cincin-lamaran-berlian</loc>"))
        .assert_see_html(&format!("<loc>{origin}/store/karanggetas</loc>"))
        .assert_see_html(&format!("<loc>{origin}/store/csb-mall</loc>"))
        .assert_see_html(&format!("<loc>{origin}/store/paris-van-java</loc>"))
        .assert_dont_see("/login")
        .assert_dont_see("/analytics");
}

#[laravel::test]
async fn public_pages_have_a_canonical_link_and_a_share_url(app: Application) {
    for path in [
        "/privasi",
        "/tentang-kami",
        "/panduan",
        "/panduan/cara-memilih-cincin-nikah",
    ] {
        app.get(path)
            .await
            .assert_head()
            .link("canonical", &url::to(path))
            .meta("og:url", &url::to(path))
            .meta("robots", "max-image-preview:large");
    }
}

#[laravel::test]
async fn the_sitemap_dates_each_guide_by_its_last_change(app: Application) {
    let origin = url::to("/");
    let sitemap = app.get("/sitemap.xml").await;

    for guide in &GUIDES {
        sitemap.assert_see_html(&format!(
            "<loc>{origin}{}</loc><lastmod>{}</lastmod>",
            guide.path(),
            guide.updated,
        ));
    }
}

#[laravel::test]
async fn the_about_page_describes_the_organization_without_unconfirmed_facts(app: Application) {
    let page = url::to("/tentang-kami");

    app.get("/tentang-kami")
        .await
        .assert_head()
        .title("Tentang En's Collections: emas dan berlian Cirebon, Bandung")
        .meta("og:url", &page)
        .schema("AboutPage")
        .schema("BreadcrumbList");
    app.get("/tentang-kami")
        .await
        .assert_ok()
        .assert_see(&format!(r#""mainEntity":{}"#, organization()))
        .assert_see("Jl. Karanggetas No. 216")
        .assert_see("Paris Van Java")
        .assert_see("sertifikat GIA")
        .assert_see("D'Yours")
        .assert_dont_see("berdiri sejak")
        .assert_dont_see("priceRange");
}

#[laravel::test]
async fn each_guide_is_an_article_under_its_own_url(app: Application) {
    for slug in [
        "cara-memilih-cincin-nikah",
        "cara-mengukur-ukuran-cincin",
        "memilih-cincin-lamaran-berlian",
    ] {
        let page = url::to(&format!("/panduan/{slug}"));

        app.get(format!("/panduan/{slug}"))
            .await
            .assert_head()
            .meta("og:url", &page)
            .meta("og:type", "article")
            .schema("Article")
            .schema("BreadcrumbList");
        app.get(format!("/panduan/{slug}"))
            .await
            .assert_ok()
            .assert_see(&format!(r#""mainEntityOfPage":"{page}""#))
            .assert_see(&format!(r#""author":{}"#, organization()))
            .assert_see(&format!(r#""publisher":{}"#, organization()))
            // For the footer's address and opening hours, as on the home page.
            .assert_inertia()
            .has_count("stores", 3);
    }

    app.get("/panduan/tidak-ada").await.assert_not_found();
}

#[laravel::test]
async fn the_guide_index_lists_every_guide(app: Application) {
    let origin = url::to("/");

    app.get("/panduan")
        .await
        .assert_head()
        .schema("CollectionPage")
        .schema("BreadcrumbList");
    app.get("/panduan")
        .await
        .assert_ok()
        .assert_see(&format!("{origin}/panduan/cara-memilih-cincin-nikah"))
        .assert_see(&format!("{origin}/panduan/cara-mengukur-ukuran-cincin"))
        .assert_see(&format!("{origin}/panduan/memilih-cincin-lamaran-berlian"))
        .assert_inertia()
        .has_count("stores", 3);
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

#[laravel::test]
async fn urls_for_search_engines_come_from_app_url_not_the_host_header(app: Application) {
    let origin = laravel::config().app.url.trim_end_matches('/').to_owned();

    app.get("/sitemap.xml")
        .header("host", "evil.example")
        .await
        .assert_see_html(&format!("<loc>{origin}/</loc>"))
        .assert_dont_see("evil.example");
    app.get("/robots.txt")
        .header("host", "evil.example")
        .await
        .assert_see(&format!("Sitemap: {origin}/sitemap.xml"))
        .assert_dont_see("evil.example");
    app.get("/")
        .header("host", "evil.example")
        .await
        .assert_see(&format!("{origin}/#organization"))
        .assert_dont_see("evil.example/#");
}

#[test]
fn other_hosts_redirect_to_the_app_url_host() {
    use app::http::middleware::canonical_host_redirect;

    let app_url = "https://enscollections.com";
    assert_eq!(
        canonical_host_redirect(app_url, "www.enscollections.com", "/privasi?utm_source=ig").as_deref(),
        Some("https://enscollections.com/privasi?utm_source=ig"),
    );
    assert_eq!(
        canonical_host_redirect(app_url, "www.enscollections.com", "/privasi/?a=1").as_deref(),
        Some("https://enscollections.com/privasi?a=1"),
    );
    assert_eq!(
        canonical_host_redirect(app_url, "www.enscollections.com", "/").as_deref(),
        Some("https://enscollections.com/"),
    );
    assert_eq!(canonical_host_redirect(app_url, "enscollections.com", "/"), None);
    assert_eq!(canonical_host_redirect(app_url, "EnsCollections.com:443", "/"), None);
}

#[laravel::test]
async fn each_store_page_has_its_own_title_description_and_canonical_link(app: Application) {
    for (slug, title, description) in [
        (
            "karanggetas",
            "Toko emas dan berlian Karanggetas Cirebon · En's Collections",
            "Store pusat En's Collections di Jl. Karanggetas No. 216, Cirebon",
        ),
        (
            "csb-mall",
            "En's Collections CSB Mall Cirebon: toko emas dan berlian",
            "Cirebon Super Block (CSB Mall) lantai LG",
        ),
        (
            "paris-van-java",
            "En's Collections Paris Van Java Bandung: emas dan berlian",
            "Paris Van Java (PVJ) Bandung",
        ),
    ] {
        let page = url::to(&format!("/store/{slug}"));

        app.get(format!("/store/{slug}"))
            .await
            .assert_head()
            .title(title)
            .link("canonical", &page)
            .meta("og:url", &page)
            .meta("robots", "max-image-preview:large");
        app.get(format!("/store/{slug}"))
            .await
            .assert_ok()
            .assert_see(description);
    }
}

#[laravel::test]
async fn each_store_page_describes_its_store_under_its_own_url(app: Application) {
    let page = url::to("/store/csb-mall");

    app.get("/store/csb-mall")
        .await
        .assert_head()
        .schema("JewelryStore")
        .schema("BreadcrumbList");
    app.get("/store/csb-mall")
        .await
        .assert_ok()
        .assert_see(&format!(r#""@id":"{page}""#))
        .assert_see(&format!(r#""url":"{page}""#))
        .assert_see(&format!(r#""parentOrganization":{}"#, organization()))
        .assert_see(r#""streetAddress":"Cirebon Super Block, lantai LG, Kesambi""#)
        .assert_see(r#""postalCode":"45131""#)
        .assert_see("https://maps.google.com/?cid=14347032590424828644")
        .assert_see(r#""opens":"10:00""#)
        .assert_see(r#""closes":"22:00""#)
        .assert_dont_see("aggregateRating")
        .assert_dont_see("priceRange");
}

#[laravel::test]
async fn structured_data_names_only_the_stores_own_photographs(app: Application) {
    let origin = url::to("/");

    app.get("/store/csb-mall")
        .await
        .assert_see(&format!(r#""image":"{origin}/ens/photos/store-csb-mall.webp""#));
    app.get("/panduan/cara-mengukur-ukuran-cincin")
        .await
        .assert_see(&format!(r#""image":["{origin}/ens/photos/wedding-bands.webp"]"#));
    app.get("/panduan/cara-memilih-cincin-nikah")
        .await
        .assert_see(&format!(r#""image":["{origin}/ens/photos/hero.webp"]"#));

    // Paris Van Java still shows a stand-in photograph, which its data does not pass off as its own.
    app.get("/store/paris-van-java").await.assert_dont_see(r#""image":"#);
}

#[laravel::test]
async fn karanggetas_publishes_its_weekday_hours_and_closes_on_sunday(app: Application) {
    app.get("/store/karanggetas")
        .await
        .assert_ok()
        .assert_see(r#""dayOfWeek":["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"]"#)
        .assert_see(r#""opens":"09:00""#)
        .assert_see(r#""closes":"16:45""#)
        .assert_dont_see("Sunday");
}

#[laravel::test]
async fn llms_txt_sums_up_the_business_from_the_same_data_as_the_pages(app: Application) {
    let origin = url::to("/");

    app.get("/llms.txt")
        .await
        .assert_ok()
        .assert_header("content-type", "text/plain; charset=utf-8")
        .assert_see_in_order(&[
            "> Toko emas dan berlian di Cirebon dan Bandung",
            "## 7 Alasan berbelanja di En's Collections",
            "## Store",
            "## Pertanyaan yang sering ditanyakan",
            "## Panduan",
            "## Halaman lain",
        ])
        .assert_see("D'Yours (Design Your Own Style)")
        .assert_see("sertifikat GIA")
        .assert_see(&format!(
            "[Karanggetas Cirebon]({origin}/store/karanggetas): Store pusat."
        ))
        .assert_see("Jl. Karanggetas No. 216, Pekalipan, Cirebon 45118")
        .assert_see("Jam buka: Senin–Sabtu 09.00–16.45 WIB, Minggu tutup.")
        .assert_see("Telepon dan WhatsApp +6285724534336.")
        .assert_see(&format!("[Paris Van Java Bandung]({origin}/store/paris-van-java)"))
        .assert_see("Jam buka: Setiap hari 10.00–22.00 WIB.")
        .assert_see("- Apakah resize perhiasan gratis? Ya. Resize gratis untuk semua perhiasan")
        .assert_see(&format!(
            "[Cara memilih cincin nikah: bahan, model, dan ukuran]({origin}/panduan/cara-memilih-cincin-nikah)"
        ))
        .assert_see(&format!("[Tentang kami]({origin}/tentang-kami)"))
        .assert_see(&format!("[Kebijakan privasi]({origin}/privasi)"));
}

#[laravel::test]
async fn host_header_never_leaks_into_canonical_or_share_metadata(app: Application) {
    let origin = url::to("/");
    let share_card = format!("{origin}/ens/share-card.jpg");

    for path in ["/", "/store/karanggetas", "/ukuran-cincin", "/privasi"] {
        let expected = format!("{origin}{path}");
        let response = app.get(path).header("host", "evil.example").await;
        response
            .assert_ok()
            .assert_dont_see("evil.example")
            .assert_head()
            .link("canonical", &expected)
            .meta("og:url", &expected)
            .meta("og:image", &share_card);
    }
}

#[laravel::test]
async fn ring_sizes_and_privacy_pages_publish_structured_data(app: Application) {
    app.get("/ukuran-cincin")
        .await
        .assert_ok()
        .assert_see(&organization())
        .assert_head()
        .schema("WebPage")
        .schema("WebApplication")
        .schema("HowTo")
        .schema("BreadcrumbList");

    app.get("/privasi")
        .await
        .assert_ok()
        .assert_head()
        .schema("WebPage")
        .schema("BreadcrumbList");
}

#[laravel::test]
async fn robots_txt_sets_ai_search_crawler_policies(app: Application) {
    app.get("/robots.txt")
        .await
        .assert_ok()
        .assert_header("cache-control", "public, max-age=3600")
        .assert_see("User-agent: OAI-SearchBot")
        .assert_see("User-agent: ChatGPT-User")
        .assert_see("User-agent: PerplexityBot")
        .assert_see("User-agent: Claude-SearchBot")
        .assert_see("User-agent: Claude-User")
        .assert_see("User-agent: Applebot");
}

#[laravel::test]
async fn llms_txt_and_llms_full_txt_publish_complete_reference(app: Application) {
    let origin = url::to("/");

    app.get("/llms.txt")
        .await
        .assert_ok()
        .assert_header("cache-control", "public, max-age=300")
        .assert_see(&format!("[Semua panduan]({origin}/panduan)"))
        .assert_see(&format!("[Versi lengkap untuk AI]({origin}/llms-full.txt)"))
        .assert_see("https://www.instagram.com/enscollections/")
        .assert_see("https://www.threads.com/@enscollections")
        .assert_dont_see("\n\n\n");

    app.get("/llms-full.txt")
        .await
        .assert_ok()
        .assert_header("content-type", "text/plain; charset=utf-8")
        .assert_header("cache-control", "public, max-age=300")
        .assert_see("# En's Collections (Referensi Lengkap)")
        .assert_see("## Store Resmi")
        .assert_see("## Tabel Ukuran Cincin")
        .assert_see("| Ukuran | Keliling dalam (mm) | Diameter dalam (mm) |")
        .assert_see("Cara memilih cincin nikah")
        .assert_see("Ya. Resize gratis untuk semua perhiasan En's Collections.");
}
