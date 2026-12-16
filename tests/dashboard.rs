mod support;

use app::models::{Role, User};
use laravel::testing::prelude::*;
use support::dataset::{self, VISITOR_A, report_now};

const RANGE: &str = "period=custom&from=2026-11-30&to=2026-12-02";

/// (path, component, deferred groups with their props in declaration order).
type Report = (
    &'static str,
    &'static str,
    &'static [(&'static str, &'static [&'static str])],
);

async fn setup(app: &Application) -> laravel::Result<()> {
    app.travel_to(report_now());
    dataset::seed().await
}

#[laravel::test]
async fn the_overview_defers_its_blocks_and_echoes_the_filters(app: Application) -> laravel::Result<()> {
    setup(&app).await?;
    let viewer = User::factory().viewer().create().await?;

    let page = app
        .get(format!("/analytics?{RANGE}&channel=PAID&compare=year"))
        .acting_as(&viewer)
        .await
        .assert_inertia();
    page.component("analytics/Overview")
        .equals("filters.period", "custom")
        .equals("filters.from", "2026-11-30")
        .equals("filters.to", "2026-12-02")
        .equals("filters.compare", "year")
        .equals("filters.compareFrom", "2025-11-30")
        .equals("filters.channel", "paid")
        .equals("filters.granularity", "day")
        .equals("filters.perPage", 25)
        .has("options.channels")
        .missing("kpis")
        .deferred("kpis", &["kpis"])
        .deferred("trend", &["trend"])
        .deferred("breakdown", &["channels", "topPages", "devices", "newVsReturning"]);

    page.load_deferred_props()
        .await
        .equals("kpis.sessions.value", 1.0)
        .equals("kpis.conversions.value", 1.0)
        .has_count("trend.points", 3)
        .has_count("channels", 1)
        .equals("channels.0.value", "paid")
        .equals("topPages.0.path", "/koleksi")
        .equals("newVsReturning.returning.sessions", 1);
    Ok(())
}

#[laravel::test]
async fn filter_options_list_the_range_values_ignoring_the_segment(app: Application) -> laravel::Result<()> {
    setup(&app).await?;
    let viewer = User::factory().viewer().create().await?;

    app.get(format!("/analytics?{RANGE}&channel=paid"))
        .acting_as(&viewer)
        .await
        .assert_inertia()
        .has_count("options.channels", 4)
        .equals("options.channels.0.value", "paid")
        .equals("options.channels.0.label", "Iklan berbayar")
        .equals("options.channels.3.value", "direct")
        .has_count("options.sources", 3)
        .equals("options.sources.0.value", "google")
        .equals("options.sources.1.value", "(direct)")
        .equals("options.sources.2.value", "instagram")
        .has_count("options.campaigns", 1)
        .equals("options.campaigns.0.value", "desember");
    Ok(())
}

#[laravel::test]
async fn invalid_filters_fall_back_to_defaults(app: Application) -> laravel::Result<()> {
    let viewer = User::factory().viewer().create().await?;
    app.travel_to(report_now());

    app.get("/analytics?period=custom&from=2026-12-02&to=2026-11-01")
        .acting_as(&viewer)
        .await
        .assert_inertia()
        .equals("filters.period", "28d")
        .equals("filters.from", "2026-11-05");
    app.get("/analytics?period=forever&compare=none")
        .acting_as(&viewer)
        .await
        .assert_inertia()
        .equals("filters.period", "28d")
        .equals("filters.compare", "none");
    Ok(())
}

#[laravel::test]
async fn report_filters_tell_when_raw_data_was_pruned(app: Application) -> laravel::Result<()> {
    let viewer = User::factory().viewer().create().await?;
    app.travel_to(report_now());

    // 395 days of retention before 2 December 2026, the same cutoff `analytics:prune` deletes before.
    for path in ["/analytics", "/analytics/visitors", "/analytics/conversions"] {
        app.get(format!("{path}?period=12m&compare=year"))
            .acting_as(&viewer)
            .await
            .assert_inertia()
            .equals("filters.retainedFrom", "2025-11-02")
            .equals("filters.compareFrom", "2024-12-03");
    }
    Ok(())
}

