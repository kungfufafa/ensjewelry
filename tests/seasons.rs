use app::models::{Article, SeasonLook, SeasonTheme, User};
use laravel::model::{create, update};
use laravel::testing::prelude::*;
use laravel::time::Timestamp;
use laravel::time::civil::Date;
use serde_json::Value;

fn day(value: &str) -> Date {
    value.parse().expect("a YYYY-MM-DD date")
}

fn at(value: &str) -> Timestamp {
    value.parse().expect("a timestamp")
}

/// 10:00 in Jakarta on 15 December 2026.
fn mid_december(app: &Application) {
    app.travel_to("2026-12-15T03:00:00Z".parse::<Timestamp>().expect("a timestamp"));
}

/// One of the five themes the site opened with, by the look it wears.
async fn theme(look: SeasonLook) -> laravel::Result<SeasonTheme> {
    Ok(SeasonTheme::query()
        .filter(SeasonTheme::look.eq(look))
        .first()
        .await?
        .expect("a starting theme"))
}

async fn schedule(look: SeasonLook, starts_on: &str, ends_on: &str) -> laravel::Result<SeasonTheme> {
    let mut theme = theme(look).await?;
    update!(theme {
        starts_on: Some(day(starts_on)),
        ends_on: Some(day(ends_on)),
    })
    .await?;

    Ok(theme)
}

async fn scheduled() -> laravel::Result<u64> {
    SeasonTheme::query()
        .filter(SeasonTheme::starts_on.is_not_null())
        .count()
        .await
}

fn schedule_path(theme: &SeasonTheme) -> String {
    format!("/seasons/{}/schedule", theme.id)
}

#[laravel::test]
async fn the_home_page_wears_the_theme_scheduled_for_today(app: Application) -> laravel::Result<()> {
    mid_december(&app);
    schedule(SeasonLook::Natal, "2026-12-01", "2026-12-26").await?;

    app.get("/")
        .await
        .assert_inertia()
        .equals("season.look", "natal")
        .equals("season.name", "Natal")
        // Until someone writes a banner, a theme is colour and light and adds no line.
        .equals("season.banner", Value::Null)
        .equals("season.preview", false)
        // Visitors get the look, not the plan.
        .missing("season.startsOn")
        .missing("season.starts_on");
    Ok(())
}

#[laravel::test]
async fn a_theme_runs_from_the_start_of_its_first_day_to_the_end_of_its_last_in_jakarta(
    app: Application,
) -> laravel::Result<()> {
    schedule(SeasonLook::Natal, "2026-12-01", "2026-12-26").await?;

    // 16:59 UTC is still 23:59 on the 26th in Jakarta; a minute later it is the 27th.
    app.travel_to("2026-12-26T16:59:00Z".parse::<Timestamp>()?);
    app.get("/").await.assert_inertia().equals("season.look", "natal");

    app.travel_to("2026-12-26T17:00:00Z".parse::<Timestamp>()?);
    app.get("/").await.assert_inertia().missing("season");

    app.travel_to("2026-11-30T16:59:00Z".parse::<Timestamp>()?);
    app.get("/").await.assert_inertia().missing("season");

    app.travel_to("2026-11-30T17:00:00Z".parse::<Timestamp>()?);
    app.get("/").await.assert_inertia().equals("season.look", "natal");
    Ok(())
}

#[laravel::test]
async fn the_people_who_run_themes_preview_one_over_what_is_scheduled(app: Application) -> laravel::Result<()> {
    mid_december(&app);
    let editor = User::factory().editor().create().await?;
    let natal = schedule(SeasonLook::Natal, "2026-12-01", "2026-12-26").await?;
    let imlek = theme(SeasonLook::Imlek).await?;

    app.get(format!("/?tema={}", imlek.id))
        .acting_as(&editor)
        .await
        .assert_inertia()
        .equals("season.look", "imlek")
        .equals("season.preview", true);

    // Looking at the theme that is on the site is no preview: visitors see the same.
    app.get(format!("/?tema={}", natal.id))
        .acting_as(&editor)
        .await
        .assert_inertia()
        .equals("season.look", "natal")
        .equals("season.preview", false);
    Ok(())
}

