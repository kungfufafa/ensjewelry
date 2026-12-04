//! Visitor list and visitor profile with the journey timeline.

use std::collections::BTreeSet;

use laravel::db::FromRow;
use laravel::pagination::Paginator;
use laravel::time::{Timestamp, civil};
use serde::{Deserialize, Serialize};

use super::filters::week_start;
use super::{ReportFilters, Sql, ratio};
use crate::models::{AnalyticsEvent, AnalyticsSession, AnalyticsVisitor};

/// Allowed `sort` values mapped to their columns.
pub const SORTS: &[(&str, &str)] = &[
    ("id", "v.id"),
    ("firstSeenAt", "v.first_seen_at"),
    ("lastSeenAt", "v.last_seen_at"),
    ("sessions", "v.sessions_count"),
    ("pageviews", "v.pageviews_count"),
    ("engagedMs", "v.engaged_ms"),
    ("conversions", "v.conversions_count"),
    ("firstChannel", "v.first_channel"),
    ("firstSource", "v.first_source"),
    ("device", "v.device"),
    ("browser", "v.browser"),
    ("country", "v.country"),
    ("city", "v.city"),
];

const SEARCHABLE: &[&str] = &[
    "v.city",
    "v.region",
    "v.country",
    "v.first_source",
    "v.first_campaign",
    "v.first_landing_path",
];
pub const EXPORT_LIMIT: u64 = 100_000;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct VisitorRow {
    pub id: String,
    pub is_anonymous: bool,
    pub first_seen_at: Timestamp,
    pub last_seen_at: Timestamp,
    pub sessions: i64,
    pub pageviews: i64,
    pub engaged_ms: i64,
    pub conversions: i64,
    pub first_channel: String,
    pub first_source: String,
    pub first_campaign: String,
    pub first_landing_path: String,
    pub device: String,
    pub browser: String,
    pub os: String,
    pub country: String,
    pub region: String,
    pub city: String,
}

/// Visitors with at least one session in the range matching the segment (and the visitors-page extras).
fn push_scope(sql: &mut Sql, filters: &ReportFilters) {
    let sessions_in_range = |sql: &mut Sql, converted: bool| {
        sql.push("SELECT s.visitor_id FROM analytics_sessions s");
        super::stats::push_session_scope(sql, filters);
        if converted {
            sql.push(" AND s.converted = 1");
        }
    };

    sql.push(" WHERE v.id IN (");
    sessions_in_range(sql, filters.converted.as_deref() == Some("yes"));
    sql.push(")");
    if filters.converted.as_deref() == Some("no") {
        sql.push(" AND v.id NOT IN (");
        sessions_in_range(sql, true);
        sql.push(")");
    }

    if let Some(q) = &filters.q {
        let needle = q.to_lowercase();
        sql.push(" AND (instr(v.id, ").bind(q.clone()).push(") = 1");
        for column in SEARCHABLE {
            sql.push(&format!(" OR instr(lower({column}), "))
                .bind(needle.clone())
                .push(") > 0");
        }
        sql.push(")");
    }
}

fn order(filters: &ReportFilters) -> String {
    let column = SORTS
        .iter()
        .find(|(key, _)| *key == filters.sort)
        .map_or("v.last_seen_at", |(_, column)| column);
    let dir = if filters.dir == "asc" { "ASC" } else { "DESC" };

    format!(" ORDER BY {column} {dir}, v.id {dir}")
}

const COLUMNS: &str = "SELECT v.id, v.is_anonymous, v.first_seen_at, v.last_seen_at, v.sessions_count AS sessions,
        v.pageviews_count AS pageviews, v.engaged_ms, v.conversions_count AS conversions, v.first_channel,
        v.first_source, v.first_campaign, v.first_landing_path, v.device, v.browser, v.os, v.country, v.region,
        v.city
 FROM analytics_visitors v";