#[laravel::test]
async fn every_report_page_renders_its_component_and_blocks(app: Application) -> laravel::Result<()> {
    setup(&app).await?;
    let viewer = User::factory().viewer().create().await?;
    let pages: [Report; 5] = [
        (
            "acquisition",
            "analytics/Acquisition",
            &[
                ("channels", &["channels", "channelTrend"]),
                ("sources", &["sources", "referrers"]),
                ("campaigns", &["campaigns"]),
            ],
        ),
        (
            "behavior",
            "analytics/Behavior",
            &[
                ("pages", &["pages"]),
                ("entries", &["entryPages", "exitPages"]),
                ("interactions", &["interactions", "sections"]),
                ("flows", &["flows"]),
            ],
        ),
        (
            "audience",
            "analytics/Audience",
            &[
                ("geo", &["countries", "regions", "cities"]),
                ("tech", &["devices", "browsers", "os", "languages"]),
                ("heatmap", &["heatmap", "newVsReturning"]),
            ],
        ),
        (
            "conversions",
            "analytics/Conversions",
            &[
                ("goals", &["goals", "conversionTrend"]),
                ("funnel", &["funnel"]),
                ("breakdowns", &["breakdowns"]),
            ],
        ),
        ("visitors", "analytics/Visitors", &[("visitors", &["visitors"])]),
    ];

    for (path, component, groups) in pages {
        let page = app
            .get(format!("/analytics/{path}?{RANGE}"))
            .acting_as(&viewer)
            .await
            .assert_inertia();
        page.component(component).has("filters").has("options");
        for (group, props) in groups {
            page.deferred(group, props);
        }
    }

    let behavior = app
        .get(format!("/analytics/behavior?{RANGE}"))
        .acting_as(&viewer)
        .await
        .assert_inertia();
    behavior
        .load_deferred_props()
        .await
        .equals("entryPages.0.value", "/")
        .equals("flows.0.fromPath", "/")
        .equals("flows.0.toPath", "/koleksi");

    let audience = app
        .get(format!("/analytics/audience?{RANGE}"))
        .acting_as(&viewer)
        .await
        .assert_inertia();
    audience
        .load_deferred_props()
        .await
        .has_count("heatmap.cells", 168)
        .equals("cities.0.city", "Jakarta");

    let conversions = app
        .get(format!("/analytics/conversions?{RANGE}"))
        .acting_as(&viewer)
        .await
        .assert_inertia();
    conversions
        .load_deferred_props()
        .await
        .equals("funnel.1.sessions", 2)
        .equals("breakdowns.byLabel.0.value", "Tanya cincin");
    Ok(())
}

#[laravel::test]
async fn the_visitor_pages_list_and_show_the_journey(app: Application) -> laravel::Result<()> {
    setup(&app).await?;
    let viewer = User::factory().viewer().create().await?;

    app.get(format!("/analytics/visitors?{RANGE}&q=jakarta"))
        .acting_as(&viewer)
        .await
        .assert_inertia()
        .load_deferred_props()
        .await
        .equals("visitors.total", 1)
        .equals("visitors.current_page", 1)
        .equals("visitors.data.0.id", VISITOR_A)
        .equals("visitors.data.0.city", "Jakarta")
        .equals("filters.q", "jakarta");

    let page = app
        .get(format!("/analytics/visitors/{VISITOR_A}"))
        .acting_as(&viewer)
        .await
        .assert_ok()
        .assert_inertia();
    page.component("analytics/VisitorShow")
        .equals("visitor.id", VISITOR_A)
        .equals("visitor.sessionsCount", 2)
        .equals("stats.activeWeeks", 1)
        .deferred("journey", &["sessions", "journey"]);
    page.load_deferred_props()
        .await
        .has_count("journey", 2)
        .equals("journey.0.date", "2026-12-01")
        .equals("journey.1.sessions.0.events.1.path", "/koleksi")
        .equals("sessions.0.id", "s2");

    app.get("/analytics/visitors/unknown")
        .acting_as(&viewer)
        .await
        .assert_not_found();
    Ok(())
}

