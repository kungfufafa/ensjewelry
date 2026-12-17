use app::models::{Article, NewsCategory, NewsCategoryRedirect, User};
use laravel::testing::prelude::*;
use laravel::url;

async fn editor() -> laravel::Result<User> {
    User::factory().editor().create().await
}

async fn category(slug: &str) -> laravel::Result<NewsCategory> {
    NewsCategory::query()
        .filter(NewsCategory::slug.eq(slug))
        .first_or_fail()
        .await
}

async fn names_in_order() -> laravel::Result<Vec<String>> {
    Ok(NewsCategory::in_order()
        .await?
        .into_iter()
        .map(|category| category.name)
        .collect())
}

#[laravel::test]
async fn the_site_starts_with_four_categories(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;
    Article::factory()
        .for_(Article::category, &category("promo").await?)
        .create()
        .await?;

    app.get("/articles/categories")
        .acting_as(&editor)
        .await
        .assert_ok()
        .assert_inertia()
        .component("articles/Categories")
        .has_count("categories", 4)
        .equals("categories.0.name", "Kabar toko")
        .equals("categories.1.name", "Promo")
        .equals("categories.1.path", "/berita/kategori/promo")
        .equals("categories.1.articleCount", 1)
        .equals("categories.2.articleCount", 0);
    Ok(())
}

#[laravel::test]
async fn editors_add_a_category_with_a_slug_made_from_its_name(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;

    app.post("/articles/categories")
        .form([("name", "Tips Perawatan Emas"), ("slug", ""), ("description", "")])
        .acting_as(&editor)
        .await
        .assert_redirect_to("/articles/categories")
        .assert_session_has("status", "Kategori \"Tips Perawatan Emas\" ditambahkan.");

    let added = category("tips-perawatan-emas").await?;
    assert_eq!(added.description, None);
    assert_eq!(
        names_in_order().await?.last().map(String::as_str),
        Some("Tips Perawatan Emas")
    );

    app.get("/berita/kategori/tips-perawatan-emas")
        .await
        .assert_head()
        .title("Tips Perawatan Emas · Berita · En's Collections")
        .meta(
            "description",
            "Tips Perawatan Emas: berita dari En's Collections di Cirebon dan Bandung.",
        );
    // No published post yet, so search engines are not pointed at an empty page.
    app.get("/sitemap.xml")
        .await
        .assert_dont_see("/berita/kategori/tips-perawatan-emas");
    Ok(())
}

#[laravel::test]
async fn names_and_slugs_belong_to_one_category(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;

    app.post("/articles/categories")
        .from("/articles/categories")
        .form([("name", "Promo")])
        .acting_as(&editor)
        .await
        .assert_invalid_messages(&[("name", "sudah dipakai")]);
    app.post("/articles/categories")
        .from("/articles/categories")
        .form([("name", "Diskon"), ("slug", "promo")])
        .acting_as(&editor)
        .await
        .assert_invalid_messages(&[("slug", "sudah dipakai")]);
    app.post("/articles/categories")
        .from("/articles/categories")
        .form([("name", "Diskon"), ("slug", "diskon besar!")])
        .acting_as(&editor)
        .await
        .assert_invalid(&["slug"]);
    app.post("/articles/categories")
        .from("/articles/categories")
        .form([("name", "")])
        .acting_as(&editor)
        .await
        .assert_invalid(&["name"]);

    // Saving a category under its own name and slug is not a clash.
    let promo = category("promo").await?;
    app.put(format!("/articles/categories/{}", promo.id))
        .form([("name", "Promo"), ("slug", "promo"), ("description", "Promo terbaru.")])
        .acting_as(&editor)
        .await
        .assert_redirect_to("/articles/categories")
        .assert_session_missing("errors");
    assert_eq!(category("promo").await?.description.as_deref(), Some("Promo terbaru."));
    Ok(())
}

#[laravel::test]
async fn old_category_addresses_move_to_the_new_one(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;
    let promo = category("promo").await?;

    app.put(format!("/articles/categories/{}", promo.id))
        .form([("name", "Promo spesial"), ("slug", "promo-spesial")])
        .acting_as(&editor)
        .await
        .assert_redirect_to("/articles/categories");
    app.get("/berita/kategori/promo")
        .await
        .assert_status(301)
        .assert_header("cache-control", "no-cache")
        .assert_redirect_to("/berita/kategori/promo-spesial");

    app.put(format!("/articles/categories/{}", promo.id))
        .form([("name", "Diskon"), ("slug", "diskon")])
        .acting_as(&editor)
        .await
        .assert_redirect();
    for old in ["promo", "promo-spesial"] {
        app.get(format!("/berita/kategori/{old}"))
            .await
            .assert_status(301)
            .assert_redirect_to("/berita/kategori/diskon");
    }
    app.get("/berita/kategori/diskon")
        .await
        .assert_ok()
        .assert_head()
        .link("canonical", &url::to("/berita/kategori/diskon"));

    // A new category may take an address another one left; the address is then its own.
    app.post("/articles/categories")
        .form([("name", "Promo baru"), ("slug", "promo")])
        .acting_as(&editor)
        .await
        .assert_redirect_to("/articles/categories");
    app.get("/berita/kategori/promo")
        .await
        .assert_ok()
        .assert_inertia()
        .equals("current", "promo");
    assert_eq!(NewsCategoryRedirect::query().count().await?, 1);
    Ok(())
}