/// Query string pairs that page links keep, so paging preserves the filters.
fn link_query(filters: &ReportFilters) -> Vec<(&'static str, Option<String>)> {
    let segment = &filters.segment;

    vec![
        ("period", Some(filters.period.clone())),
        ("from", (filters.period == "custom").then(|| filters.from.to_string())),
        ("to", (filters.period == "custom").then(|| filters.to.to_string())),
        ("compare", Some(filters.compare.clone())),
        ("channel", segment.channel.clone()),
        ("source", segment.source.clone()),
        ("medium", segment.medium.clone()),
        ("campaign", segment.campaign.clone()),
        ("device", segment.device.clone()),
        ("browser", segment.browser.clone()),
        ("os", segment.os.clone()),
        ("country", segment.country.clone()),
        ("landing", segment.landing.clone()),
        ("visitor_type", segment.visitor_type.clone()),
        ("goal", segment.goal.clone()),
        ("q", filters.q.clone()),
        ("sort", Some(filters.sort.clone())),
        ("dir", Some(filters.dir.clone())),
        ("per_page", Some(filters.per_page.to_string())),
        ("converted", filters.converted.clone()),
    ]
}

pub async fn list(filters: &ReportFilters) -> laravel::Result<Paginator<VisitorRow>> {
    let mut count = Sql::new("SELECT COUNT(*) FROM analytics_visitors v");
    push_scope(&mut count, filters);
    let total = u64::try_from(count.fetch_one::<i64>().await?.unwrap_or(0)).unwrap_or(0);

    let mut sql = Sql::new(COLUMNS);
    push_scope(&mut sql, filters);
    sql.push(&order(filters)).push(" LIMIT ");
    sql.bind(i64::try_from(filters.per_page).unwrap_or(25)).push(" OFFSET ");
    sql.bind(i64::try_from((filters.page - 1) * filters.per_page).unwrap_or(0));
    let items = sql.fetch::<VisitorRow>().await?;

    Ok(Paginator::new(items, total, filters.per_page, filters.page)
        .with_path("/analytics/visitors")
        .appends(link_query(filters)))
}

