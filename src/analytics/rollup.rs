use std::collections::{BTreeMap, HashMap, HashSet};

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
///
/// Reads the date's sessions and contributing events once each and folds every row into all
/// dimensions in memory, tracking visitor ids per key so visitor counts stay distinct.
pub async fn compute(date: civil::Date) -> laravel::Result<BTreeMap<(String, String), DailyStat>> {
    let date = date.to_string();
    let connection = db::default_connection()?;
    let dimensions = dimension_columns();
    let mut groups: Vec<HashMap<String, Group>> = DIMENSIONS.iter().map(|_| HashMap::new()).collect();
    let mut visitor_ids: HashMap<String, usize> = HashMap::new();

    let sessions = connection
        .query(AssertSqlSafe(format!(
            "SELECT {dimensions},
                    s.visitor_id,
                    s.session_number,
                    CAST(s.is_engaged AS INTEGER),
                    CAST(s.is_bounce AS INTEGER),
                    CASE WHEN s.pageviews <= 1 AND s.engaged_ms > s.duration_ms
                         THEN s.engaged_ms ELSE s.duration_ms END,
                    s.engaged_ms,
                    CAST(s.converted AS INTEGER)
             FROM analytics_sessions s
             WHERE s.local_date = ?"
        )))
        .bind(date.as_str())
        .select()
        .await?;

    let at = DIMENSIONS.len();
    for row in sessions {
        let next_id = visitor_ids.len();
        let visitor = *visitor_ids.entry(row.try_get(at)?).or_insert(next_id);
        let is_new = row.try_get::<i64>(at + 1)? == 1;
        let engaged: i64 = row.try_get(at + 2)?;
        let bounce: i64 = row.try_get(at + 3)?;
        let duration_ms: i64 = row.try_get(at + 4)?;
        let engaged_ms: i64 = row.try_get(at + 5)?;
        let converted: i64 = row.try_get(at + 6)?;

        for (index, values) in groups.iter_mut().enumerate() {
            let group = values.entry(row.try_get(index)?).or_default();
            group.visitors.insert(visitor);
            if is_new {
                group.new_visitors.insert(visitor);
            }
            group.stat.sessions += 1;
            group.stat.engaged_sessions += engaged;
            group.stat.bounces += bounce;
            group.stat.duration_ms += duration_ms;
            group.stat.engaged_ms += engaged_ms;
            group.stat.converted_sessions += converted;
        }
    }

    // Section views, plain clicks and engagement beacons add nothing to either sum; skip them
    // before the join. Events after midnight can belong to the previous date's session.
    let events = connection
        .query(AssertSqlSafe(format!(
            "SELECT {dimensions}, c.pageviews, c.conversions
             FROM (SELECT e.session_id,
                          CAST(COALESCE(SUM(e.kind = 'pageview'), 0) AS INTEGER) AS pageviews,
                          CAST(COALESCE(SUM(e.goal <> ''), 0) AS INTEGER) AS conversions
                   FROM analytics_events e
                   WHERE e.local_date = ? AND (e.kind = 'pageview' OR e.goal <> '')
                   GROUP BY e.session_id) c
             JOIN analytics_sessions s ON s.id = c.session_id"
        )))
        .bind(date.as_str())
        .select()
        .await?;

    for row in events {
        let pageviews: i64 = row.try_get(at)?;
        let conversions: i64 = row.try_get(at + 1)?;

        for (index, values) in groups.iter_mut().enumerate() {
            let group = values.entry(row.try_get(index)?).or_default();
            group.stat.pageviews += pageviews;
            group.stat.conversions += conversions;
        }
    }

    Ok(DIMENSIONS
        .iter()
        .zip(groups)
        .flat_map(|((dimension, _), values)| {
            values.into_iter().map(|(value, group)| {
                let stat = DailyStat {
                    visitors: group.visitors.len() as i64,
                    new_visitors: group.new_visitors.len() as i64,
                    ..group.stat
                };
                (((*dimension).to_owned(), value), stat)
            })
        })
        .collect())
}

/// One rollup row being folded, with the visitors seen so far so the counts stay distinct.
#[derive(Default)]
struct Group {
    stat: DailyStat,
    visitors: HashSet<usize>,
    new_visitors: HashSet<usize>,
}

/// Every dimension expression as a text column, in `DIMENSIONS` order.
fn dimension_columns() -> String {
    DIMENSIONS
        .iter()
        .map(|(_, expression)| format!("CAST({expression} AS TEXT)"))
        .collect::<Vec<_>>()
        .join(", ")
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