/// A link to a preview changes the site for nobody else.
#[laravel::test]
async fn nobody_else_sees_a_preview(app: Application) -> laravel::Result<()> {
    mid_december(&app);
    let analyst = User::factory().analyst().create().await?;
    let imlek = theme(SeasonLook::Imlek).await?;
    let preview = format!("/?tema={}", imlek.id);

    app.get(&preview).await.assert_inertia().missing("season");
    app.get(&preview)
        .acting_as(&analyst)
        .await
        .assert_inertia()
        .missing("season");

    schedule(SeasonLook::Natal, "2026-12-01", "2026-12-26").await?;
    app.get(&preview).await.assert_inertia().equals("season.look", "natal");
    Ok(())
}

#[laravel::test]
async fn the_dashboard_lists_themes_by_what_runs_next(app: Application) -> laravel::Result<()> {
    mid_december(&app);
    let editor = User::factory().editor().create().await?;
    schedule(SeasonLook::Imlek, "2027-01-25", "2027-02-07").await?;
    schedule(SeasonLook::Natal, "2026-12-01", "2026-12-26").await?;

    app.get("/seasons")
        .acting_as(&editor)
        .await
        .assert_ok()
        .assert_inertia()
        .component("seasons/Index")
        .equals("today", "2026-12-15")
        .has_count("looks", 6)
        .equals("looks.0.key", "kilau")
        .equals("looks.0.label", "Kilau")
        .has_count("themes", 5)
        .equals("themes.0.look", "natal")
        .equals("themes.0.lookLabel", "Natal")
        .equals("themes.0.name", "Natal")
        .equals("themes.0.schedule.startsOn", "2026-12-01")
        .equals("themes.0.schedule.endsOn", "2026-12-26")
        .equals("themes.0.schedule.status", "live")
        .equals("themes.1.look", "imlek")
        .equals("themes.1.schedule.status", "scheduled")
        // The rest as the site opened with them.
        .equals("themes.2.look", "tahun_baru")
        .equals("themes.2.schedule", Value::Null)
        .equals("themes.3.look", "valentine")
        .equals("themes.4.look", "lebaran");
    Ok(())
}

#[laravel::test]
async fn editors_add_a_theme_for_any_moment(app: Application) -> laravel::Result<()> {
    mid_december(&app);
    let editor = User::factory().editor().create().await?;

    app.post("/seasons")
        .form([("name", "Hari Ibu"), ("look", "kilau")])
        .acting_as(&editor)
        .await
        .assert_redirect_to("/seasons")
        .assert_session_has("status", "Tema Hari Ibu ditambahkan. Jadwalkan supaya tayang.");

    let added = SeasonTheme::query()
        .filter(SeasonTheme::name.eq("Hari Ibu"))
        .first()
        .await?
        .expect("the new theme");
    assert_eq!(added.look, SeasonLook::Kilau);
    assert_eq!(added.window(), None);

    // A new theme is not on the site until it is scheduled.
    app.get("/").await.assert_inertia().missing("season");
    app.get("/seasons")
        .acting_as(&editor)
        .await
        .assert_inertia()
        .has_count("themes", 6)
        .equals("themes.5.name", "Hari Ibu")
        .equals("themes.5.lookLabel", "Kilau");
    Ok(())
}

#[laravel::test]
async fn a_theme_needs_a_name_and_a_known_look(app: Application) -> laravel::Result<()> {
    let editor = User::factory().editor().create().await?;
    let too_long = "a".repeat(33);

    app.post("/seasons")
        .form([("name", ""), ("look", "halloween")])
        .acting_as(&editor)
        .await
        .assert_invalid(&["look"])
        .assert_invalid_messages(&[("name", "Masukkan nama momen.")]);

    app.post("/seasons")
        .form([("name", too_long.as_str()), ("look", "natal")])
        .acting_as(&editor)
        .await
        .assert_invalid_messages(&[("name", "Nama maksimal 32 karakter.")])
        .assert_valid(&["look"]);

    assert_eq!(SeasonTheme::query().count().await?, 5);
    Ok(())
}

