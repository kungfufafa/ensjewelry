mod support;

use app::models::{AnalyticsEvent, AnalyticsSession, AnalyticsVisitor};
use laravel::testing::prelude::*;
use support::{hit, morning, pageview};

async fn start(app: &Application) -> String {
    app.travel_to(morning());
    let response = hit(app, pageview("granted", "abcd1234efgh5678")).await;
    response.assert_no_content();
    response.cookie("ens_vid").expect("visitor cookie")
}

#[laravel::test]
async fn activity_within_thirty_minutes_continues_the_session(app: Application) -> laravel::Result<()> {
    let id = start(&app).await;

    app.travel(29.minutes());
    hit(&app, pageview("granted", "bcde2345fghi6789"))
        .cookie("ens_vid", &id)
        .await;

    let session = AnalyticsSession::query().sole().await?;
    assert_eq!(session.pageviews, 2);
    assert_eq!(session.duration_ms, 29 * 60 * 1000);
    assert!(session.is_engaged);
    assert!(!session.is_bounce);
    let sequences: Vec<i64> = AnalyticsEvent::query()
        .order_by(AnalyticsEvent::id.asc())
        .get()
        .await?
        .into_iter()
        .map(|event| event.sequence)
        .collect();
    assert_eq!(sequences, [1, 2]);
    Ok(())
}

#[laravel::test]
async fn inactivity_over_thirty_minutes_starts_a_returning_session(app: Application) -> laravel::Result<()> {
    let id = start(&app).await;

    app.travel(31.minutes());
    hit(&app, pageview("granted", "bcde2345fghi6789"))
        .cookie("ens_vid", &id)
        .await;

    let sessions = AnalyticsSession::query()
        .order_by(AnalyticsSession::started_at.asc())
        .get()
        .await?;
    assert_eq!(sessions.len(), 2);
    assert_eq!((sessions[1].session_number, sessions[1].is_returning), (2, true));
    assert!(!sessions[0].is_returning);
    assert_eq!(AnalyticsVisitor::find_or_fail(id.as_str()).await?.sessions_count, 2);
    Ok(())
}

#[laravel::test]
async fn a_new_campaign_mid_session_starts_a_new_session(app: Application) -> laravel::Result<()> {
    let id = start(&app).await;

    app.travel(2.minutes());
    let mut campaign = pageview("granted", "bcde2345fghi6789");
    campaign["u"] = json!("https://enscollections.test/?utm_source=newsletter&utm_medium=email&utm_campaign=desember");
    hit(&app, campaign.clone()).cookie("ens_vid", &id).await;

    app.travel(1.minute());
    campaign["pv"] = json!("cdef3456ghij7890");
    hit(&app, campaign).cookie("ens_vid", &id).await;

    let sessions = AnalyticsSession::query()
        .order_by(AnalyticsSession::started_at.asc())
        .get()
        .await?;
    assert_eq!(sessions.len(), 2);
    assert_eq!(sessions[1].channel, "email");
    assert_eq!(sessions[1].campaign, "desember");
    assert_eq!(sessions[1].pageviews, 2);
    Ok(())
}

#[laravel::test]
async fn engagement_uses_max_semantics_and_marks_engaged_at_ten_seconds(app: Application) -> laravel::Result<()> {
    let id = start(&app).await;
    let engagement = |ms: i64, depth: i64| json!({ "t": "engagement", "c": "granted", "p": "/", "pv": "abcd1234efgh5678", "e": ms, "d": depth });

    app.travel(5.seconds());
    hit(&app, engagement(6_000, 40))
        .cookie("ens_vid", &id)
        .await
        .assert_no_content();
    let session = AnalyticsSession::query().sole().await?;
    assert_eq!(session.engaged_ms, 6_000);
    assert!(!session.is_engaged);
    assert!(session.is_bounce);

    app.travel(5.seconds());
    hit(&app, engagement(4_000, 20)).cookie("ens_vid", &id).await;
    assert_eq!(AnalyticsSession::query().sole().await?.engaged_ms, 6_000);

    app.travel(5.seconds());
    hit(&app, engagement(10_500, 75)).cookie("ens_vid", &id).await;
    let session = AnalyticsSession::query().sole().await?;
    assert_eq!(session.engaged_ms, 10_500);
    assert_eq!(session.max_scroll, 75);
    assert!(session.is_engaged);
    assert!(!session.is_bounce);
    assert_eq!(session.duration_ms, 15_000);

    let event = AnalyticsEvent::query().sole().await?;
    assert_eq!((event.engaged_ms, event.scroll_depth), (10_500, 75));
    assert_eq!(AnalyticsVisitor::find_or_fail(id.as_str()).await?.engaged_ms, 10_500);
    Ok(())
}

