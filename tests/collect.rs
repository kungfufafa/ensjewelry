mod support;

use app::analytics::ingest::merge;
use app::models::{AnalyticsEvent, AnalyticsSession, AnalyticsVisitor};
use laravel::testing::prelude::*;
use support::{beacon, hit, morning, pageview, visitor_set_cookie};

fn app_without_cookieless_tracking() -> Application {
    app::testing::configure()
        .with_env("ANALYTICS_COOKIELESS", "false")
        .create()
}

#[laravel::test]
async fn a_pageview_records_visitor_session_and_event(app: Application) -> laravel::Result<()> {
    app.travel_to(morning());

    hit(
        &app,
        json!({
            "t": "pageview",
            "c": "granted",
            "p": "/",
            "u": "https://enscollections.test/?utm_source=Instagram&utm_medium=social&utm_campaign=lebaran&fbclid=x1",
            "r": "https://l.instagram.com/",
            "ti": "En's Collections",
            "pv": "abcd1234efgh5678",
            "sw": 390,
            "lg": "id-ID",
            "tz": "Asia/Jakarta",
        }),
    )
    .await
    .assert_no_content()
    .assert_header("cache-control", "no-store");

    let visitor = AnalyticsVisitor::query().sole().await?;
    let session = AnalyticsSession::query().sole().await?;
    let event = AnalyticsEvent::query().sole().await?;

    assert!(!visitor.is_anonymous);
    assert_eq!(visitor.first_local_date, "2026-12-01");
    assert_eq!(visitor.pageviews_count, 1);
    assert_eq!(visitor.sessions_count, 1);
    assert_eq!(session.visitor_id, visitor.id);
    assert_eq!(
        (session.device.as_str(), session.os.as_str(), session.browser.as_str()),
        ("mobile", "iOS", "Safari")
    );
    assert_eq!(session.channel, "paid");
    assert_eq!(
        (session.source.as_str(), session.medium.as_str()),
        ("instagram", "social")
    );
    assert_eq!(session.campaign, "lebaran");
    assert_eq!(session.click_id, "fbclid");
    assert_eq!(session.referrer_host, "l.instagram.com");
    assert_eq!(
        (session.local_date.as_str(), session.local_hour, session.local_dow),
        ("2026-12-01", 10, 2)
    );
    assert_eq!(session.country, "ID");
    // Without geo-IP the timezone only gives the country; a time zone is not a region.
    assert_eq!((session.region.as_str(), session.city.as_str()), ("", ""));
    assert_eq!((visitor.region.as_str(), visitor.city.as_str()), ("", ""));
    assert_eq!(session.consent, "granted");
    assert!(session.is_bounce);
    assert_eq!(event.kind, "pageview");
    assert_eq!(event.pageview_id, "abcd1234efgh5678");
    assert_eq!(event.sequence, 1);
    assert_eq!(event.session_id, session.id);
    Ok(())
}

#[laravel::test]
async fn bots_and_missing_user_agents_are_dropped(app: Application) {
    hit(&app, pageview("granted", "abcd1234efgh5678"))
        .header(
            "user-agent",
            "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
        )
        .await
        .assert_no_content();
    app.post("/api/collect")
        .header("content-type", "text/plain")
        .header("origin", laravel::config().app.url.clone())
        .body(pageview("granted", "abcd1234efgh5678").to_string())
        .await
        .assert_no_content();

    app.assert_database_empty("analytics_visitors").await;
    app.assert_database_empty("analytics_events").await;
}

#[laravel::test]
async fn hits_from_a_foreign_origin_are_dropped(app: Application) {
    beacon(&app, pageview("granted", "abcd1234efgh5678"))
        .header("origin", "https://evil.example")
        .await
        .assert_no_content();
    app.assert_database_empty("analytics_events").await;

    hit(&app, pageview("granted", "abcd1234efgh5678"))
        .await
        .assert_no_content();
    app.assert_database_count("analytics_events", 1).await;
}

#[laravel::test]
async fn hits_without_an_origin_are_dropped(app: Application) {
    beacon(&app, pageview("granted", "abcd1234efgh5678"))
        .await
        .assert_no_content();
    beacon(&app, json!({ "t": "consent", "c": "granted" }))
        .await
        .assert_no_content();

    app.assert_database_empty("analytics_visitors").await;
    app.assert_database_empty("analytics_events").await;
}