#[laravel::test]
async fn renaming_a_theme_or_changing_its_look_keeps_its_schedule(app: Application) -> laravel::Result<()> {
    mid_december(&app);
    let editor = User::factory().editor().create().await?;
    let valentine = schedule(SeasonLook::Valentine, "2027-02-08", "2027-02-15").await?;
    let natal = schedule(SeasonLook::Natal, "2026-12-01", "2026-12-26").await?;

    app.put(format!("/seasons/{}", valentine.id))
        .form([("name", "Hari Kasih Sayang"), ("look", "kilau")])
        .acting_as(&editor)
        .await
        .assert_redirect_to("/seasons")
        .assert_session_has("status", "Tema Hari Kasih Sayang disimpan.");

    let saved = SeasonTheme::find(valentine.id).await?.expect("the theme");
    assert_eq!(saved.look, SeasonLook::Kilau);
    assert_eq!(saved.name, "Hari Kasih Sayang");
    assert_eq!(saved.window(), Some((day("2027-02-08"), day("2027-02-15"))));

    // A theme that is on the site changes there at once.
    app.put(format!("/seasons/{}", natal.id))
        .form([("name", "Natal"), ("look", "tahun_baru")])
        .acting_as(&editor)
        .await
        .assert_session_has("status", "Tema Natal disimpan dan langsung tampil di situs.");
    app.get("/")
        .await
        .assert_inertia()
        .equals("season.look", "tahun_baru")
        .equals("season.name", "Natal");
    Ok(())
}

/// The banner's whole line links to the promotion's own page, which is what a search engine follows.
#[laravel::test]
async fn a_banner_links_to_its_post_once_the_post_is_out(app: Application) -> laravel::Result<()> {
    mid_december(&app);
    let editor = User::factory().editor().create().await?;
    let natal = schedule(SeasonLook::Natal, "2026-12-01", "2026-12-26").await?;
    let mut promo = create!(Article::factory() {
        title: "Promo cincin nikah akhir tahun",
        slug: "promo-cincin-nikah",
        published_at: at("2026-12-01T02:00:00Z"),
    })
    .await?;
    let promo_id = promo.id.to_string();

    app.put(format!("/seasons/{}", natal.id))
        .form([
            ("name", "Natal"),
            ("look", "natal"),
            ("banner_text", "Promo cincin nikah akhir tahun"),
            ("banner_article_id", promo_id.as_str()),
        ])
        .acting_as(&editor)
        .await
        .assert_redirect_to("/seasons");

    app.get("/")
        .await
        .assert_inertia()
        .equals("season.banner.text", "Promo cincin nikah akhir tahun")
        .equals("season.banner.path", "/berita/promo-cincin-nikah");

    // A post still waiting for its hour is no page to send visitors to: the line offers WhatsApp until then.
    update!(promo {
        published_at: at("2026-12-20T02:00:00Z"),
    })
    .await?;
    app.get("/")
        .await
        .assert_inertia()
        .equals("season.banner.text", "Promo cincin nikah akhir tahun")
        .equals("season.banner.path", Value::Null);

    promo.delete().await?;
    app.get("/")
        .await
        .assert_inertia()
        .equals("season.banner.path", Value::Null);
    assert_eq!(theme(SeasonLook::Natal).await?.banner_article_id, None);
    Ok(())
}

#[laravel::test]
async fn a_banner_needs_its_words_and_a_post_that_exists(app: Application) -> laravel::Result<()> {
    let editor = User::factory().editor().create().await?;
    let natal = theme(SeasonLook::Natal).await?;
    let own = format!("/seasons/{}", natal.id);
    let promo = Article::factory().create().await?;
    let promo_id = promo.id.to_string();
    let too_long = "a".repeat(71);

    app.put(&own)
        .form([("name", "Natal"), ("look", "natal"), ("banner_text", too_long.as_str())])
        .acting_as(&editor)
        .await
        .assert_invalid_messages(&[("banner_text", "Teks banner maksimal 70 karakter.")]);

    app.put(&own)
        .form([
            ("name", "Natal"),
            ("look", "natal"),
            ("banner_text", "Promo akhir tahun"),
            ("banner_article_id", "9999"),
        ])
        .acting_as(&editor)
        .await
        .assert_invalid_messages(&[("banner_article_id", "Berita ini sudah tidak ada.")]);

    // A link with no line to carry it is dropped.
    app.put(&own)
        .form([
            ("name", "Natal"),
            ("look", "natal"),
            ("banner_text", ""),
            ("banner_article_id", promo_id.as_str()),
        ])
        .acting_as(&editor)
        .await
        .assert_redirect_to("/seasons");
    let saved = theme(SeasonLook::Natal).await?;
    assert_eq!(saved.banner_text, None);
    assert_eq!(saved.banner_article_id, None);
    Ok(())
}

