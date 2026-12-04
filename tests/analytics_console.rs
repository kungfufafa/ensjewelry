use app::analytics::rollup;
use app::models::{AnalyticsEvent, AnalyticsSession, AnalyticsVisitor, Role, User};
use laravel::db::{self, col, values};
use laravel::model::create;
use laravel::testing::prelude::*;
use laravel::time::{Timestamp, civil};

fn noon() -> Timestamp {
    "2026-12-01T05:00:00Z".parse().expect("valid timestamp")
}

#[laravel::test]
async fn users_create_makes_a_user_with_a_role(app: Application) -> laravel::Result<()> {
    app.command("users:create --name=Rina --email=Rina@EnsCollections.test --role=analyst --password=sangat-rahasia-1")
        .await
        .assert_successful();

    let user = User::first_where(User::email.eq("rina@enscollections.test"))
        .await?
        .expect("user exists");
    assert_eq!(user.role, Role::Analyst);
    assert_eq!(user.name, "Rina");
    Ok(())
}

#[laravel::test]
async fn users_create_prompts_for_the_password_and_rejects_short_ones(app: Application) {
    app.command("users:create --name=Budi --email=budi@enscollections.test")
        .expects_password("Kata sandi", "panjang-sekali-123")
        .await
        .assert_successful();
    app.assert_database_has(
        "users",
        json!({ "email": "budi@enscollections.test", "role": "viewer" }),
    )
    .await;

    app.command("users:create --name=Ani --email=ani@enscollections.test --password=pendek")
        .await
        .assert_failed();
    app.command("users:create --name=Budi --email=budi@enscollections.test --password=panjang-sekali-123")
        .await
        .assert_failed();
    app.command("users:create --name=Ani --email=ani@enscollections.test --role=owner --password=panjang-sekali-123")
        .await
        .assert_failed();
    app.assert_database_missing("users", json!({ "email": "ani@enscollections.test" }))
        .await;
}

#[laravel::test]
async fn users_role_changes_a_role(app: Application) -> laravel::Result<()> {
    let user = User::factory().staff().create().await?;

    app.command_args(["users:role", user.email.as_str(), "admin"])
        .await
        .assert_successful();
    assert_eq!(User::find_or_fail(user.id).await?.role, Role::Admin);

    app.command("users:role nobody@enscollections.test viewer")
        .await
        .assert_failed();
    Ok(())
}

#[laravel::test]
async fn prune_deletes_old_raw_rows_but_keeps_rollups(app: Application) -> laravel::Result<()> {
    app.travel_to(noon());
    let old = laravel::now().minus(400.days()).timestamp();

    let stale = create!(AnalyticsVisitor::factory() { last_seen_at: old, first_seen_at: old }).await?;
    let fresh = AnalyticsVisitor::factory().create().await?;
    let old_session = AnalyticsSession::factory()
        .started_at(old, 0)
        .create()
        .visitor_id(&stale.id)
        .await?;
    AnalyticsEvent::factory()
        .occurred_at(old)
        .create()
        .session_id(&old_session.id)
        .await?;
    let new_session = AnalyticsSession::factory().create().visitor_id(&fresh.id).await?;
    AnalyticsEvent::factory().create().session_id(&new_session.id).await?;
    db::table("analytics_daily_stats")
        .insert(values! { local_date: old_session.local_date.as_str(), dimension: "total", value: "", sessions: 1 })
        .await?;
    for day in ["2026-11-20", "2026-11-30", "2026-12-01"] {
        db::table("analytics_salts")
            .insert(values! { day: day, salt: "s" })
            .await?;
    }

    app.command("analytics:prune").await.assert_successful();

    app.assert_model_missing(&stale).await;
    app.assert_model_exists(&fresh).await;
    app.assert_model_missing(&old_session).await;
    app.assert_model_exists(&new_session).await;
    app.assert_database_count("analytics_events", 1).await;
    app.assert_database_count("analytics_daily_stats", 1).await;
    let salts: Vec<String> = db::table("analytics_salts").order_by("day").pluck("day").await?;
    assert_eq!(salts, ["2026-11-30", "2026-12-01"]);
    Ok(())
}