#[laravel::test]
async fn prefetch_requests_are_dropped(app: Application) {
    hit(&app, pageview("granted", "abcd1234efgh5678"))
        .header("purpose", "prefetch")
        .await
        .assert_no_content();
    app.assert_database_empty("analytics_events").await;
}

#[laravel::test]
async fn malformed_payloads_are_rejected(app: Application) {
    app.post("/api/collect")
        .header("content-type", "text/plain")
        .header("user-agent", support::IPHONE)
        .header("origin", laravel::config().app.url.clone())
        .body("not json")
        .await
        .assert_unprocessable();
    hit(&app, json!({ "t": "teleport" })).await.assert_unprocessable();
    hit(&app, json!({ "t": "pageview", "c": "maybe" }))
        .await
        .assert_unprocessable();
    app.assert_database_empty("analytics_events").await;
}

#[laravel::test]
async fn oversized_payloads_are_rejected(app: Application) {
    let mut body = pageview("granted", "abcd1234efgh5678");
    body["ti"] = json!("x".repeat(9 * 1024));

    hit(&app, body).await.assert_status(413);
}

#[laravel::test]
async fn consent_issues_a_persistent_visitor_cookie_that_is_reused(app: Application) -> laravel::Result<()> {
    app.travel_to(morning());

    let first = hit(&app, pageview("granted", "abcd1234efgh5678")).await;
    first.assert_no_content().assert_cookie_present("ens_vid");
    let header = visitor_set_cookie(&first).expect("ens_vid is set");
    for attribute in ["HttpOnly", "SameSite=Lax", "Path=/", "Max-Age=34560000"] {
        assert!(header.contains(attribute), "{header} lacks {attribute}");
    }
    assert!(!header.contains("Secure"));
    let id = first.cookie("ens_vid").expect("cookie value");
    assert_eq!(AnalyticsVisitor::query().sole().await?.id, id);

    app.travel(5.minutes());
    let second = hit(&app, pageview("granted", "bcde2345fghi6789"))
        .cookie("ens_vid", &id)
        .await;
    second.assert_no_content();
    assert!(
        visitor_set_cookie(&second).is_none(),
        "the cookie is refreshed at most once a day"
    );

    app.travel(1.day());
    let next_day = hit(&app, pageview("granted", "cdef3456ghij7890"))
        .cookie("ens_vid", &id)
        .await;
    next_day.assert_cookie("ens_vid", &id);

    app.assert_database_count("analytics_visitors", 1).await;
    assert_eq!(AnalyticsVisitor::find_or_fail(id.as_str()).await?.pageviews_count, 3);
    Ok(())
}

#[laravel::test]
async fn anonymous_visitors_get_no_cookie_and_change_every_day(app: Application) -> laravel::Result<()> {
    app.travel_to(morning());

    let first = hit(&app, pageview("pending", "abcd1234efgh5678")).await;
    first.assert_no_content();
    assert!(visitor_set_cookie(&first).is_none());

    app.travel(10.minutes());
    hit(&app, pageview("denied", "bcde2345fghi6789"))
        .await
        .assert_no_content();

    let visitor = AnalyticsVisitor::query().sole().await?;
    assert!(visitor.is_anonymous);
    assert!(visitor.id.starts_with("a_"));
    assert_eq!(visitor.id.len(), 26);
    assert_eq!(AnalyticsSession::query().sole().await?.consent, "anonymous");

    app.travel(1.day());
    hit(&app, pageview("pending", "cdef3456ghij7890"))
        .await
        .assert_no_content();

    app.assert_database_count("analytics_visitors", 2).await;
    Ok(())
}

#[laravel::test]
async fn accepting_consent_merges_todays_anonymous_visitor(app: Application) -> laravel::Result<()> {
    app.travel_to(morning());
    hit(&app, pageview("pending", "abcd1234efgh5678"))
        .await
        .assert_no_content();
    let anonymous = AnalyticsVisitor::query().sole().await?;

    app.travel(1.minute());
    let consent = hit(&app, json!({ "t": "consent", "c": "granted" })).await;
    let id = consent.cookie("ens_vid").expect("consent issues the cookie");

    app.travel(1.minute());
    hit(&app, pageview("granted", "bcde2345fghi6789"))
        .cookie("ens_vid", &id)
        .await
        .assert_no_content();

    let visitor = AnalyticsVisitor::query().sole().await?;
    assert_eq!(visitor.id, id);
    assert!(!visitor.is_anonymous);
    assert_eq!(visitor.first_seen_at, anonymous.first_seen_at);
    assert_eq!(visitor.pageviews_count, 2);
    let session = AnalyticsSession::query().sole().await?;
    assert_eq!(session.visitor_id, id);
    assert_eq!(session.pageviews, 2);
    assert_eq!(
        AnalyticsEvent::query()
            .filter(AnalyticsEvent::visitor_id.eq(id.as_str()))
            .count()
            .await?,
        2
    );
    Ok(())
}