#[laravel::test]
async fn the_dashboard_offers_posts_for_a_banner_to_link_to(app: Application) -> laravel::Result<()> {
    mid_december(&app);
    let editor = User::factory().editor().create().await?;
    create!(Article::factory() {
        title: "Promo Natal",
        published_at: at("2026-12-10T02:00:00Z"),
    })
    .await?;
    create!(Article::factory() {
        title: "Promo Tahun Baru",
        published_at: at("2026-12-27T02:00:00Z"),
    })
    .await?;
    create!(Article::factory().draft() { title: "Draf rahasia" }).await?;

    app.get("/seasons")
        .acting_as(&editor)
        .await
        .assert_inertia()
        // Newest first; a post set to publish later is offered, a draft is not.
        .has_count("articles", 2)
        .equals("articles.0.title", "Promo Tahun Baru")
        .equals("articles.1.title", "Promo Natal")
        .equals("themes.0.bannerText", Value::Null)
        .equals("themes.0.bannerArticleId", Value::Null);
    Ok(())
}

#[laravel::test]
async fn deleting_a_theme_takes_it_off_the_site(app: Application) -> laravel::Result<()> {
    mid_december(&app);
    let editor = User::factory().editor().create().await?;
    let natal = schedule(SeasonLook::Natal, "2026-12-01", "2026-12-26").await?;
    let imlek = theme(SeasonLook::Imlek).await?;

    app.delete(format!("/seasons/{}", imlek.id))
        .acting_as(&editor)
        .await
        .assert_redirect_to("/seasons")
        .assert_session_has("status", "Tema Imlek dihapus.");

    app.delete(format!("/seasons/{}", natal.id))
        .acting_as(&editor)
        .await
        .assert_redirect_to("/seasons")
        .assert_session_has("status", "Tema Natal dihapus. Situs kembali ke tampilan biasa.");

    assert_eq!(SeasonTheme::query().count().await?, 3);
    app.get("/").await.assert_inertia().missing("season");
    Ok(())
}

#[laravel::test]
async fn editors_put_a_theme_on_the_site_from_today(app: Application) -> laravel::Result<()> {
    mid_december(&app);
    let editor = User::factory().editor().create().await?;
    let natal = theme(SeasonLook::Natal).await?;

    app.put(schedule_path(&natal))
        .form([("starts_on", "2026-12-15"), ("ends_on", "2026-12-26")])
        .acting_as(&editor)
        .await
        .assert_redirect_to("/seasons")
        .assert_session_has("status", "Tema Natal tayang di situs sampai 26 Des 2026.");

    app.get("/").await.assert_inertia().equals("season.look", "natal");
    Ok(())
}

#[laravel::test]
async fn rescheduling_a_theme_replaces_its_window(app: Application) -> laravel::Result<()> {
    mid_december(&app);
    let admin = User::factory().admin().create().await?;
    let imlek = schedule(SeasonLook::Imlek, "2027-01-20", "2027-02-07").await?;

    app.put(schedule_path(&imlek))
        .form([("starts_on", "2027-01-27"), ("ends_on", "2027-02-08")])
        .acting_as(&admin)
        .await
        .assert_redirect_to("/seasons")
        .assert_session_has("status", "Tema Imlek dijadwalkan 27 Jan 2027 – 8 Feb 2027.");

    assert_eq!(scheduled().await?, 1);
    assert_eq!(
        theme(SeasonLook::Imlek).await?.window(),
        Some((day("2027-01-27"), day("2027-02-08")))
    );
    Ok(())
}

