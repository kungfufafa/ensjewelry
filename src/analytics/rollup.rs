use std::collections::BTreeMap;

use laravel::db::sqlx::AssertSqlSafe;
use laravel::db::{self, Values, col};
use laravel::time::civil;

use crate::analytics::local_time::{dates_between, local_today};
use crate::analytics::prune::retention_cutoff;
use crate::config::analytics::Analytics;

/// Rollup dimensions with the session column (or expression) each one groups by.
pub const DIMENSIONS: &[(&str, &str)] = &[
    ("total", "''"),
    ("channel", "s.channel"),
    ("source", "s.source"),
    ("medium", "s.medium"),
    ("campaign", "s.campaign"),
    ("device", "s.device"),
    ("browser", "s.browser"),
    ("os", "s.os"),
    ("country", "s.country"),
    ("entry_path", "s.entry_path"),
    ("returning", "CASE WHEN s.is_returning THEN 'returning' ELSE 'new' END"),
];

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct DailyStat {
    pub visitors: i64,
    pub new_visitors: i64,
    pub sessions: i64,
    pub pageviews: i64,
    pub engaged_sessions: i64,
    pub bounces: i64,
    pub duration_ms: i64,
    pub engaged_ms: i64,
    pub conversions: i64,
    pub converted_sessions: i64,
}

#[derive(db::FromRow)]
struct SessionRow {
    value: String,
    visitors: i64,
    new_visitors: i64,
    sessions: i64,
    engaged_sessions: i64,
    bounces: i64,
    duration_ms: i64,
    engaged_ms: i64,
    converted_sessions: i64,
}

#[derive(db::FromRow)]
struct EventRow {
    value: String,
    pageviews: i64,
    conversions: i64,
}

/// Recomputes today's and yesterday's rollups (the scheduled run).
pub async fn rollup_recent() -> laravel::Result<usize> {
    let today = local_today(&Analytics::current().timezone)?;

    rollup(today.yesterday()?, today).await
}

/// Idempotently recomputes every rollup row for the inclusive local date range. Returns the rows written.
/// Dates before the retention cutoff are skipped: their raw rows are pruned, so recomputing them
/// would replace the rollups (kept forever) with nothing.
pub async fn rollup(from: civil::Date, to: civil::Date) -> laravel::Result<usize> {
    let from = from.max(retention_cutoff(&Analytics::current())?);
    let mut written = 0;

    for date in dates_between(from, to) {
        written += rollup_date(date).await?;
    }

    Ok(written)
}

/// Rollup metrics for one local date, keyed by (dimension, value), computed from raw tables.
pub async fn compute(date: civil::Date) -> laravel::Result<BTreeMap<(String, String), DailyStat>> {
    let date = date.to_string();
    let connection = db::default_connection()?;
    let mut stats: BTreeMap<(String, String), DailyStat> = BTreeMap::new();

    for (dimension, expression) in DIMENSIONS {
        let sessions = connection
            .query(AssertSqlSafe(format!(
                "SELECT CAST({expression} AS TEXT) AS value,
                        COUNT(DISTINCT s.visitor_id) AS visitors,
                        COUNT(DISTINCT CASE WHEN s.session_number = 1 THEN s.visitor_id END) AS new_visitors,
                        COUNT(*) AS sessions,
                        CAST(COALESCE(SUM(s.is_engaged), 0) AS INTEGER) AS engaged_sessions,
                        CAST(COALESCE(SUM(s.is_bounce), 0) AS INTEGER) AS bounces,
                        CAST(COALESCE(SUM(CASE WHEN s.pageviews <= 1 AND s.engaged_ms > s.duration_ms
                                               THEN s.engaged_ms ELSE s.duration_ms END), 0) AS INTEGER) AS duration_ms,
                        CAST(COALESCE(SUM(s.engaged_ms), 0) AS INTEGER) AS engaged_ms,
                        CAST(COALESCE(SUM(s.converted), 0) AS INTEGER) AS converted_sessions
                 FROM analytics_sessions s
                 WHERE s.local_date = ?
                 GROUP BY 1"
            )))
            .bind(date.as_str())
            .select_as::<SessionRow>()
            .await?;

        for row in sessions {
            let stat = stats.entry(((*dimension).to_owned(), row.value)).or_default();
            stat.visitors = row.visitors;
            stat.new_visitors = row.new_visitors;
            stat.sessions = row.sessions;
            stat.engaged_sessions = row.engaged_sessions;
            stat.bounces = row.bounces;
            stat.duration_ms = row.duration_ms;
            stat.engaged_ms = row.engaged_ms;
            stat.converted_sessions = row.converted_sessions;
        }

        let events = connection
            .query(AssertSqlSafe(format!(
                "SELECT CAST({expression} AS TEXT) AS value,
                        CAST(COALESCE(SUM(e.kind = 'pageview'), 0) AS INTEGER) AS pageviews,
                        CAST(COALESCE(SUM(e.goal <> ''), 0) AS INTEGER) AS conversions
                 FROM analytics_events e
                 JOIN analytics_sessions s ON s.id = e.session_id
                 WHERE e.local_date = ?
                 GROUP BY 1"
            )))
            .bind(date.as_str())
            .select_as::<EventRow>()
            .await?;

        for row in events {
            let stat = stats.entry(((*dimension).to_owned(), row.value)).or_default();
            stat.pageviews = row.pageviews;
            stat.conversions = row.conversions;
        }
    }

    Ok(stats)
}

async fn rollup_date(date: civil::Date) -> laravel::Result<usize> {
    let stats = compute(date).await?;
    let local_date = date.to_string();
    let now = laravel::now();
    let rows: Vec<Values> = stats
        .into_iter()
        .map(|((dimension, value), stat)| {
            Values::new()
                .set("local_date", local_date.as_str())
                .set("dimension", dimension)
                .set("value", value)
                .set("visitors", stat.visitors)
                .set("new_visitors", stat.new_visitors)
                .set("sessions", stat.sessions)
                .set("pageviews", stat.pageviews)
                .set("engaged_sessions", stat.engaged_sessions)
                .set("bounces", stat.bounces)
                .set("duration_ms", stat.duration_ms)
                .set("engaged_ms", stat.engaged_ms)
                .set("conversions", stat.conversions)
                .set("converted_sessions", stat.converted_sessions)
                .set("updated_at", now.clone())
        })
        .collect();
    let written = rows.len();

    db::transaction(async |_| {
        db::table("analytics_daily_stats")
            .filter(col("local_date").eq(local_date.as_str()))
            .delete()
            .await?;

        for chunk in rows.chunks(500) {
            db::table("analytics_daily_stats").insert(chunk.to_vec()).await?;
        }

        Ok(())
    })
    .await?;

    Ok(written)
}