#[laravel::test]
async fn merging_into_an_existing_visitor_adds_counters_and_renumbers_sessions(
    app: Application,
) -> laravel::Result<()> {
    app.travel_to(morning());
    let first = hit(&app, pageview("granted", "abcd1234efgh5678")).await;
    let id = first.cookie("ens_vid").expect("cookie");

    app.travel(2.hours());
    hit(&app, pageview("pending", "bcde2345fghi6789"))
        .await
        .assert_no_content();
    let anonymous = AnalyticsVisitor::query()
        .filter(AnalyticsVisitor::is_anonymous.eq(true))
        .sole()
        .await?;

    merge(&anonymous.id, &id, laravel::now().timestamp()).await?;

    let visitor = AnalyticsVisitor::query().sole().await?;
    assert_eq!(visitor.id, id);
    assert_eq!(visitor.pageviews_count, 2);
    assert_eq!(visitor.sessions_count, 2);
    let numbers: Vec<(i64, bool)> = AnalyticsSession::query()
        .order_by(AnalyticsSession::started_at.asc())
        .get()
        .await?
        .into_iter()
        .map(|session| (session.session_number, session.is_returning))
        .collect();
    assert_eq!(numbers, [(1, false), (2, true)]);
    Ok(())
}

#[laravel::test]
async fn a_consented_visitor_never_absorbs_someone_else_on_the_same_ip_and_ua(app: Application) -> laravel::Result<()> {
    app.travel_to(morning());
    let first = hit(&app, pageview("granted", "abcd1234efgh5678")).await;
    let id = first.cookie("ens_vid").expect("cookie");

    app.travel(1.minute());
    hit(&app, pageview("denied", "bcde2345fghi6789"))
        .await
        .assert_no_content();
    let anonymous = AnalyticsVisitor::query()
        .filter(AnalyticsVisitor::is_anonymous.eq(true))
        .sole()
        .await?;

    app.travel(1.minute());
    hit(&app, pageview("granted", "cdef3456ghij7890"))
        .cookie("ens_vid", &id)
        .await
        .assert_no_content();
    hit(
        &app,
        json!({ "t": "engagement", "c": "granted", "pv": "cdef3456ghij7890", "e": 15000 }),
    )
    .cookie("ens_vid", &id)
    .await
    .assert_no_content();
    hit(&app, json!({ "t": "consent", "c": "granted" }))
        .cookie("ens_vid", &id)
        .await
        .assert_no_content();

    app.assert_database_count("analytics_visitors", 2).await;
    let untouched = AnalyticsVisitor::find(anonymous.id.as_str())
        .await?
        .expect("anonymous visitor kept");
    assert_eq!(untouched.pageviews_count, 1);
    assert_eq!(
        AnalyticsSession::query()
            .filter(AnalyticsSession::visitor_id.eq(anonymous.id.as_str()))
            .count()
            .await?,
        1
    );
    assert_eq!(
        AnalyticsVisitor::find(id.as_str())
            .await?
            .expect("consented visitor")
            .pageviews_count,
        2
    );
    Ok(())
}

fn consent_hit(consent: &str, pageview_id: &str) -> serde_json::Value {
    let mut body = pageview(consent, pageview_id);
    body["t"] = json!("consent");
    body
}

fn whatsapp_click(consent: &str, pageview_id: &str) -> serde_json::Value {
    json!({ "t": "click", "c": consent, "pv": pageview_id, "n": "whatsapp_click", "h": "https://wa.me/62812" })
}

#[laravel::test]
async fn accepting_consent_with_page_context_does_not_count_the_page_twice(app: Application) -> laravel::Result<()> {
    app.travel_to(morning());
    hit(&app, pageview("pending", "abcd1234efgh5678"))
        .await
        .assert_no_content();

    app.travel(1.minute());
    let consent = hit(&app, consent_hit("granted", "abcd1234efgh5678")).await;
    let id = consent.cookie("ens_vid").expect("consent issues the cookie");

    let session = AnalyticsSession::query().sole().await?;
    assert_eq!(session.visitor_id, id);
    assert_eq!(session.pageviews, 1);
    app.assert_database_count("analytics_events", 1).await;
    Ok(())
}

