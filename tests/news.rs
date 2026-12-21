mod support;

use app::models::{Article, ArticleStatus, NewsCategory, Role, User};
use laravel::http::client::Attachment;
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;
use laravel::time::Timestamp;
use laravel::url;
use support::{morning, organization};

fn at(time: &str) -> Timestamp {
    time.parse().expect("valid timestamp")
}

/// The id the migration gives "Promo", the second of the four categories the site starts with.
const PROMO_ID: &str = "2";

/// One of the categories the site starts with: kabar, promo, acara or koleksi.
async fn category(slug: &str) -> laravel::Result<NewsCategory> {
    NewsCategory::query()
        .filter(NewsCategory::slug.eq(slug))
        .first_or_fail()
        .await
}

/// A "Kabar toko" post that went up the day before `morning()`.
async fn live(title: &str, slug: &str) -> laravel::Result<Article> {
    create!(Article::factory().for_(Article::category, &category("kabar").await?) {
        title: title,
        slug: slug,
        published_at: at("2026-11-30T03:00:00Z"),
    })
    .await
}

async fn editor() -> laravel::Result<User> {
    User::factory().editor().create().await
}

async fn saved(slug: &str) -> laravel::Result<Article> {
    Article::query().filter(Article::slug.eq(slug)).first_or_fail().await
}

/// The fields of a valid post from the dashboard form; tests add or replace what they check.
fn post<'a>(title: &'a str, status: &'a str) -> Vec<(&'a str, &'a str)> {
    vec![
        ("title", title),
        ("category_id", PROMO_ID),
        (
            "excerpt",
            "Potongan harga cincin nikah sampai akhir Desember di ketiga store.",
        ),
        ("body", "<h2>Syarat</h2><p>Berlaku untuk pembelian sepasang cincin.</p>"),
        ("status", status),
    ]
}

// The public site.

#[laravel::test]
async fn the_news_index_lists_only_live_posts_newest_first(app: Application) -> laravel::Result<()> {
    app.travel_to(morning());
    live("Promo cincin nikah", "promo-cincin-nikah").await?;
    create!(Article::factory() { title: "Pameran berlian", slug: "pameran-berlian", published_at: at("2026-11-30T09:00:00Z") })
        .await?;
    create!(Article::factory().draft() { title: "Draf rahasia", slug: "draf-rahasia" }).await?;
    create!(Article::factory() { title: "Belum waktunya", slug: "belum-waktunya", published_at: at("2026-12-02T03:00:00Z") })
        .await?;

    app.get("/berita")
        .await
        .assert_ok()
        .assert_dont_see("Draf rahasia")
        .assert_dont_see("Belum waktunya")
        .assert_inertia()
        .component("News")
        .has_count("listing.articles", 2)
        .equals("listing.articles.0.title", "Pameran berlian")
        .equals("listing.articles.0.path", "/berita/pameran-berlian")
        .equals("listing.articles.1.publishedOn", "2026-11-30")
        .equals("listing.lastPage", 1)
        // Kabar toko and the other post's category; the empty ones lead nowhere, so they get no link.
        .has_count("categories", 2)
        .equals("categories.0.label", "Kabar toko")
        .equals("current", serde_json::Value::Null)
        // For the footer's address and opening hours, as on the home page.
        .has_count("stores", 3);
    Ok(())
}

#[laravel::test]
async fn the_news_index_is_a_collection_page_with_a_feed(app: Application) -> laravel::Result<()> {
    live("Promo cincin nikah", "promo-cincin-nikah").await?;
    let page = url::to("/berita");

    app.get("/berita")
        .await
        .assert_head()
        .title("Berita, promo, dan acara · En's Collections")
        .link("canonical", &page)
        .meta("og:url", &page)
        .link("alternate", &url::to("/berita/feed.xml"))
        .schema("CollectionPage")
        .schema("BreadcrumbList")
        .meta("robots", "max-image-preview:large");
    Ok(())
}