/// Every matching visitor (capped), in the list's order, for exports.
pub async fn all(filters: &ReportFilters) -> laravel::Result<Vec<VisitorRow>> {
    let mut sql = Sql::new(COLUMNS);
    push_scope(&mut sql, filters);
    sql.push(&order(filters)).push(" LIMIT ");
    sql.bind(EXPORT_LIMIT as i64);

    sql.fetch().await
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VisitorStats {
    /// Weeks (Monday-based) with at least one session.
    pub active_weeks: i64,
    /// Sessions per active week.
    pub frequency: f64,
    pub avg_session_duration_ms: f64,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JourneyEvent {
    pub id: i64,
    pub kind: String,
    pub name: String,
    pub path: String,
    pub title: String,
    pub label: String,
    pub section: String,
    pub target: String,
    pub goal: String,
    pub occurred_at: Timestamp,
    pub engaged_ms: i64,
    pub scroll_depth: i64,
    pub sequence: i64,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JourneySession {
    pub id: String,
    pub session_number: i64,
    pub started_at: Timestamp,
    pub duration_ms: i64,
    pub channel: String,
    pub source: String,
    pub medium: String,
    pub campaign: String,
    pub referrer_host: String,
    pub entry_path: String,
    pub device: String,
    pub country: String,
    pub city: String,
    pub pageviews: i64,
    pub converted: bool,
    pub events: Vec<JourneyEvent>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JourneyDay {
    pub date: String,
    pub sessions: Vec<JourneySession>,
}

/// Sessions shown in the journey, newest first.
const JOURNEY_SESSIONS: u64 = 50;

fn session_duration(session: &AnalyticsSession) -> i64 {
    if session.pageviews <= 1 {
        session.duration_ms.max(session.engaged_ms)
    } else {
        session.duration_ms
    }
}

#[derive(Clone, Debug, Default, FromRow)]
struct SessionTotals {
    sessions: i64,
    duration_ms: i64,
}

pub async fn stats(visitor: &AnalyticsVisitor) -> laravel::Result<VisitorStats> {
    // Same rule as `session_duration`, summed in SQL so the visitor's whole history is never loaded.
    let mut totals = Sql::new(
        "SELECT COUNT(*) AS sessions, COALESCE(SUM(CASE WHEN pageviews <= 1 AND engaged_ms > duration_ms \
         THEN engaged_ms ELSE duration_ms END), 0) AS duration_ms FROM analytics_sessions WHERE visitor_id = ",
    );
    totals.bind(visitor.id.clone());
    let totals = totals.fetch_one::<SessionTotals>().await?.unwrap_or_default();

    let mut dates = Sql::new("SELECT DISTINCT local_date FROM analytics_sessions WHERE visitor_id = ");
    dates.bind(visitor.id.clone());
    let weeks: BTreeSet<civil::Date> = dates
        .fetch::<String>()
        .await?
        .iter()
        .filter_map(|date| date.parse().ok())
        .map(week_start)
        .collect();
    let active_weeks = i64::try_from(weeks.len()).unwrap_or(0);

    Ok(VisitorStats {
        active_weeks,
        frequency: ratio(totals.sessions, active_weeks),
        avg_session_duration_ms: ratio(totals.duration_ms, totals.sessions),
    })
}

pub async fn sessions(visitor: &AnalyticsVisitor) -> laravel::Result<Vec<AnalyticsSession>> {
    AnalyticsSession::query()
        .filter(AnalyticsSession::visitor_id.eq(visitor.id.as_str()))
        .order_by(AnalyticsSession::started_at.desc())
        .limit(100)
        .get()
        .await
}

/// Sessions grouped by local date (newest day first, sessions within a day in start order), each with
/// its events in occurrence order.
pub async fn journey(visitor: &AnalyticsVisitor) -> laravel::Result<Vec<JourneyDay>> {
    let mut sessions = AnalyticsSession::query()
        .filter(AnalyticsSession::visitor_id.eq(visitor.id.as_str()))
        .order_by(AnalyticsSession::started_at.desc())
        .limit(JOURNEY_SESSIONS)
        .get()
        .await?;
    sessions.reverse();
    let ids: Vec<String> = sessions.iter().map(|session| session.id.clone()).collect();
    let events = if ids.is_empty() {
        Vec::new()
    } else {
        AnalyticsEvent::query()
            .filter(AnalyticsEvent::session_id.is_in(ids))
            .order_by(AnalyticsEvent::occurred_at.asc())
            .order_by(AnalyticsEvent::id.asc())
            .get()
            .await?
    };

    let mut days: Vec<JourneyDay> = Vec::new();
    for session in sessions {
        let events = events
            .iter()
            .filter(|event| event.session_id == session.id)
            .map(|event| JourneyEvent {
                id: event.id,
                kind: event.kind.clone(),
                name: event.name.clone(),
                path: event.path.clone(),
                title: event.title.clone(),
                label: event.label.clone(),
                section: event.section.clone(),
                target: event.target.clone(),
                goal: event.goal.clone(),
                occurred_at: event.occurred_at,
                engaged_ms: event.engaged_ms,
                scroll_depth: event.scroll_depth,
                sequence: event.sequence,
            })
            .collect();
        let entry = JourneySession {
            duration_ms: session_duration(&session),
            id: session.id,
            session_number: session.session_number,
            started_at: session.started_at,
            channel: session.channel,
            source: session.source,
            medium: session.medium,
            campaign: session.campaign,
            referrer_host: session.referrer_host,
            entry_path: session.entry_path,
            device: session.device,
            country: session.country,
            city: session.city,
            pageviews: session.pageviews,
            converted: session.converted,
            events,
        };
        match days.iter_mut().find(|day| day.date == session.local_date) {
            Some(day) => day.sessions.push(entry),
            None => days.push(JourneyDay {
                date: session.local_date,
                sessions: vec![entry],
            }),
        }
    }
    days.sort_by(|a, b| b.date.cmp(&a.date));

    Ok(days)
}