#[laravel::test]
async fn two_themes_never_share_a_day(app: Application) -> laravel::Result<()> {
    mid_december(&app);
    let editor = User::factory().editor().create().await?;
    schedule(SeasonLook::Imlek, "2027-01-25", "2027-02-07").await?;
    // An old window that has ended no longer stands in the way.
    schedule(SeasonLook::Lebaran, "2026-03-10", "2026-03-25").await?;
    let valentine = theme(SeasonLook::Valentine).await?;

    app.put(schedule_path(&valentine))
        .form([("starts_on", "2027-02-07"), ("ends_on", "2027-02-15")])
        .acting_as(&editor)
        .await
        .assert_invalid_messages(&[("starts_on", "Bentrok dengan jadwal Imlek (25 Jan 2027 – 7 Feb 2027)")]);

    app.put(schedule_path(&valentine))
        .form([("starts_on", "2027-02-08"), ("ends_on", "2027-02-15")])
        .acting_as(&editor)
        .await
        .assert_redirect_to("/seasons");
    Ok(())
}

/// A theme added in the dashboard takes its turn like the five the site opened with, even in a look one of them wears.
#[laravel::test]
async fn an_added_theme_clashes_and_runs_like_any_other(app: Application) -> laravel::Result<()> {
    mid_december(&app);
    let editor = User::factory().editor().create().await?;
    schedule(SeasonLook::Natal, "2026-12-01", "2026-12-26").await?;
    let hari_ibu = create!(SeasonTheme::factory() {
        name: "Hari Ibu",
        look: SeasonLook::Natal,
    })
    .await?;

    app.put(schedule_path(&hari_ibu))
        .form([("starts_on", "2026-12-20"), ("ends_on", "2026-12-22")])
        .acting_as(&editor)
        .await
        .assert_invalid_messages(&[("starts_on", "Bentrok dengan jadwal Natal (1 Des 2026 – 26 Des 2026)")]);

    app.put(schedule_path(&hari_ibu))
        .form([("starts_on", "2026-12-27"), ("ends_on", "2026-12-28")])
        .acting_as(&editor)
        .await
        .assert_session_has("status", "Tema Hari Ibu dijadwalkan 27 Des 2026 – 28 Des 2026.");

    app.travel_to("2026-12-27T03:00:00Z".parse::<Timestamp>()?);
    app.get("/")
        .await
        .assert_inertia()
        .equals("season.name", "Hari Ibu")
        .equals("season.look", "natal");
    Ok(())
}

/// Natal and Tahun Baru run back to back: the site turns from one to the other at midnight in Jakarta.
#[laravel::test]
async fn tahun_baru_follows_natal_without_a_gap(app: Application) -> laravel::Result<()> {
    mid_december(&app);
    let editor = User::factory().editor().create().await?;
    schedule(SeasonLook::Natal, "2026-12-01", "2026-12-26").await?;
    let tahun_baru = theme(SeasonLook::TahunBaru).await?;

    app.put(schedule_path(&tahun_baru))
        .form([("starts_on", "2026-12-26"), ("ends_on", "2027-01-02")])
        .acting_as(&editor)
        .await
        .assert_invalid_messages(&[("starts_on", "Bentrok dengan jadwal Natal (1 Des 2026 – 26 Des 2026)")]);

    app.put(schedule_path(&tahun_baru))
        .form([("starts_on", "2026-12-27"), ("ends_on", "2027-01-02")])
        .acting_as(&editor)
        .await
        .assert_redirect_to("/seasons")
        .assert_session_has("status", "Tema Tahun Baru dijadwalkan 27 Des 2026 – 2 Jan 2027.");

    app.travel_to("2026-12-26T16:59:00Z".parse::<Timestamp>()?);
    app.get("/").await.assert_inertia().equals("season.look", "natal");

    app.travel_to("2026-12-26T17:00:00Z".parse::<Timestamp>()?);
    app.get("/").await.assert_inertia().equals("season.look", "tahun_baru");

    app.travel_to("2027-01-02T17:00:00Z".parse::<Timestamp>()?);
    app.get("/").await.assert_inertia().missing("season");
    Ok(())
}