#[laravel::test(app = app_without_cookieless_tracking)]
async fn without_cookieless_mode_accepting_consent_opens_the_session(app: Application) -> laravel::Result<()> {
    app.travel_to(morning());
    hit(&app, pageview("pending", "abcd1234efgh5678"))
        .await
        .assert_no_content();
    app.assert_database_empty("analytics_sessions").await;

    let consent = hit(&app, consent_hit("granted", "abcd1234efgh5678")).await;
    let id = consent.cookie("ens_vid").expect("consent issues the cookie");
    hit(&app, whatsapp_click("granted", "abcd1234efgh5678"))
        .cookie("ens_vid", &id)
        .await
        .assert_no_content();

    let session = AnalyticsSession::query().sole().await?;
    assert_eq!(session.visitor_id, id);
    assert_eq!((session.pageviews, session.conversions), (1, 1));
    Ok(())
}

#[laravel::test]
async fn revoking_consent_mid_visit_keeps_tracking_anonymously(app: Application) -> laravel::Result<()> {
    app.travel_to(morning());
    let first = hit(&app, pageview("granted", "abcd1234efgh5678")).await;
    let id = first.cookie("ens_vid").expect("cookie");

    app.travel(1.minute());
    hit(&app, consent_hit("denied", "abcd1234efgh5678"))
        .cookie("ens_vid", &id)
        .await
        .assert_no_content()
        .assert_cookie_expired("ens_vid");
    hit(&app, whatsapp_click("denied", "abcd1234efgh5678"))
        .await
        .assert_no_content();

    let anonymous = AnalyticsSession::query()
        .filter(AnalyticsSession::consent.eq("anonymous"))
        .sole()
        .await?;
    assert_eq!((anonymous.pageviews, anonymous.conversions), (1, 1));
    Ok(())
}

#[laravel::test]
async fn denying_consent_expires_the_visitor_cookie(app: Application) {
    hit(&app, json!({ "t": "consent", "c": "denied" }))
        .cookie("ens_vid", laravel::str::uuid().to_string())
        .await
        .assert_no_content()
        .assert_cookie_expired("ens_vid");
    app.assert_database_empty("analytics_visitors").await;
}

#[laravel::test(app = app_without_cookieless_tracking)]
async fn without_cookieless_mode_unconsented_hits_are_not_stored(app: Application) {
    hit(&app, pageview("pending", "abcd1234efgh5678"))
        .await
        .assert_no_content();
    app.assert_database_empty("analytics_visitors").await;
    app.assert_database_empty("analytics_events").await;
}

fn phone_click(pageview_id: &str, showroom: &str) -> serde_json::Value {
    json!({
        "t": "click",
        "c": "pending",
        "pv": pageview_id,
        "n": "phone_click",
        "l": format!("Telepon showroom {showroom}"),
        "h": "tel:+628112436363",
        "s": "showroom",
    })
}

#[laravel::test]
async fn a_phone_click_converts_the_phone_goal(app: Application) -> laravel::Result<()> {
    app.travel_to(morning());
    hit(&app, pageview("pending", "abcd1234efgh5678"))
        .await
        .assert_no_content();

    app.travel(10.seconds());
    hit(&app, phone_click("abcd1234efgh5678", "CSB Mall"))
        .await
        .assert_no_content();

    let click = AnalyticsEvent::query()
        .filter(AnalyticsEvent::kind.eq("click"))
        .sole()
        .await?;
    assert_eq!(click.name, "phone_click");
    assert_eq!(click.goal, "phone");
    assert_eq!(click.label, "Telepon showroom CSB Mall");
    assert_eq!(click.section, "showroom");
    assert_eq!(click.target, "tel:+628112436363");
    let session = AnalyticsSession::query().sole().await?;
    assert_eq!((session.conversions, session.interactions), (1, 1));
    assert!(session.converted);
    Ok(())
}

#[laravel::test]
async fn a_phone_click_without_a_session_is_dropped(app: Application) {
    hit(&app, phone_click("abcd1234efgh5678", "Karanggetas"))
        .await
        .assert_no_content();

    app.assert_database_empty("analytics_events").await;
}