#[laravel::test]
async fn the_news_index_pages_through_older_posts(app: Application) -> laravel::Result<()> {
    Article::factory().count(14).create().await?;

    app.get("/berita?page=2")
        .await
        .assert_head()
        .title("Berita, promo, dan acara · Halaman 2 · En's Collections")
        .link("canonical", &url::to("/berita?page=2"))
        .link("prev", &url::to("/berita"));
    app.get("/berita?page=2")
        .await
        .assert_inertia()
        .has_count("listing.articles", 1)
        .equals("listing.previousPath", "/berita")
        .equals("listing.nextPath", serde_json::Value::Null);
    app.get("/berita?page=3").await.assert_not_found();
    Ok(())
}

#[laravel::test]
async fn each_category_has_its_own_page(app: Application) -> laravel::Result<()> {
    create!(Article::factory().for_(Article::category, &category("promo").await?) { title: "Diskon akhir tahun" })
        .await?;
    create!(Article::factory().for_(Article::category, &category("acara").await?) { title: "Pameran di PVJ" }).await?;

    app.get("/berita/kategori/promo")
        .await
        .assert_head()
        .meta("robots", "max-image-preview:large")
        .title("Promo · Berita · En's Collections")
        .meta(
            "description",
            "Promo perhiasan, cincin nikah, dan berlian dari En's Collections di Cirebon dan Bandung.",
        )
        .link("canonical", &url::to("/berita/kategori/promo"));
    app.get("/berita/kategori/promo")
        .await
        .assert_inertia()
        .component("News")
        .equals("current", "promo")
        .has_count("categories", 2)
        .has_count("listing.articles", 1)
        .equals("listing.articles.0.title", "Diskon akhir tahun")
        .equals("listing.articles.0.category.label", "Promo");
    // An empty category still opens, and its own filter stays on screen, but search engines wait for a post.
    app.get("/berita/kategori/kabar")
        .await
        .assert_head()
        .meta("robots", "noindex, follow");
    app.get("/berita/kategori/kabar")
        .await
        .assert_ok()
        .assert_inertia()
        .has_count("listing.articles", 0)
        .has_count("categories", 3);
    app.get("/berita/kategori/lainnya").await.assert_not_found();
    Ok(())
}