#[laravel::test]
async fn a_window_must_end_after_it_starts_and_not_before_today(app: Application) -> laravel::Result<()> {
    mid_december(&app);
    let editor = User::factory().editor().create().await?;
    let natal = theme(SeasonLook::Natal).await?;

    app.put(schedule_path(&natal))
        .form([("starts_on", "2026-12-20"), ("ends_on", "2026-12-18")])
        .acting_as(&editor)
        .await
        .assert_invalid_messages(&[("ends_on", "Tanggal selesai tidak boleh sebelum tanggal mulai.")]);

    app.put(schedule_path(&natal))
        .form([("starts_on", "2026-12-01"), ("ends_on", "2026-12-14")])
        .acting_as(&editor)
        .await
        .assert_invalid_messages(&[("ends_on", "Tanggal selesai sudah lewat")]);

    app.put(schedule_path(&natal))
        .form([("starts_on", ""), ("ends_on", "")])
        .acting_as(&editor)
        .await
        .assert_invalid_messages(&[
            ("starts_on", "Pilih tanggal mulai."),
            ("ends_on", "Pilih tanggal selesai."),
        ]);

    assert_eq!(scheduled().await?, 0);
    Ok(())
}

#[laravel::test]
async fn stopping_a_live_theme_brings_back_the_plain_home_page_and_keeps_the_theme(
    app: Application,
) -> laravel::Result<()> {
    mid_december(&app);
    let editor = User::factory().editor().create().await?;
    let natal = schedule(SeasonLook::Natal, "2026-12-01", "2026-12-26").await?;

    app.delete(schedule_path(&natal))
        .acting_as(&editor)
        .await
        .assert_redirect_to("/seasons")
        .assert_session_has("status", "Tema Natal dihentikan. Situs kembali ke tampilan biasa.");

    assert_eq!(theme(SeasonLook::Natal).await?.window(), None);
    app.get("/").await.assert_inertia().missing("season");
    Ok(())
}

#[laravel::test]
async fn calling_off_a_theme_that_has_not_started(app: Application) -> laravel::Result<()> {
    mid_december(&app);
    let editor = User::factory().editor().create().await?;
    let valentine = schedule(SeasonLook::Valentine, "2027-02-08", "2027-02-15").await?;

    app.delete(schedule_path(&valentine))
        .acting_as(&editor)
        .await
        .assert_session_has("status", "Jadwal tema Valentine dihapus.");
    assert_eq!(scheduled().await?, 0);
    Ok(())
}

#[laravel::test]
async fn only_admins_and_editors_run_themes(app: Application) -> laravel::Result<()> {
    let natal = theme(SeasonLook::Natal).await?;
    let own = format!("/seasons/{}", natal.id);

    for user in [
        User::factory().analyst().create().await?,
        User::factory().viewer().create().await?,
        User::factory().create().await?,
    ] {
        app.get("/seasons").acting_as(&user).await.assert_forbidden();
        app.post("/seasons")
            .form([("name", "Hari Ibu"), ("look", "kilau")])
            .acting_as(&user)
            .await
            .assert_forbidden();
        app.put(&own)
            .form([("name", "Lain"), ("look", "kilau")])
            .acting_as(&user)
            .await
            .assert_forbidden();
        app.delete(&own).acting_as(&user).await.assert_forbidden();
        app.put(schedule_path(&natal))
            .form([("starts_on", "2026-12-15"), ("ends_on", "2026-12-26")])
            .acting_as(&user)
            .await
            .assert_forbidden();
    }
    let untouched = theme(SeasonLook::Natal).await?;
    assert_eq!(untouched.name, "Natal");
    assert_eq!(untouched.window(), None);
    assert_eq!(SeasonTheme::query().count().await?, 5);

    app.get("/seasons").await.assert_redirect_to("/login");
    Ok(())
}

#[laravel::test]
async fn an_unknown_theme_is_not_found(app: Application) -> laravel::Result<()> {
    let editor = User::factory().editor().create().await?;

    app.put("/seasons/999")
        .form([("name", "Hari Ibu"), ("look", "kilau")])
        .acting_as(&editor)
        .await
        .assert_not_found();
    app.put("/seasons/999/schedule")
        .form([("starts_on", "2026-12-15"), ("ends_on", "2026-12-26")])
        .acting_as(&editor)
        .await
        .assert_not_found();
    Ok(())
}