#[laravel::test]
async fn realtime_is_lazy_so_polling_can_reload_it(app: Application) -> laravel::Result<()> {
    setup(&app).await?;
    let viewer = User::factory().viewer().create().await?;

    let page = app.get("/analytics/realtime").acting_as(&viewer).await.assert_inertia();
    page.component("analytics/Realtime")
        .equals("realtime.today.sessions", 1)
        .equals("realtime.today.visitors", 1)
        .has_count("realtime.minutes", 30)
        .equals("realtime.events.0.name", "section_view");

    page.reload_only(&["realtime"]).await.has("realtime.generatedAt");
    Ok(())
}

#[laravel::test]
async fn viewers_cannot_export(app: Application) -> laravel::Result<()> {
    let viewer = User::factory().viewer().create().await?;

    app.get("/analytics/export?report=channels")
        .acting_as(&viewer)
        .await
        .assert_forbidden();
    app.get("/analytics/export").await.assert_redirect_to("/login");
    Ok(())
}

#[laravel::test]
async fn analysts_export_csv_and_xlsx(app: Application) -> laravel::Result<()> {
    setup(&app).await?;
    let analyst = User::factory().analyst().create().await?;

    let csv = app
        .get(format!("/analytics/export?report=channels&format=csv&{RANGE}"))
        .acting_as(&analyst)
        .await;
    csv.assert_ok()
        .assert_download("ens-analytics-channels-2026-11-30-2026-12-02.csv")
        .assert_header("content-type", "text/csv; charset=utf-8")
        .assert_header_contains("cache-control", "no-store");
    let body = csv.text();
    assert!(
        body.starts_with(
            "\u{feff}Kanal,Kunci kanal,Pengunjung,Sesi,Tampilan halaman,Rasio interaksi,Rasio pentalan,\
             Durasi rata-rata (detik),Konversi,Sesi berkonversi,Tingkat konversi,Porsi\n"
        ),
        "{body}"
    );
    assert!(body.contains("Iklan berbayar,paid,"), "{body}");

    let xlsx = app
        .get(format!("/analytics/export?report=visitors&format=xlsx&{RANGE}"))
        .acting_as(&analyst)
        .await;
    xlsx.assert_ok()
        .assert_download("ens-analytics-visitors-2026-11-30-2026-12-02.xlsx")
        .assert_header(
            "content-type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        );
    assert!(xlsx.text().starts_with("PK"));

    for report in ["overview", "sources", "campaigns", "pages", "events", "sessions"] {
        app.get(format!("/analytics/export?report={report}&{RANGE}"))
            .acting_as(&analyst)
            .await
            .assert_ok();
    }
    app.get(format!("/analytics/export?report=secrets&format=pdf&{RANGE}"))
        .acting_as(&analyst)
        .await
        .assert_download("ens-analytics-overview-2026-11-30-2026-12-02.csv");
    Ok(())
}

#[laravel::test]
async fn only_admins_manage_users(app: Application) -> laravel::Result<()> {
    let analyst = User::factory().analyst().create().await?;
    let admin = User::factory().admin().create().await?;

    app.get("/users").acting_as(&analyst).await.assert_forbidden();
    app.post("/users")
        .acting_as(&analyst)
        .form([
            ("name", "Rina"),
            ("email", "rina@enscollections.test"),
            ("role", "viewer"),
            ("password", "sangat-rahasia-1"),
        ])
        .await
        .assert_forbidden();

    app.get("/analytics/users")
        .acting_as(&admin)
        .await
        .assert_redirect_to("/users");
    app.get("/users").await.assert_redirect_to("/login");

    app.get("/users")
        .acting_as(&admin)
        .await
        .assert_header("x-robots-tag", "noindex, nofollow")
        .assert_inertia()
        .component("users/Index")
        .has_count("users", 2)
        .has_count("roles", 5)
        .equals("roles.0.value", "admin");
    Ok(())
}

#[laravel::test]
async fn admins_add_change_reset_and_remove_users(app: Application) -> laravel::Result<()> {
    let admin = User::factory().admin().create().await?;

    app.post("/users")
        .acting_as(&admin)
        .form([
            ("name", "Rina"),
            ("email", "Rina@EnsCollections.test"),
            ("role", "viewer"),
            ("password", "sangat-rahasia-1"),
        ])
        .await
        .assert_redirect_to("/users")
        .assert_session_has("status", "Pengguna rina@enscollections.test ditambahkan.");
    let rina = User::first_where(User::email.eq("rina@enscollections.test"))
        .await?
        .expect("user was created");
    assert_eq!(rina.role, Role::Viewer);

    app.post("/users")
        .acting_as(&admin)
        .from("/users")
        .form([
            ("name", "Rina"),
            ("email", "rina@enscollections.test"),
            ("role", "owner"),
            ("password", "pendek"),
        ])
        .await
        .assert_invalid(&["email", "role", "password"])
        .assert_invalid_messages(&[
            ("email", "Email ini sudah terdaftar."),
            ("role", "Pilih salah satu peran yang tersedia."),
            ("password", "Kata sandi minimal 12 karakter."),
        ]);

    app.patch(format!("/users/{}", rina.id))
        .acting_as(&admin)
        .form([("role", "analyst")])
        .await
        .assert_redirect_to("/users")
        .assert_session_has("status", "Peran rina@enscollections.test diubah menjadi Analis.");
    assert_eq!(User::find_or_fail(rina.id).await?.role, Role::Analyst);

    app.put(format!("/users/{}/password", rina.id))
        .acting_as(&admin)
        .form([("password", "kata-sandi-baru-99")])
        .await
        .assert_redirect_to("/users")
        .assert_session_has("status", "Kata sandi rina@enscollections.test diatur ulang.");
    app.post("/login")
        .form([
            ("email", "rina@enscollections.test"),
            ("password", "kata-sandi-baru-99"),
        ])
        .await
        .assert_authenticated();

    app.delete(format!("/users/{}", rina.id))
        .acting_as(&admin)
        .await
        .assert_redirect_to("/users");
    app.assert_model_missing(&rina).await;
    Ok(())
}

#[laravel::test]
async fn admins_cannot_demote_or_delete_themselves(app: Application) -> laravel::Result<()> {
    let admin = User::factory().admin().create().await?;

    app.patch(format!("/users/{}", admin.id))
        .acting_as(&admin)
        .from("/users")
        .form([("role", "viewer")])
        .await
        .assert_invalid(&["role"]);
    app.delete(format!("/users/{}", admin.id))
        .acting_as(&admin)
        .from("/users")
        .await
        .assert_invalid(&["user"]);

    assert_eq!(User::find_or_fail(admin.id).await?.role, Role::Admin);
    app.assert_model_exists(&admin).await;
    Ok(())
}

#[laravel::test]
async fn settings_show_the_tracking_configuration(app: Application) -> laravel::Result<()> {
    let viewer = User::factory().viewer().create().await?;

    app.get("/analytics/settings")
        .acting_as(&viewer)
        .await
        .assert_inertia()
        .component("analytics/Settings")
        .equals("tracking.timezone", "Asia/Jakarta")
        .has_count("goals", 4)
        .equals("goals.0.key", "whatsapp")
        .has_count("funnel", 4)
        .equals("funnel.0.rule", "Sesi dimulai")
        .has_count("channels", 7)
        .equals("channels.0.key", "paid")
        .equals(
            "channels.6.rule",
            "Tanpa tag UTM dan tanpa situs perujuk, misalnya diketik langsung atau dari bookmark",
        );
    Ok(())
}