#[laravel::test]
async fn a_post_is_a_news_article_under_its_own_url(app: Application) -> laravel::Result<()> {
    let page = url::to("/berita/promo-cincin-nikah");
    create!(Article::factory() {
        title: "Promo cincin nikah",
        slug: "promo-cincin-nikah",
        meta_title: "Promo cincin nikah Desember",
        meta_description: "Potongan harga cincin nikah di Cirebon dan Bandung.",
    })
    .await?;

    app.get("/berita/promo-cincin-nikah")
        .await
        .assert_head()
        .title("Promo cincin nikah Desember · En's Collections")
        .meta("description", "Potongan harga cincin nikah di Cirebon dan Bandung.")
        .link("canonical", &page)
        .meta("og:url", &page)
        .meta("og:type", "article")
        .schema("NewsArticle")
        .schema("BreadcrumbList")
        .meta("robots", "max-image-preview:large");
    app.get("/berita/promo-cincin-nikah")
        .await
        .assert_ok()
        .assert_see(&format!(r#""mainEntityOfPage":"{page}""#))
        .assert_see(&format!(r#""author":{}"#, organization()))
        .assert_see(&format!(r#""publisher":{}"#, organization()))
        .assert_inertia()
        .component("NewsArticle")
        .equals("article.title", "Promo cincin nikah")
        .equals("preview", false)
        .has_count("stores", 3);
    Ok(())
}

#[laravel::test]
async fn drafts_and_scheduled_posts_stay_hidden_until_their_time(app: Application) -> laravel::Result<()> {
    app.travel_to(morning());
    create!(Article::factory().draft() { slug: "draf" }).await?;
    create!(Article::factory() { slug: "terjadwal", published_at: at("2026-12-01T05:00:00Z") }).await?;

    app.get("/berita/draf").await.assert_not_found();
    app.get("/berita/terjadwal").await.assert_not_found();
    app.get("/berita/tidak-ada").await.assert_not_found();

    app.travel_to(at("2026-12-01T05:00:00Z"));
    app.get("/berita/terjadwal").await.assert_ok();
    Ok(())
}

#[laravel::test]
async fn a_post_body_is_cleaned_again_on_the_way_out(app: Application) -> laravel::Result<()> {
    create!(Article::factory() {
        slug: "disunting-langsung",
        body: r#"<p onclick="steal()">Halo</p><script>alert(1)</script><img src="javascript:alert(1)">"#,
    })
    .await?;

    app.get("/berita/disunting-langsung")
        .await
        .assert_inertia()
        .satisfies("article.body", |body: String| {
            body.starts_with("<p>Halo</p>") && !body.contains("script") && !body.contains("onclick")
        });
    Ok(())
}

#[laravel::test]
async fn other_posts_are_suggested_under_a_post(app: Application) -> laravel::Result<()> {
    live("Promo cincin nikah", "promo-cincin-nikah").await?;
    let kabar = category("kabar").await?;
    create!(Article::factory().for_(Article::category, &kabar) { title: "Kabar lain" }).await?;
    create!(Article::factory().for_(Article::category, &category("acara").await?) { title: "Acara lain" }).await?;
    create!(Article::factory().draft().for_(Article::category, &kabar) { title: "Draf lain" }).await?;

    app.get("/berita/promo-cincin-nikah")
        .await
        .assert_inertia()
        .has_count("related", 2)
        .equals("related.0.title", "Kabar lain")
        .equals("related.1.title", "Acara lain");
    Ok(())
}

#[laravel::test]
async fn live_posts_reach_the_home_page_sitemap_feed_and_llms_txt(app: Application) -> laravel::Result<()> {
    let origin = url::to("/");
    app.travel_to(morning());
    for (title, slug) in [
        ("Berita satu", "berita-satu"),
        ("Berita dua", "berita-dua"),
        ("Berita tiga", "berita-tiga"),
        ("Berita empat", "berita-empat"),
    ] {
        live(title, slug).await?;
    }
    create!(Article::factory().draft() { title: "Draf rahasia", slug: "draf-rahasia" }).await?;

    app.get("/").await.assert_inertia().has_count("news", 3);

    app.get("/sitemap.xml")
        .await
        .assert_ok()
        .assert_see_html(&format!("<loc>{origin}/berita</loc>"))
        .assert_see_html(&format!("<loc>{origin}/berita/kategori/kabar</loc>"))
        .assert_see_html(&format!("<loc>{origin}/berita/berita-satu</loc>"))
        .assert_dont_see("/berita/kategori/promo")
        .assert_dont_see("draf-rahasia");

    app.get("/berita/feed.xml")
        .await
        .assert_ok()
        .assert_header("content-type", "application/rss+xml; charset=utf-8")
        .assert_see(&format!("<link>{origin}/berita/berita-satu</link>"))
        .assert_dont_see("Draf rahasia");

    app.get("/llms.txt")
        .await
        .assert_ok()
        .assert_see("## Berita terbaru")
        .assert_see(&format!("[Berita satu]({origin}/berita/berita-satu)"))
        .assert_dont_see("Draf rahasia");
    Ok(())
}

#[laravel::test]
async fn the_home_page_leaves_out_news_until_there_is_some(app: Application) {
    app.get("/").await.assert_inertia().has_count("news", 0);
}

// The dashboard.

#[laravel::test]
async fn guests_and_other_roles_cannot_write_news(app: Application) -> laravel::Result<()> {
    app.get("/articles").await.assert_redirect_to("/login");
    app.post("/articles")
        .form(post("Judul", "draft"))
        .await
        .assert_redirect_to("/login");

    for role in [Role::Analyst, Role::Viewer, Role::Staff] {
        let user = User::factory().state(move |user, _| user.role(role)).create().await?;
        app.post("/articles")
            .form(post("Judul", "draft"))
            .acting_as(&user)
            .await
            .assert_forbidden();
        app.post("/articles/images")
            .attach("image", Attachment::fake_image("foto.png", 40, 30))
            .acting_as(&user)
            .await
            .assert_forbidden();
    }
    app.assert_database_missing("articles", serde_json::json!({ "title": "Judul" }))
        .await;
    Ok(())
}

#[laravel::test]
async fn an_editor_saves_a_draft_with_a_cover(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;
    let editor = editor().await?;

    let response = app
        .post("/articles")
        .form(post("Promo Cincin Nikah: Akhir Tahun!", "draft"))
        .attach("cover", Attachment::fake_image("sampul.png", 2000, 1400))
        .acting_as(&editor)
        .await;

    let article = saved("promo-cincin-nikah-akhir-tahun").await?;
    response
        .assert_redirect_to(format!("/articles/{}/edit", article.id))
        .assert_session_has(
            "status",
            "Draf \"Promo Cincin Nikah: Akhir Tahun!\" tersimpan. Belum tampil di situs.",
        );
    assert_eq!(article.status, ArticleStatus::Draft);
    assert_eq!(article.published_at, None);
    assert_eq!(article.author_id, Some(editor.id));
    assert_eq!(article.category_id, category("promo").await?.id);

    let cover = article.cover_image.expect("the cover is stored");
    assert!(cover.starts_with("news/") && cover.ends_with(".jpg"), "{cover}");
    disk.assert_exists(&cover).await;
    disk.assert_exists(&cover.replace(".jpg", "-sm.jpg")).await;

    app.get(format!("/berita/{}", article.slug)).await.assert_not_found();
    Ok(())
}

#[laravel::test]
async fn publishing_without_a_time_puts_a_post_up_now(app: Application) -> laravel::Result<()> {
    app.travel_to(morning());
    let editor = editor().await?;

    app.post("/articles")
        .form(post("Pameran berlian", "published"))
        .acting_as(&editor)
        .await
        .assert_session_has("status", "\"Pameran berlian\" sudah tampil di situs.");

    let article = saved("pameran-berlian").await?;
    assert_eq!(article.published_at, Some(morning()));
    app.get("/berita/pameran-berlian").await.assert_ok();
    Ok(())
}

#[laravel::test]
async fn a_later_time_schedules_a_post(app: Application) -> laravel::Result<()> {
    app.travel_to(morning());
    let editor = editor().await?;
    let mut fields = post("Pameran berlian", "published");
    fields.push(("published_at", "2026-12-05T09:30:00+07:00"));

    app.post("/articles")
        .form(fields)
        .acting_as(&editor)
        .await
        .assert_session_has(
            "status",
            "\"Pameran berlian\" dijadwalkan tampil 5 Desember 2026, 09.30 WIB.",
        );

    app.get("/berita/pameran-berlian").await.assert_not_found();
    app.get("/articles?status=scheduled")
        .acting_as(&editor)
        .await
        .assert_inertia()
        .has_count("articles.data", 1)
        .equals("articles.data.0.publication", "scheduled");

    app.travel_to(at("2026-12-05T02:30:00Z"));
    app.get("/berita/pameran-berlian").await.assert_ok();
    Ok(())
}

#[laravel::test]
async fn a_draft_forgets_its_time_so_publishing_it_later_puts_it_up_then(app: Application) -> laravel::Result<()> {
    app.travel_to(morning());
    let editor = editor().await?;
    let mut fields = post("Pameran berlian", "published");
    fields.push(("published_at", "2026-12-05T09:30:00+07:00"));
    app.post("/articles").form(fields).acting_as(&editor).await;
    let article = saved("pameran-berlian").await?;

    // The form hides the time for a draft but still sends the one it was scheduled for.
    let mut fields = post("Pameran berlian", "draft");
    fields.push(("published_at", "2026-12-05T09:30:00+07:00"));
    app.put(format!("/articles/{}", article.id))
        .form(fields)
        .acting_as(&editor)
        .await
        .assert_redirect();
    assert_eq!(saved("pameran-berlian").await?.published_at, None);

    app.travel_to(at("2026-12-10T03:00:00Z"));
    app.put(format!("/articles/{}", article.id))
        .form(post("Pameran berlian", "published"))
        .acting_as(&editor)
        .await
        .assert_session_has("status", "\"Pameran berlian\" sudah tampil di situs.");
    assert_eq!(
        saved("pameran-berlian").await?.published_at,
        Some(at("2026-12-10T03:00:00Z"))
    );
    Ok(())
}

#[laravel::test]
async fn the_body_is_cleaned_before_it_is_saved(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;
    let mut fields = post("Tempelan dari Word", "draft");
    fields[3] = (
        "body",
        r#"<h1 style="color:red">Judul</h1><p class="MsoNormal" onclick="x()">Halo <a href="https://enscollections.com" target="_blank">toko</a></p><script>alert(1)</script>"#,
    );

    app.post("/articles")
        .form(fields)
        .acting_as(&editor)
        .await
        .assert_redirect();

    assert_eq!(
        saved("tempelan-dari-word").await?.body,
        r#"Judul<p>Halo <a href="https://enscollections.com" rel="noopener noreferrer">toko</a></p>"#,
    );
    Ok(())
}

#[laravel::test]
async fn a_post_needs_a_title_summary_and_some_text(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;

    app.post("/articles")
        .from("/articles/create")
        .form([
            ("title", ""),
            ("excerpt", ""),
            ("body", "<p> </p>"),
            ("category_id", "999"),
            ("status", "draft"),
        ])
        .acting_as(&editor)
        .await
        .assert_invalid(&["title", "excerpt", "category_id"]);

    let mut fields = post("Tanpa isi", "draft");
    fields[3] = ("body", "<p></p><p><br></p>");
    app.post("/articles")
        .from("/articles/create")
        .form(fields)
        .acting_as(&editor)
        .await
        .assert_invalid_messages(&[("body", "Tulis isi berita.")]);

    // Photos alone are something to show, such as a post of new pieces.
    let mut fields = post("Koleksi baru", "draft");
    fields[3] = (
        "body",
        r#"<img src="/storage/news/body/cincin.jpg" alt="Cincin"><p></p>"#,
    );
    app.post("/articles")
        .from("/articles/create")
        .form(fields)
        .acting_as(&editor)
        .await
        .assert_valid(&["body"]);
    let body = saved("koleksi-baru").await?.body;
    assert!(
        body.starts_with(r#"<img src="/storage/news/body/cincin.jpg""#) && !body.ends_with("<p></p>"),
        "{body}"
    );
    Ok(())
}

#[laravel::test]
async fn slugs_are_unique_and_well_formed(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;
    live("Pameran berlian", "pameran-berlian").await?;

    app.post("/articles")
        .form(post("Pameran Berlian", "draft"))
        .acting_as(&editor)
        .await
        .assert_redirect();
    saved("pameran-berlian-2").await?;

    let mut fields = post("Lain lagi", "draft");
    fields.push(("slug", "pameran-berlian"));
    app.post("/articles")
        .from("/articles/create")
        .form(fields)
        .acting_as(&editor)
        .await
        .assert_invalid_messages(&[("slug", "sudah dipakai")]);

    let mut fields = post("Lain lagi", "draft");
    fields.push(("slug", "bukan slug!"));
    app.post("/articles")
        .from("/articles/create")
        .form(fields)
        .acting_as(&editor)
        .await
        .assert_invalid(&["slug"]);
    Ok(())
}

#[laravel::test]
async fn editing_replaces_and_removes_the_cover(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;
    let editor = editor().await?;
    app.post("/articles")
        .form(post("Koleksi baru", "draft"))
        .attach("cover", Attachment::fake_image("lama.png", 1600, 900))
        .acting_as(&editor)
        .await;
    let article = saved("koleksi-baru").await?;
    let first = article.cover_image.clone().expect("a first cover");

    app.put(format!("/articles/{}", article.id))
        .form(post("Koleksi baru", "draft"))
        .attach("cover", Attachment::fake_image("baru.png", 1600, 900))
        .acting_as(&editor)
        .await
        .assert_redirect_to(format!("/articles/{}/edit", article.id));
    let second = saved("koleksi-baru").await?.cover_image.expect("a second cover");
    assert_ne!(first, second);
    disk.assert_missing(&first).await;
    disk.assert_exists(&second).await;

    let mut fields = post("Koleksi baru", "draft");
    fields.push(("remove_cover", "1"));
    app.put(format!("/articles/{}", article.id))
        .form(fields)
        .acting_as(&editor)
        .await
        .assert_redirect();
    assert_eq!(saved("koleksi-baru").await?.cover_image, None);
    disk.assert_missing(&second).await;
    disk.assert_missing(&second.replace(".jpg", "-sm.jpg")).await;
    Ok(())
}

#[laravel::test]
async fn deleting_a_post_removes_it_and_its_cover(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;
    let editor = editor().await?;
    app.post("/articles")
        .form(post("Akan dihapus", "published"))
        .attach("cover", Attachment::fake_image("sampul.png", 1600, 900))
        .acting_as(&editor)
        .await;
    let article = saved("akan-dihapus").await?;
    let cover = article.cover_image.clone().expect("a cover");

    app.delete(format!("/articles/{}", article.id))
        .acting_as(&editor)
        .await
        .assert_redirect_to("/articles");

    app.assert_database_missing("articles", serde_json::json!({ "id": article.id }))
        .await;
    disk.assert_missing(&cover).await;
    app.get("/berita/akan-dihapus").await.assert_not_found();
    Ok(())
}

#[laravel::test]
async fn deleting_from_the_list_keeps_its_filters(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;
    let article = Article::factory().draft().create().await?;
    let list = "http://localhost/articles?status=draft&sort=title&dir=asc";

    app.delete(format!("/articles/{}", article.id))
        .header("referer", list)
        .acting_as(&editor)
        .await
        .assert_redirect_to(list);

    let article = Article::factory().draft().create().await?;
    app.delete(format!("/articles/{}", article.id))
        .header("referer", format!("http://localhost/articles/{}/edit", article.id))
        .acting_as(&editor)
        .await
        .assert_redirect_to("/articles");
    Ok(())
}

#[laravel::test]
async fn photos_in_the_text_are_resized_and_returned_as_json(app: Application) -> laravel::Result<()> {
    storage::fake("public")?;
    let editor = editor().await?;

    app.post("/articles/images")
        .header("accept", "application/json")
        .attach("image", Attachment::fake_image("lebar.png", 3200, 1000))
        .acting_as(&editor)
        .await
        .assert_ok()
        .assert_json_path("width", 1600)
        .assert_json_path("height", 500)
        .assert_json_path_where("url", |url: String| {
            url.starts_with("/storage/news/body/") && url.ends_with(".jpg")
        });

    // Opened on another address than APP_URL's, the photo is still kept as a path on this site.
    app.post("/articles/images")
        .header("accept", "application/json")
        .header("host", "127.0.0.1:8003")
        .attach("image", Attachment::fake_image("foto.png", 40, 30))
        .acting_as(&editor)
        .await
        .assert_ok()
        .assert_json_path_where("url", |url: String| url.starts_with("/storage/news/body/"));

    app.post("/articles/images")
        .header("accept", "application/json")
        .attach("image", Attachment::fake("dokumen.pdf", 20))
        .acting_as(&editor)
        .await
        .assert_status(422)
        .assert_invalid(&["image"]);
    Ok(())
}

#[laravel::test]
async fn the_dashboard_lists_every_post_with_its_state(app: Application) -> laravel::Result<()> {
    app.travel_to(morning());
    let editor = editor().await?;
    live("Promo cincin nikah", "promo-cincin-nikah").await?;
    create!(Article::factory().draft().for_(Article::category, &category("acara").await?) { title: "Draf pameran" })
        .await?;

    app.get("/articles")
        .acting_as(&editor)
        .await
        .assert_ok()
        .assert_inertia()
        .component("articles/Index")
        .has_count("articles.data", 2)
        .equals("tabs.0.count", 2)
        .equals("tabs.1.label", "Draf")
        .equals("tabs.1.count", 1)
        .has_count("categories", 4);
    let kabar = category("kabar").await?;
    app.get(format!("/articles?category={}", kabar.id))
        .acting_as(&editor)
        .await
        .assert_inertia()
        .has_count("articles.data", 1)
        .equals("articles.data.0.category", "Kabar toko")
        .equals("tabs.0.count", 1)
        .equals("tabs.1.count", 0);
    app.get("/articles?search=pameran")
        .acting_as(&editor)
        .await
        .assert_inertia()
        .has_count("articles.data", 1)
        .equals("tabs.0.count", 1)
        .equals("tabs.3.count", 0)
        .equals("articles.data.0.title", "Draf pameran")
        .equals("articles.data.0.publicationLabel", "Draf");
    Ok(())
}

#[laravel::test]
async fn editors_sort_the_post_list(app: Application) -> laravel::Result<()> {
    app.travel_to(morning());
    let editor = editor().await?;
    live("Berlian", "berlian").await?;
    create!(Article::factory() { title: "Akik", slug: "akik", published_at: at("2026-11-01T03:00:00Z") }).await?;
    create!(Article::factory() { title: "Cincin", slug: "cincin", published_at: at("2026-11-15T03:00:00Z") }).await?;

    for (query, order) in [
        ("sort=title&dir=asc", ["Akik", "Berlian", "Cincin"]),
        ("sort=title&dir=desc", ["Cincin", "Berlian", "Akik"]),
        ("sort=published_at&dir=desc", ["Berlian", "Cincin", "Akik"]),
    ] {
        app.get(format!("/articles?{query}"))
            .acting_as(&editor)
            .await
            .assert_inertia()
            .equals("articles.data.0.title", order[0])
            .equals("articles.data.1.title", order[1])
            .equals("articles.data.2.title", order[2]);
    }

    app.get("/articles?sort=title&dir=asc")
        .acting_as(&editor)
        .await
        .assert_inertia()
        .equals("filters.sort", "title")
        .equals("filters.dir", "asc");
    Ok(())
}

#[laravel::test]
async fn editors_preview_drafts_out_of_search(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;
    let draft = create!(Article::factory().draft() { title: "Draf pameran", slug: "draf-pameran" }).await?;
    let path = format!("/berita/pratinjau/{}", draft.id);

    app.get(&path).await.assert_redirect_to("/login");
    let staff = User::factory().staff().create().await?;
    app.get(&path).acting_as(&staff).await.assert_forbidden();

    let response = app.get(&path).acting_as(&editor).await;
    response.assert_ok().assert_header("x-robots-tag", "noindex, nofollow");
    let nonce = response
        .header("content-security-policy")
        .and_then(|policy| policy.split_once("script-src 'nonce-"))
        .and_then(|(_, rest)| rest.split_once('\''))
        .map(|(nonce, _)| nonce)
        .filter(|nonce| !nonce.is_empty())
        .expect("the preview policy names a script nonce");
    response.assert_see_html(&format!(r#"<script nonce="{nonce}">if(!matchMedia"#));
    response
        .assert_inertia()
        .component("NewsArticle")
        .equals("preview", true)
        .equals("article.title", "Draf pameran");
    Ok(())
}

#[laravel::test]
async fn a_preview_reached_from_the_dashboard_loads_as_a_page_of_its_own(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;
    let draft = Article::factory().draft().create().await?;
    let path = format!("/berita/pratinjau/{}", draft.id);
    let version = app
        .get("/articles")
        .acting_as(&editor)
        .await
        .assert_inertia()
        .page()
        .version
        .clone();
    let visit = |path: &str| {
        app.get(path)
            .header("x-inertia", "true")
            .header("x-inertia-version", version.as_str())
            .acting_as(&editor)
    };

    // The sign-in page sends an editor on with an Inertia visit, which would keep the dashboard's stylesheet.
    visit("/articles").await.assert_ok();
    visit(&path)
        .await
        .assert_status(409)
        .assert_header("x-inertia-location", &path);
    Ok(())
}

#[laravel::test]
async fn editors_land_on_the_news_dashboard_after_signing_in(app: Application) -> laravel::Result<()> {
    create!(User::factory().editor() { email: "editor@enscollections.test" }).await?;

    app.post("/login")
        .form([("email", "editor@enscollections.test"), ("password", "password")])
        .await
        .assert_redirect_to("/articles");
    Ok(())
}

#[laravel::test]
async fn photos_no_post_shows_are_deleted_after_a_week(app: Application) -> laravel::Result<()> {
    let fake = storage::fake("public")?;
    let disk = storage::disk("public")?;
    let used = ["news/sampul.jpg", "news/sampul-sm.jpg", "news/body/dipakai.jpg"];
    let unused = ["news/lama.jpg", "news/lama-sm.jpg", "news/body/dibuang.jpg"];
    for path in used.iter().chain(&unused) {
        disk.put(path, "foto").await?;
    }
    create!(Article::factory().draft() {
        cover_image: "news/sampul.jpg",
        body: r#"<p>Halo</p><img src="/storage/news/body/dipakai.jpg" alt="">"#,
    })
    .await?;

    // A photo uploaded to a post that is still being written is not taken for an unused one.
    app.command("news:prune-images")
        .await
        .assert_successful()
        .assert_error_output_contains("0 foto berita yang tidak dipakai dihapus.");
    fake.assert_exists("news/body/dibuang.jpg").await;

    app.travel(8.days());
    app.command("news:prune-images")
        .await
        .assert_successful()
        .assert_error_output_contains("3 foto berita yang tidak dipakai dihapus.");
    for path in used {
        fake.assert_exists(path).await;
    }
    for path in unused {
        fake.assert_missing(path).await;
    }
    Ok(())
}

#[laravel::test]
async fn empty_news_index_is_noindex_and_excluded_from_sitemap(app: Application) -> laravel::Result<()> {
    let origin = url::to("/");
    app.travel_to(morning());

    app.get("/berita")
        .await
        .assert_ok()
        .assert_head()
        .meta("robots", "noindex, follow");
    app.get("/sitemap.xml")
        .await
        .assert_ok()
        .assert_dont_see_html(&format!("<loc>{origin}/berita</loc>"));

    live("Promo pembukaan", "promo-pembukaan").await?;

    app.get("/berita")
        .await
        .assert_ok()
        .assert_head()
        .meta("robots", "max-image-preview:large");
    app.get("/sitemap.xml")
        .await
        .assert_ok()
        .assert_see_html(&format!("<loc>{origin}/berita</loc>"))
        .assert_see_html("<lastmod>2026-12-01</lastmod>");
    Ok(())
}

#[laravel::test]
async fn scheduled_post_dates_and_feed_enrichment_stay_consistent(app: Application) -> laravel::Result<()> {
    let _disk = storage::fake("public")?;
    let origin = url::to("/");
    app.travel_to(morning());
    let editor = editor().await?;

    let mut fields = post("Pameran berlian Desember", "published");
    fields.push(("published_at", "2026-12-05T09:30:00+07:00"));
    app.post("/articles")
        .form(fields)
        .attach("cover", Attachment::fake_image("sampul.png", 2000, 1400))
        .acting_as(&editor)
        .await
        .assert_redirect();

    let scheduled = saved("pameran-berlian-desember").await?;
    let published_iso = scheduled.published_at.expect("scheduled timestamp").to_string();
    let cover = scheduled.cover_image.expect("stored cover");
    let cover_url = format!("{origin}/storage/{cover}");

    app.travel_to(at("2026-12-05T02:30:00Z"));
    let response = app
        .get("/berita/pameran-berlian-desember")
        .header("host", "evil.example")
        .await;
    response
        .assert_ok()
        .assert_dont_see("evil.example")
        .assert_see(&format!(r#""datePublished":"{published_iso}""#))
        .assert_see(&format!(r#""dateModified":"{published_iso}""#))
        .assert_see(r#""wordCount":"#)
        .assert_see(r#""timeRequired":"PT1M""#)
        .assert_head()
        .link("canonical", &format!("{origin}/berita/pameran-berlian-desember"))
        .meta("article:published_time", &published_iso)
        .meta("article:modified_time", &published_iso)
        .meta("og:image", &cover_url);

    // Coverless articles still emit the sitewide share card in NewsArticle JSON-LD.
    create!(Article::factory() {
        title: "Kabar singkat tanpa foto",
        slug: "kabar-tanpa-foto",
        published_at: at("2026-12-05T01:00:00Z"),
    })
    .await?;
    app.get("/berita/kabar-tanpa-foto")
        .await
        .assert_ok()
        .assert_see(&format!(r#""image":["{origin}/ens/share-card.jpg"]"#));

    app.get("/berita/feed.xml")
        .await
        .assert_ok()
        .assert_header("cache-control", "public, max-age=300")
        .assert_see("<lastBuildDate>")
        .assert_see("<content:encoded><![CDATA[")
        .assert_see(&format!(r#"<media:content url="{cover_url}""#));
    Ok(())
}