/// The public stylesheet's design system breaks the dashboard's grids and navigation, so this page renders in
/// the dashboard's root view like every other screen behind the login. The root views are told apart by their
/// own markup, since the entry each loads is a source path under `npm run dev` and a hashed file after a build.
#[laravel::test]
async fn the_themes_page_renders_in_the_dashboard_shell(app: Application) -> laravel::Result<()> {
    let editor = User::factory().editor().create().await?;

    app.get("/seasons")
        .acting_as(&editor)
        .await
        .assert_see_html(r#"<body class="bg-white text-neutral-900 antialiased">"#)
        .assert_dont_see_html("/ens/assets/system.js");
    Ok(())
}

#[laravel::test]
async fn previewing_a_theme_with_a_scheduled_banner_post_links_to_article_preview_and_disables_caching(
    app: Application,
) -> laravel::Result<()> {
    mid_december(&app);
    let editor = User::factory().editor().create().await?;
    let natal = theme(SeasonLook::Natal).await?;
    let promo = create!(Article::factory() {
        title: "Promo Natal Segera",
        slug: "promo-natal-segera",
        published_at: at("2026-12-20T02:00:00Z"),
    })
    .await?;
    let promo_id = promo.id.to_string();

    app.put(format!("/seasons/{}", natal.id))
        .form([
            ("name", "Natal"),
            ("look", "natal"),
            ("banner_text", "Promo Natal spesial"),
            ("banner_article_id", promo_id.as_str()),
        ])
        .acting_as(&editor)
        .await
        .assert_redirect_to("/seasons");

    let response = app.get(format!("/?tema={}", natal.id)).acting_as(&editor).await;
    response
        .assert_ok()
        .assert_header("cache-control", "private, no-store")
        .assert_header("x-robots-tag", "noindex, nofollow")
        .assert_inertia()
        .equals("season.preview", true)
        .equals("season.banner.path", format!("/berita/pratinjau/{}", promo.id));
    Ok(())
}

#[laravel::test]
async fn theme_form_rejects_draft_banner_articles_and_index_exposes_linked_article_meta(
    app: Application,
) -> laravel::Result<()> {
    mid_december(&app);
    let editor = User::factory().editor().create().await?;
    let natal = theme(SeasonLook::Natal).await?;
    let own = format!("/seasons/{}", natal.id);

    let draft = create!(Article::factory().draft() { title: "Draf banner" }).await?;
    let draft_id = draft.id.to_string();
    app.put(&own)
        .from("/seasons")
        .form([
            ("name", "Natal"),
            ("look", "natal"),
            ("banner_text", "Promo draf"),
            ("banner_article_id", draft_id.as_str()),
        ])
        .acting_as(&editor)
        .await
        .assert_invalid(&["banner_article_id"]);

    let scheduled = create!(Article::factory() {
        title: "Promo Natal Segera",
        published_at: at("2026-12-20T02:00:00Z"),
    })
    .await?;
    let scheduled_id = scheduled.id.to_string();
    app.put(&own)
        .form([
            ("name", "Natal"),
            ("look", "natal"),
            ("banner_text", "Promo Natal segera"),
            ("banner_article_id", scheduled_id.as_str()),
        ])
        .acting_as(&editor)
        .await
        .assert_redirect_to("/seasons");

    app.get("/seasons")
        .acting_as(&editor)
        .await
        .assert_inertia()
        .equals("themes.0.id", natal.id)
        .equals("themes.0.bannerArticleTitle", "Promo Natal Segera")
        .equals("themes.0.bannerArticleStatus", "scheduled");
    Ok(())
}

#[laravel::test]
async fn llms_txt_includes_active_seasonal_banner(app: Application) -> laravel::Result<()> {
    mid_december(&app);
    let mut natal = schedule(SeasonLook::Natal, "2026-12-01", "2026-12-26").await?;
    update!(natal {
        banner_text: Some("Diskon Natal Desember".to_owned()),
    })
    .await?;

    app.get("/llms.txt")
        .await
        .assert_ok()
        .assert_see("## Pengumuman saat ini")
        .assert_see("Diskon Natal Desember (Tema Natal");
    Ok(())
}
