//! A small, fixed analytics history for report tests. Times are UTC; WIB (UTC+7) in comments.
//!
//! | session | visitor | WIB start            | channel        | notes                                   |
//! |---------|---------|----------------------|----------------|-----------------------------------------|
//! | S0      | D       | Sat 28 Nov 10:00     | direct         | previous window only                    |
//! | S1      | A       | Mon 30 Nov 23:30     | organic_search | 2 pageviews, engaged                    |
//! | S2      | A       | Tue 1 Dec 00:30      | paid           | returning, campaign, WhatsApp goal      |
//! | S3      | B       | Tue 1 Dec 10:00      | direct         | desktop bounce with a hero CTA click    |
//! | S4      | C       | Wed 2 Dec 09:00      | social         | anonymous, today, reaches the collection |

use app::models::{AnalyticsEvent, AnalyticsSession, AnalyticsVisitor};
use laravel::model::create;
use laravel::time::Timestamp;

pub const VISITOR_A: &str = "aaaaaaaa-0000-4000-8000-000000000001";
pub const VISITOR_B: &str = "bbbbbbbb-0000-4000-8000-000000000002";
pub const VISITOR_C: &str = "a_cccccccccccccccccccccccc";
pub const VISITOR_D: &str = "dddddddd-0000-4000-8000-000000000004";

/// 12:00 WIB on Wednesday 2 December 2026, the "now" of every report test.
pub fn report_now() -> Timestamp {
    at("2026-12-02T05:00:00Z")
}

pub fn at(value: &str) -> Timestamp {
    value.parse().expect("valid timestamp")
}