#[laravel::test]
async fn switching_a_slug_back_does_not_loop(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;
    let promo = category("promo").await?;

    for slug in ["promo-spesial", "promo"] {
        app.put(format!("/articles/categories/{}", promo.id))
            .form([("name", "Promo"), ("slug", slug)])
            .acting_as(&editor)
            .await
            .assert_redirect_to("/articles/categories");
    }

    app.get("/berita/kategori/promo").await.assert_ok();
    app.get("/berita/kategori/promo-spesial")
        .await
        .assert_status(301)
        .assert_redirect_to("/berita/kategori/promo");
    Ok(())
}

#[laravel::test]
async fn a_category_with_posts_is_not_deleted(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;
    let promo = category("promo").await?;
    Article::factory()
        .count(2)
        .for_(Article::category, &promo)
        .create()
        .await?;

    app.delete(format!("/articles/categories/{}", promo.id))
        .from("/articles/categories")
        .acting_as(&editor)
        .await
        .assert_invalid_messages(&[("category", "Masih ada 2 berita")]);
    category("promo").await?;

    let acara = category("acara").await?;
    app.delete(format!("/articles/categories/{}", acara.id))
        .acting_as(&editor)
        .await
        .assert_redirect_to("/articles/categories")
        .assert_session_has("status", "Kategori \"Acara\" dihapus.");
    assert_eq!(names_in_order().await?, ["Kabar toko", "Promo", "Koleksi baru"]);
    Ok(())
}

#[laravel::test]
async fn the_last_category_stays(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;
    for slug in ["kabar", "promo", "acara"] {
        let category = category(slug).await?;
        app.delete(format!("/articles/categories/{}", category.id))
            .acting_as(&editor)
            .await
            .assert_redirect_to("/articles/categories");
    }

    let koleksi = category("koleksi").await?;
    app.delete(format!("/articles/categories/{}", koleksi.id))
        .from("/articles/categories")
        .acting_as(&editor)
        .await
        .assert_invalid_messages(&[("category", "Minimal harus ada satu kategori.")]);
    Ok(())
}

#[laravel::test]
async fn a_category_is_dragged_to_a_new_place(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;
    let koleksi = category("koleksi").await?;
    let kabar = category("kabar").await?;

    app.put(format!("/articles/categories/{}/position", koleksi.id))
        .form([("position", "2")])
        .acting_as(&editor)
        .await
        .assert_redirect_to("/articles/categories");
    assert_eq!(
        names_in_order().await?,
        ["Kabar toko", "Koleksi baru", "Promo", "Acara"]
    );

    // Past the end means last.
    app.put(format!("/articles/categories/{}/position", kabar.id))
        .form([("position", "99")])
        .acting_as(&editor)
        .await
        .assert_redirect_to("/articles/categories");
    assert_eq!(
        names_in_order().await?,
        ["Koleksi baru", "Promo", "Acara", "Kabar toko"]
    );

    let positions: Vec<i64> = NewsCategory::in_order()
        .await?
        .into_iter()
        .map(|category| category.position)
        .collect();
    assert_eq!(positions, [1, 2, 3, 4]);

    for position in ["0", "atas"] {
        app.put(format!("/articles/categories/{}/position", kabar.id))
            .from("/articles/categories")
            .form([("position", position)])
            .acting_as(&editor)
            .await
            .assert_invalid(&["position"]);
    }
    Ok(())
}

#[laravel::test]
async fn the_news_filters_follow_the_category_order(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;
    let koleksi = category("koleksi").await?;
    Article::factory()
        .for_(Article::category, &category("kabar").await?)
        .create()
        .await?;
    Article::factory().for_(Article::category, &koleksi).create().await?;

    app.put(format!("/articles/categories/{}/position", koleksi.id))
        .form([("position", "1")])
        .acting_as(&editor)
        .await
        .assert_redirect();

    app.get("/berita")
        .await
        .assert_inertia()
        .has_count("categories", 2)
        .equals("categories.0.label", "Koleksi baru")
        .equals("categories.1.label", "Kabar toko");
    Ok(())
}

#[laravel::test]
async fn category_slug_redirect_preserves_query_string(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;
    let promo = category("promo").await?;

    app.put(format!("/articles/categories/{}", promo.id))
        .form([("name", "Promo spesial"), ("slug", "promo-spesial")])
        .acting_as(&editor)
        .await
        .assert_redirect_to("/articles/categories");

    app.get("/berita/kategori/promo?page=2")
        .await
        .assert_status(301)
        .assert_redirect_to("/berita/kategori/promo-spesial?page=2");
    Ok(())
}

#[laravel::test]
async fn duplicate_category_name_is_rejected_case_insensitively(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;

    app.post("/articles/categories")
        .from("/articles/categories")
        .form([("name", "promo")])
        .acting_as(&editor)
        .await
        .assert_invalid_messages(&[("name", "sudah dipakai")]);
    Ok(())
}

#[laravel::test]
async fn reordering_categories_preserves_updated_at(app: Application) -> laravel::Result<()> {
    let editor = editor().await?;
    let koleksi = category("koleksi").await?;
    let before = koleksi.updated_at;

    app.travel(2.days());
    app.put(format!("/articles/categories/{}/position", koleksi.id))
        .form([("position", "2")])
        .acting_as(&editor)
        .await
        .assert_redirect_to("/articles/categories");

    let reloaded = category("koleksi").await?;
    assert_eq!(reloaded.position, 2);
    assert_eq!(reloaded.updated_at, before);
    Ok(())
}