#[laravel::test]
async fn an_interaction_clears_the_bounce_without_engaging(app: Application) -> laravel::Result<()> {
    let id = start(&app).await;

    app.travel(3.seconds());
    hit(
        &app,
        json!({ "t": "click", "c": "granted", "p": "/", "pv": "abcd1234efgh5678", "n": "nav_click", "l": "Koleksi", "h": "#koleksi" }),
    )
    .cookie("ens_vid", &id)
    .await
    .assert_no_content();

    let session = AnalyticsSession::query().sole().await?;
    assert_eq!(session.interactions, 1);
    assert!(!session.is_engaged);
    assert!(!session.is_bounce);
    Ok(())
}

#[laravel::test]
async fn a_goal_click_counts_as_a_conversion(app: Application) -> laravel::Result<()> {
    let id = start(&app).await;

    app.travel(4.seconds());
    hit(
        &app,
        json!({
            "t": "click",
            "c": "granted",
            "p": "/",
            "pv": "abcd1234efgh5678",
            "n": "whatsapp_click",
            "l": "Cincin nikah silver berlian",
            "h": "https://wa.me/6285000000000?text=Halo%20saya%20mau%20tanya",
            "s": "cincin-nikah",
        }),
    )
    .cookie("ens_vid", &id)
    .await;

    let click = AnalyticsEvent::query()
        .filter(AnalyticsEvent::kind.eq("click"))
        .sole()
        .await?;
    assert_eq!(click.goal, "whatsapp");
    assert_eq!(click.target, "https://wa.me/6285000000000");
    assert_eq!(click.label, "Cincin nikah silver berlian");
    assert_eq!(click.section, "cincin-nikah");
    let session = AnalyticsSession::query().sole().await?;
    assert_eq!(
        (session.conversions, session.converted, session.is_engaged),
        (1, true, true)
    );
    let visitor = AnalyticsVisitor::find_or_fail(id.as_str()).await?;
    assert_eq!((visitor.conversions_count, visitor.events_count), (1, 1));
    Ok(())
}

#[laravel::test]
async fn section_views_are_counted_once_per_pageview(app: Application) -> laravel::Result<()> {
    let id = start(&app).await;
    let section = json!({ "t": "section", "c": "granted", "p": "/", "pv": "abcd1234efgh5678", "s": "koleksi" });

    for _ in 0..3 {
        app.travel(1.second());
        hit(&app, section.clone())
            .cookie("ens_vid", &id)
            .await
            .assert_no_content();
    }

    let views = AnalyticsEvent::query()
        .filter(AnalyticsEvent::kind.eq("section"))
        .get()
        .await?;
    assert_eq!(views.len(), 1);
    assert_eq!(views[0].name, "section_view");
    assert_eq!(AnalyticsSession::query().sole().await?.interactions, 0);
    Ok(())
}

#[laravel::test]
async fn hits_without_an_active_session_are_dropped(app: Application) {
    hit(
        &app,
        json!({ "t": "click", "c": "granted", "p": "/", "pv": "abcd1234efgh5678", "n": "whatsapp_click" }),
    )
    .await
    .assert_no_content();

    app.assert_database_empty("analytics_events").await;
    app.assert_database_empty("analytics_sessions").await;
}