pub async fn seed() -> laravel::Result<()> {
    create!(AnalyticsVisitor::factory() {
        id: VISITOR_A,
        first_seen_at: at("2026-11-30T16:30:00Z"),
        last_seen_at: at("2026-11-30T17:31:00Z"),
        first_local_date: "2026-11-30",
        sessions_count: 2,
        pageviews_count: 3,
        conversions_count: 1,
        engaged_ms: 100_000,
        first_channel: "organic_search",
        first_source: "google",
        first_medium: "organic",
        city: "Jakarta",
        region: "DKI Jakarta",
    })
    .await?;
    create!(AnalyticsVisitor::factory() {
        id: VISITOR_B,
        first_seen_at: at("2026-12-01T03:00:00Z"),
        last_seen_at: at("2026-12-01T03:00:20Z"),
        first_local_date: "2026-12-01",
        device: "desktop",
        browser: "Chrome",
        os: "Windows",
        city: "Bandung",
        region: "Jawa Barat",
    })
    .await?;
    create!(AnalyticsVisitor::factory() {
        id: VISITOR_C,
        is_anonymous: true,
        first_seen_at: at("2026-12-02T02:00:00Z"),
        last_seen_at: at("2026-12-02T02:00:30Z"),
        first_local_date: "2026-12-02",
        first_channel: "social",
        first_source: "instagram",
        city: "Surabaya",
        region: "Jawa Timur",
    })
    .await?;
    create!(AnalyticsVisitor::factory() {
        id: VISITOR_D,
        first_seen_at: at("2026-11-28T03:00:00Z"),
        last_seen_at: at("2026-11-28T03:00:00Z"),
        first_local_date: "2026-11-28",
        device: "desktop",
    })
    .await?;

    let s0 = AnalyticsSession::factory()
        .started_at(at("2026-11-28T03:00:00Z"), 0)
        .create()
        .id("s0")
        .visitor_id(VISITOR_D)
        .device("desktop")
        .engaged_ms(3_000)
        .await?;
    pageview(&s0, "2026-11-28T03:00:00Z", "/", 1).await?;

    let s1 = AnalyticsSession::factory()
        .started_at(at("2026-11-30T16:30:00Z"), 120_000)
        .create()
        .id("s1")
        .visitor_id(VISITOR_A)
        .channel("organic_search")
        .source("google")
        .medium("organic")
        .exit_path("/koleksi")
        .pageviews(2)
        .engaged_ms(60_000)
        .is_engaged(true)
        .is_bounce(false)
        .city("Jakarta")
        .region("DKI Jakarta")
        .await?;
    pageview(&s1, "2026-11-30T16:30:00Z", "/", 1).await?;
    pageview(&s1, "2026-11-30T16:31:00Z", "/koleksi", 2).await?;

    let s2 = AnalyticsSession::factory()
        .started_at(at("2026-11-30T17:30:00Z"), 90_000)
        .create()
        .id("s2")
        .visitor_id(VISITOR_A)
        .session_number(2)
        .is_returning(true)
        .channel("paid")
        .source("google")
        .medium("cpc")
        .campaign("desember")
        .entry_path("/koleksi")
        .exit_path("/koleksi")
        .engaged_ms(40_000)
        .interactions(1)
        .is_engaged(true)
        .is_bounce(false)
        .conversions(1)
        .converted(true)
        .city("Jakarta")
        .region("DKI Jakarta")
        .await?;
    pageview(&s2, "2026-11-30T17:30:00Z", "/koleksi", 1).await?;
    section(&s2, "2026-11-30T17:30:10Z", "/koleksi", "koleksi").await?;
    AnalyticsEvent::factory()
        .click("whatsapp_click")
        .occurred_at(at("2026-11-30T17:31:00Z"))
        .create()
        .session_id("s2")
        .visitor_id(VISITOR_A)
        .path("/koleksi")
        .section("koleksi")
        .label("Tanya cincin")
        .await?;

    let s3 = AnalyticsSession::factory()
        .started_at(at("2026-12-01T03:00:00Z"), 0)
        .create()
        .id("s3")
        .visitor_id(VISITOR_B)
        .device("desktop")
        .browser("Chrome")
        .os("Windows")
        .engaged_ms(5_000)
        .interactions(1)
        .city("Bandung")
        .region("Jawa Barat")
        .await?;
    pageview(&s3, "2026-12-01T03:00:00Z", "/", 1).await?;
    // A CTA click before any collection view must not advance the funnel past its first step.
    AnalyticsEvent::factory()
        .click("cta_click")
        .occurred_at(at("2026-12-01T03:00:20Z"))
        .create()
        .session_id("s3")
        .visitor_id(VISITOR_B)
        .section("hero")
        .label("Lihat koleksi")
        .await?;

    let s4 = AnalyticsSession::factory()
        .started_at(at("2026-12-02T02:00:00Z"), 0)
        .create()
        .id("s4")
        .visitor_id(VISITOR_C)
        .consent("anonymous")
        .channel("social")
        .source("instagram")
        .medium("referral")
        .referrer_host("instagram.com")
        .engaged_ms(2_000)
        .city("Surabaya")
        .region("Jawa Timur")
        .await?;
    pageview(&s4, "2026-12-02T02:00:00Z", "/", 1).await?;
    section(&s4, "2026-12-02T02:00:30Z", "/", "koleksi").await?;

    Ok(())
}

async fn pageview(session: &AnalyticsSession, when: &str, path: &str, sequence: i64) -> laravel::Result<()> {
    AnalyticsEvent::factory()
        .occurred_at(at(when))
        .create()
        .session_id(&session.id)
        .visitor_id(&session.visitor_id)
        .path(path)
        .sequence(sequence)
        .await?;
    Ok(())
}

async fn section(session: &AnalyticsSession, when: &str, path: &str, name: &str) -> laravel::Result<()> {
    AnalyticsEvent::factory()
        .occurred_at(at(when))
        .create()
        .session_id(&session.id)
        .visitor_id(&session.visitor_id)
        .kind("section")
        .name("section_view")
        .path(path)
        .section(name)
        .sequence(0)
        .await?;
    Ok(())
}