#[laravel::test]
async fn rollup_matches_the_raw_tables_and_is_idempotent(app: Application) -> laravel::Result<()> {
    app.travel_to(noon());
    let now = laravel::now().timestamp();

    let returning = AnalyticsVisitor::factory().create().await?;
    let newcomer = AnalyticsVisitor::factory().create().await?;
    let engaged = create!(AnalyticsSession::factory() {
        visitor_id: &returning.id,
        session_number: 2,
        is_returning: true,
        channel: "organic_search",
        pageviews: 2,
        is_engaged: true,
        is_bounce: false,
        duration_ms: 60_000,
        engaged_ms: 30_000,
        conversions: 1,
        converted: true,
    })
    .await?;
    create!(AnalyticsSession::factory() { visitor_id: &newcomer.id, engaged_ms: 4_000, duration_ms: 0 }).await?;
    for _ in 0..2 {
        create!(AnalyticsEvent::factory() { session_id: &engaged.id, visitor_id: &returning.id }).await?;
    }
    AnalyticsEvent::factory()
        .click("whatsapp_click")
        .create()
        .session_id(&engaged.id)
        .visitor_id(&returning.id)
        .await?;

    app.command("analytics:rollup --from=2026-12-01")
        .await
        .assert_successful();
    app.command("analytics:rollup --from=2026-12-01 --to=2026-12-01")
        .await
        .assert_successful();

    let date = civil::date(2026, 12, 1);
    let raw = rollup::compute(date).await?;
    let stored = db::table("analytics_daily_stats")
        .filter(col("local_date").eq("2026-12-01"))
        .count()
        .await?;
    assert_eq!(stored, raw.len() as u64);

    let total = &raw[&("total".to_owned(), String::new())];
    assert_eq!((total.visitors, total.new_visitors, total.sessions), (2, 1, 2));
    assert_eq!((total.pageviews, total.engaged_sessions, total.bounces), (2, 1, 1));
    assert_eq!((total.duration_ms, total.engaged_ms), (64_000, 34_000));
    assert_eq!((total.conversions, total.converted_sessions), (1, 1));
    assert_eq!(raw[&("channel".to_owned(), "organic_search".to_owned())].sessions, 1);
    assert_eq!(raw[&("returning".to_owned(), "returning".to_owned())].visitors, 1);

    let row: (i64, i64, i64) = db::table("analytics_daily_stats")
        .select(["visitors", "sessions", "pageviews"])
        .filter(col("local_date").eq("2026-12-01") & col("dimension").eq("total"))
        .first()
        .await?
        .expect("total row");
    assert_eq!(row, (2, 2, 2));
    let _ = now;
    Ok(())
}

#[laravel::test]
async fn rollup_counts_visitors_once_and_events_after_midnight_by_their_session(
    app: Application,
) -> laravel::Result<()> {
    app.travel_to(noon());
    let before_midnight: Timestamp = "2026-11-30T16:50:00Z".parse().expect("valid timestamp");
    let after_midnight: Timestamp = "2026-11-30T17:10:00Z".parse().expect("valid timestamp");

    let visitor = AnalyticsVisitor::factory().create().await?;
    for session_number in [1, 2] {
        create!(AnalyticsSession::factory() { visitor_id: &visitor.id, session_number: session_number, channel: "paid" })
            .await?;
    }
    let late = AnalyticsSession::factory()
        .started_at(before_midnight, 0)
        .create()
        .channel("social")
        .await?;
    AnalyticsEvent::factory()
        .occurred_at(after_midnight)
        .create()
        .session_id(&late.id)
        .await?;
    AnalyticsEvent::factory()
        .click("product_click")
        .occurred_at(after_midnight)
        .create()
        .session_id(&late.id)
        .await?;

    let raw = rollup::compute(civil::date(2026, 12, 1)).await?;

    let paid = &raw[&("channel".to_owned(), "paid".to_owned())];
    assert_eq!(
        (paid.visitors, paid.new_visitors, paid.sessions, paid.pageviews),
        (1, 1, 2, 0)
    );
    let social = &raw[&("channel".to_owned(), "social".to_owned())];
    assert_eq!((social.visitors, social.sessions, social.pageviews), (0, 0, 1));
    let total = &raw[&("total".to_owned(), String::new())];
    assert_eq!(
        (total.visitors, total.sessions, total.pageviews, total.conversions),
        (1, 2, 1, 0)
    );
    Ok(())
}

#[laravel::test]
async fn backfilling_past_the_retention_window_keeps_the_old_rollups(app: Application) -> laravel::Result<()> {
    app.travel_to(noon());
    db::table("analytics_daily_stats")
        .insert(values! { local_date: "2025-01-10", dimension: "total", value: "", sessions: 7 })
        .await?;

    app.command("analytics:rollup --from=2025-01-01 --to=2025-01-31")
        .await
        .assert_successful()
        .assert_error_output_contains("masa simpan");
    rollup::rollup(civil::date(2025, 1, 1), civil::date(2025, 1, 31)).await?;

    let sessions: Vec<i64> = db::table("analytics_daily_stats")
        .filter(col("local_date").eq("2025-01-10"))
        .pluck("sessions")
        .await?;
    assert_eq!(sessions, [7]);
    Ok(())
}
