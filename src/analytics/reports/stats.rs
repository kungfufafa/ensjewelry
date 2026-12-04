//! Session-based metrics: KPIs, trends and dimension breakdowns.
//!
//! Additive metrics come from `analytics_daily_stats` for local dates before today (when a rollup
//! can answer the segment) and from raw sessions/events for today and any date without rollups.
//! Distinct-visitor metrics over a range always come from raw sessions.

use std::collections::BTreeMap;

use laravel::cache;
use laravel::db::AnyRow;
use laravel::db::FromRow;
use laravel::time::ToSpan;
use serde::{Deserialize, Serialize};

use super::filters::{RollupFit, bucket_of, buckets, hour_bucket};
use super::{ReportFilters, Sql, delta, ratio};
use crate::analytics::channel::{self, CHANNELS};
use crate::analytics::local_time::local_today;
use crate::analytics::rollup::{DIMENSIONS, DailyStat};
use crate::config::analytics::{Analytics, GOALS};

/// A grouping expression, written for the sessions query (`s`) and the events query (`e` joined to `s`).
#[derive(Clone, Copy, Debug)]
pub(crate) struct Key {
    session: &'static str,
    event: &'static str,
}

impl Key {
    pub(crate) const fn session(expression: &'static str) -> Self {
        Self {
            session: expression,
            event: expression,
        }
    }
}

const DATE: Key = Key {
    session: "s.local_date",
    event: "e.local_date",
};
const HOUR: Key = Key {
    session: "s.local_hour",
    event: "e.local_hour",
};

#[derive(Clone, Debug, Default)]
pub(crate) struct Group {
    pub keys: Vec<String>,
    pub stat: DailyStat,
}

fn add(total: &mut DailyStat, stat: &DailyStat) {
    total.visitors += stat.visitors;
    total.new_visitors += stat.new_visitors;
    total.sessions += stat.sessions;
    total.pageviews += stat.pageviews;
    total.engaged_sessions += stat.engaged_sessions;
    total.bounces += stat.bounces;
    total.duration_ms += stat.duration_ms;
    total.engaged_ms += stat.engaged_ms;
    total.conversions += stat.conversions;
    total.converted_sessions += stat.converted_sessions;
}

/// Which rollup rows answer a grouping, if any.
struct RollupPlan {
    dimension: &'static str,
    value: Option<String>,
    /// Group by the rollup row's value.
    keyed: bool,
}

fn rollup_plan(filters: &ReportFilters, requested: &'static str) -> Option<RollupPlan> {
    match filters.segment.rollup_fit()? {
        RollupFit::Unfiltered => Some(RollupPlan {
            dimension: requested,
            value: None,
            keyed: requested != "total",
        }),
        RollupFit::One { dimension, value } if requested == "total" || requested == dimension => Some(RollupPlan {
            dimension,
            value: Some(value),
            keyed: requested != "total",
        }),
        RollupFit::One { .. } => None,
    }
}

pub(crate) fn dimension_expression(name: &str) -> &'static str {
    DIMENSIONS
        .iter()
        .find(|(dimension, _)| *dimension == name)
        .map_or("''", |(_, expression)| expression)
}

/// Appends the date range and segment conditions for the sessions alias `s`.
pub(crate) fn push_session_scope(sql: &mut Sql, filters: &ReportFilters) {
    sql.push(" WHERE s.local_date >= ")
        .bind(filters.from.to_string())
        .push(" AND s.local_date <= ")
        .bind(filters.to.to_string());
    filters.segment.push_sql(sql);
}

/// Appends the date range (on event dates) and segment conditions for `e` joined to `s`.
pub(crate) fn push_event_scope(sql: &mut Sql, filters: &ReportFilters) {
    sql.push(" WHERE e.local_date >= ")
        .bind(filters.from.to_string())
        .push(" AND e.local_date <= ")
        .bind(filters.to.to_string());
    filters.segment.push_sql(sql);
}

fn push_keys(sql: &mut Sql, keys: &[&str]) {
    for (index, key) in keys.iter().enumerate() {
        sql.push(&format!("CAST({key} AS TEXT) AS k{index}, "));
    }
}

fn push_group_by(sql: &mut Sql, count: usize) {
    if count > 0 {
        let positions: Vec<String> = (1..=count).map(|n| n.to_string()).collect();
        sql.push(" GROUP BY ").push(&positions.join(", "));
    }
}

/// Excludes dates already answered by rollups (every date before today that has a `total` row).
fn push_unrolled(sql: &mut Sql, column: &str, today: Option<&str>) {
    if let Some(today) = today {
        sql.push(&format!(" AND ({column} >= "))
            .bind(today.to_owned())
            .push(&format!(
                " OR {column} NOT IN (SELECT local_date FROM analytics_daily_stats WHERE dimension = 'total'))"
            ));
    }
}

fn row_keys(row: &AnyRow, count: usize) -> laravel::Result<Vec<String>> {
    (0..count).map(|index| row.try_get::<String>(index)).collect()
}

async fn raw_sessions(
    filters: &ReportFilters,
    keys: &[Key],
    today: Option<&str>,
) -> laravel::Result<Vec<(Vec<String>, DailyStat)>> {
    let mut sql = Sql::new("SELECT ");
    push_keys(&mut sql, &keys.iter().map(|key| key.session).collect::<Vec<_>>());
    sql.push(
        "COUNT(DISTINCT s.visitor_id) AS visitors,
         COUNT(DISTINCT CASE WHEN s.session_number = 1 THEN s.visitor_id END) AS new_visitors,
         COUNT(*) AS sessions,
         CAST(COALESCE(SUM(s.is_engaged), 0) AS INTEGER) AS engaged_sessions,
         CAST(COALESCE(SUM(s.is_bounce), 0) AS INTEGER) AS bounces,
         CAST(COALESCE(SUM(CASE WHEN s.pageviews <= 1 AND s.engaged_ms > s.duration_ms
                                THEN s.engaged_ms ELSE s.duration_ms END), 0) AS INTEGER) AS duration_ms,
         CAST(COALESCE(SUM(s.engaged_ms), 0) AS INTEGER) AS engaged_ms,
         CAST(COALESCE(SUM(s.converted), 0) AS INTEGER) AS converted_sessions
         FROM analytics_sessions s",
    );
    push_session_scope(&mut sql, filters);
    push_unrolled(&mut sql, "s.local_date", today);
    push_group_by(&mut sql, keys.len());

    let mut groups = Vec::new();
    for row in sql.rows().await? {
        let stat = DailyStat {
            visitors: row.try_get("visitors")?,
            new_visitors: row.try_get("new_visitors")?,
            sessions: row.try_get("sessions")?,
            engaged_sessions: row.try_get("engaged_sessions")?,
            bounces: row.try_get("bounces")?,
            duration_ms: row.try_get("duration_ms")?,
            engaged_ms: row.try_get("engaged_ms")?,
            converted_sessions: row.try_get("converted_sessions")?,
            ..DailyStat::default()
        };
        if stat.sessions > 0 {
            groups.push((row_keys(&row, keys.len())?, stat));
        }
    }

    Ok(groups)
}

async fn raw_events(
    filters: &ReportFilters,
    keys: &[Key],
    today: Option<&str>,
) -> laravel::Result<Vec<(Vec<String>, DailyStat)>> {
    let mut sql = Sql::new("SELECT ");
    push_keys(&mut sql, &keys.iter().map(|key| key.event).collect::<Vec<_>>());
    sql.push("CAST(COALESCE(SUM(e.kind = 'pageview'), 0) AS INTEGER) AS pageviews, ");
    match &filters.segment.goal {
        Some(goal) => sql
            .push("CAST(COALESCE(SUM(e.goal = ")
            .bind(goal.clone())
            .push("), 0) AS INTEGER) AS conversions"),
        None => sql.push("CAST(COALESCE(SUM(e.goal <> ''), 0) AS INTEGER) AS conversions"),
    };
    sql.push(" FROM analytics_events e JOIN analytics_sessions s ON s.id = e.session_id");
    push_event_scope(&mut sql, filters);
    // Section views and plain clicks add nothing to either sum; skip them before the join.
    sql.push(" AND (e.kind = 'pageview' OR e.goal <> '')");
    push_unrolled(&mut sql, "e.local_date", today);
    push_group_by(&mut sql, keys.len());

    let mut groups = Vec::new();
    for row in sql.rows().await? {
        let stat = DailyStat {
            pageviews: row.try_get("pageviews")?,
            conversions: row.try_get("conversions")?,
            ..DailyStat::default()
        };
        if stat.pageviews > 0 || stat.conversions > 0 {
            groups.push((row_keys(&row, keys.len())?, stat));
        }
    }

    Ok(groups)
}

#[derive(FromRow)]
struct RollupRow {
    local_date: String,
    value: String,
    visitors: i64,
    new_visitors: i64,
    sessions: i64,
    pageviews: i64,
    engaged_sessions: i64,
    bounces: i64,
    duration_ms: i64,
    engaged_ms: i64,
    conversions: i64,
    converted_sessions: i64,
}

async fn rollup_rows(
    filters: &ReportFilters,
    plan: &RollupPlan,
    by_date: bool,
    today: &str,
) -> laravel::Result<Vec<(Vec<String>, DailyStat)>> {
    let mut sql = Sql::new(
        "SELECT local_date, value, visitors, new_visitors, sessions, pageviews, engaged_sessions, bounces,
                duration_ms, engaged_ms, conversions, converted_sessions
         FROM analytics_daily_stats WHERE dimension = ",
    );
    sql.bind(plan.dimension);
    if let Some(value) = &plan.value {
        sql.push(" AND value = ").bind(value.clone());
    }
    sql.push(" AND local_date >= ")
        .bind(filters.from.to_string())
        .push(" AND local_date <= ")
        .bind(filters.to.to_string())
        .push(" AND local_date < ")
        .bind(today.to_owned());

    Ok(sql
        .fetch::<RollupRow>()
        .await?
        .into_iter()
        .map(|row| {
            let mut keys = Vec::new();
            if by_date {
                keys.push(row.local_date);
            }
            if plan.keyed {
                keys.push(row.value);
            }
            let stat = DailyStat {
                visitors: row.visitors,
                new_visitors: row.new_visitors,
                sessions: row.sessions,
                pageviews: row.pageviews,
                engaged_sessions: row.engaged_sessions,
                bounces: row.bounces,
                duration_ms: row.duration_ms,
                engaged_ms: row.engaged_ms,
                conversions: row.conversions,
                converted_sessions: row.converted_sessions,
            };
            (keys, stat)
        })
        .collect())
}

/// Session metrics grouped by `keys` (and first by local date when `by_date`).
///
/// `rollup` names the rollup dimension that matches `keys` (`total` for no keys); pass `None` when
/// no rollup can answer the grouping. Without a date key, `visitors` and `new_visitors` are distinct
/// over the whole range; with one, they are distinct per day.
pub(crate) async fn grouped(
    filters: &ReportFilters,
    keys: &[Key],
    by_date: bool,
    rollup: Option<&'static str>,
) -> laravel::Result<Vec<Group>> {
    let today = local_today(&Analytics::current().timezone)?.to_string();
    let plan = rollup
        .filter(|_| filters.rollups && filters.from.to_string() < today)
        .and_then(|dimension| rollup_plan(filters, dimension));
    let all_keys: Vec<Key> = by_date
        .then_some(DATE)
        .into_iter()
        .chain(keys.iter().copied())
        .collect();
    let unrolled = plan.as_ref().map(|_| today.as_str());

    let rollup = async {
        match &plan {
            Some(plan) => rollup_rows(filters, plan, by_date, &today).await,
            None => Ok(Vec::new()),
        }
    };
    let distinct = async {
        if plan.is_some() && !by_date {
            raw_sessions(filters, &all_keys, None).await.map(Some)
        } else {
            Ok(None)
        }
    };
    let (rollup, sessions, events, distinct) = tokio::try_join!(
        rollup,
        raw_sessions(filters, &all_keys, unrolled),
        raw_events(filters, &all_keys, unrolled),
        distinct,
    )?;

    let mut totals: BTreeMap<Vec<String>, DailyStat> = BTreeMap::new();
    for (keys, stat) in rollup.into_iter().chain(sessions).chain(events) {
        add(totals.entry(keys).or_default(), &stat);
    }

    if let Some(distinct) = distinct {
        for stat in totals.values_mut() {
            stat.visitors = 0;
            stat.new_visitors = 0;
        }
        for (keys, stat) in distinct {
            let total = totals.entry(keys).or_default();
            total.visitors = stat.visitors;
            total.new_visitors = stat.new_visitors;
        }
    }

    Ok(totals.into_iter().map(|(keys, stat)| Group { keys, stat }).collect())
}

/// Derived session metrics for a table row.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Metrics {
    pub visitors: i64,
    pub new_visitors: i64,
    pub sessions: i64,
    pub pageviews: i64,
    pub engaged_sessions: i64,
    pub bounces: i64,
    pub conversions: i64,
    pub converted_sessions: i64,
    pub avg_duration_ms: f64,
    pub engagement_rate: f64,
    pub bounce_rate: f64,
    pub conversion_rate: f64,
    /// Share of all sessions in the table.
    pub share: f64,
}

impl Metrics {
    pub(crate) fn new(stat: &DailyStat, total_sessions: i64) -> Self {
        Self {
            visitors: stat.visitors,
            new_visitors: stat.new_visitors,
            sessions: stat.sessions,
            pageviews: stat.pageviews,
            engaged_sessions: stat.engaged_sessions,
            bounces: stat.bounces,
            conversions: stat.conversions,
            converted_sessions: stat.converted_sessions,
            avg_duration_ms: ratio(stat.duration_ms, stat.sessions),
            engagement_rate: ratio(stat.engaged_sessions, stat.sessions),
            bounce_rate: ratio(stat.bounces, stat.sessions),
            conversion_rate: ratio(stat.converted_sessions, stat.sessions),
            share: ratio(stat.sessions, total_sessions),
        }
    }
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DimensionRow {
    pub value: String,
    pub label: String,
    #[serde(flatten)]
    pub metrics: Metrics,
}

/// Breakdowns available to [`breakdown`]: (name, session column, answerable by rollups, drop '' values).
const BREAKDOWNS: &[(&str, &str, bool, bool)] = &[
    ("channel", "s.channel", true, false),
    ("source", "s.source", true, false),
    ("medium", "s.medium", true, false),
    ("campaign", "s.campaign", true, true),
    ("device", "s.device", true, false),
    ("browser", "s.browser", true, false),
    ("os", "s.os", true, false),
    ("country", "s.country", true, false),
    ("entry_path", "s.entry_path", true, false),
    ("returning", "", true, false),
    ("exit_path", "s.exit_path", false, false),
    ("language", "s.language", false, true),
    ("referrer", "s.referrer_host", false, true),
];

pub fn label(dimension: &str, value: &str) -> String {
    match (dimension, value) {
        ("channel", value) => channel::label(value).to_owned(),
        ("device", "desktop") => "Desktop".to_owned(),
        ("device", "mobile") => "Seluler".to_owned(),
        ("device", "tablet") => "Tablet".to_owned(),
        ("returning", "new") => "Pengunjung baru".to_owned(),
        ("returning", "returning") => "Pengunjung kembali".to_owned(),
        _ => value.to_owned(),
    }
}

fn sort_rows<T>(rows: &mut [T], sessions: impl Fn(&T) -> i64, name: impl Fn(&T) -> String) {
    rows.sort_by(|a, b| sessions(b).cmp(&sessions(a)).then_with(|| name(a).cmp(&name(b))));
}

/// Sessions grouped by one dimension, most sessions first.
pub async fn breakdown(filters: &ReportFilters, dimension: &str) -> laravel::Result<Vec<DimensionRow>> {
    let Some(&(name, column, rollup, skip_empty)) = BREAKDOWNS.iter().find(|(name, ..)| *name == dimension) else {
        return Err(laravel::Error::msg(format!("unknown breakdown `{dimension}`")));
    };
    let column = if name == "returning" {
        dimension_expression(name)
    } else {
        column
    };
    let groups = grouped(filters, &[Key::session(column)], false, rollup.then_some(name)).await?;
    let groups: Vec<Group> = groups
        .into_iter()
        .filter(|group| !(skip_empty && group.keys[0].is_empty()))
        .collect();
    let total: i64 = groups.iter().map(|group| group.stat.sessions).sum();

    let mut rows: Vec<DimensionRow> = groups
        .into_iter()
        .map(|group| DimensionRow {
            label: label(name, &group.keys[0]),
            metrics: Metrics::new(&group.stat, total),
            value: group.keys.into_iter().next().unwrap_or_default(),
        })
        .collect();
    sort_rows(&mut rows, |row| row.metrics.sessions, |row| row.value.clone());

    Ok(rows)
}

async fn multi(filters: &ReportFilters, columns: &[&'static str]) -> laravel::Result<(Vec<Group>, i64)> {
    let keys: Vec<Key> = columns.iter().map(|column| Key::session(column)).collect();
    let groups = grouped(filters, &keys, false, None).await?;
    let total = groups.iter().map(|group| group.stat.sessions).sum();

    Ok((groups, total))
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SourceRow {
    pub source: String,
    pub medium: String,
    #[serde(flatten)]
    pub metrics: Metrics,
}

pub async fn sources(filters: &ReportFilters) -> laravel::Result<Vec<SourceRow>> {
    let (groups, total) = multi(filters, &["s.source", "s.medium"]).await?;
    let mut rows: Vec<SourceRow> = groups
        .into_iter()
        .map(|group| {
            let [source, medium] = <[String; 2]>::try_from(group.keys).unwrap_or_default();
            SourceRow {
                source,
                medium,
                metrics: Metrics::new(&group.stat, total),
            }
        })
        .collect();
    sort_rows(
        &mut rows,
        |row| row.metrics.sessions,
        |row| format!("{}/{}", row.source, row.medium),
    );

    Ok(rows)
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CampaignRow {
    pub campaign: String,
    pub source: String,
    pub medium: String,
    pub term: String,
    pub content: String,
    #[serde(flatten)]
    pub metrics: Metrics,
}

/// UTM campaigns (sessions without a campaign are left out).
pub async fn campaigns(filters: &ReportFilters) -> laravel::Result<Vec<CampaignRow>> {
    let (groups, _) = multi(filters, &["s.campaign", "s.source", "s.medium", "s.term", "s.content"]).await?;
    let groups: Vec<Group> = groups.into_iter().filter(|group| !group.keys[0].is_empty()).collect();
    let total = groups.iter().map(|group| group.stat.sessions).sum();
    let mut rows: Vec<CampaignRow> = groups
        .into_iter()
        .map(|group| {
            let [campaign, source, medium, term, content] = <[String; 5]>::try_from(group.keys).unwrap_or_default();
            CampaignRow {
                campaign,
                source,
                medium,
                term,
                content,
                metrics: Metrics::new(&group.stat, total),
            }
        })
        .collect();
    sort_rows(&mut rows, |row| row.metrics.sessions, |row| row.campaign.clone());

    Ok(rows)
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegionRow {
    pub country: String,
    pub region: String,
    #[serde(flatten)]
    pub metrics: Metrics,
}

pub async fn regions(filters: &ReportFilters) -> laravel::Result<Vec<RegionRow>> {
    let (groups, total) = multi(filters, &["s.country", "s.region"]).await?;
    let mut rows: Vec<RegionRow> = groups
        .into_iter()
        .map(|group| {
            let [country, region] = <[String; 2]>::try_from(group.keys).unwrap_or_default();
            RegionRow {
                country,
                region,
                metrics: Metrics::new(&group.stat, total),
            }
        })
        .collect();
    sort_rows(
        &mut rows,
        |row| row.metrics.sessions,
        |row| format!("{}/{}", row.country, row.region),
    );

    Ok(rows)
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CityRow {
    pub country: String,
    pub region: String,
    pub city: String,
    #[serde(flatten)]
    pub metrics: Metrics,
}

pub async fn cities(filters: &ReportFilters) -> laravel::Result<Vec<CityRow>> {
    let (groups, total) = multi(filters, &["s.country", "s.region", "s.city"]).await?;
    let mut rows: Vec<CityRow> = groups
        .into_iter()
        .filter(|group| !group.keys[2].is_empty())
        .map(|group| {
            let [country, region, city] = <[String; 3]>::try_from(group.keys).unwrap_or_default();
            CityRow {
                country,
                region,
                city,
                metrics: Metrics::new(&group.stat, total),
            }
        })
        .collect();
    sort_rows(&mut rows, |row| row.metrics.sessions, |row| row.city.clone());

    Ok(rows)
}

/// Range totals: additive metrics from daily stats plus distinct visitor counts from raw sessions.
#[derive(Clone, Debug, Default)]
struct Totals {
    stat: DailyStat,
    unique_visitors: i64,
    new_visitors: i64,
    returning_visitors: i64,
    anonymous_sessions: i64,
}

#[derive(FromRow)]
struct DistinctRow {
    unique_visitors: i64,
    new_visitors: i64,
    returning_visitors: i64,
    anonymous_sessions: i64,
}

impl Totals {
    fn new(groups: &[Group], distinct: Option<DistinctRow>) -> Self {
        let mut stat = DailyStat::default();
        for group in groups {
            add(&mut stat, &group.stat);
        }

        match distinct {
            Some(row) => Self {
                stat,
                unique_visitors: row.unique_visitors,
                new_visitors: row.new_visitors,
                returning_visitors: row.returning_visitors,
                anonymous_sessions: row.anonymous_sessions,
            },
            None => Self {
                stat,
                ..Self::default()
            },
        }
    }
}

/// Per-date groups of the whole range, the shape both `totals` and daily-or-coarser buckets sum.
async fn daily_groups(filters: &ReportFilters) -> laravel::Result<Vec<Group>> {
    grouped(filters, &[], true, Some("total")).await
}

async fn distinct_totals(filters: &ReportFilters) -> laravel::Result<Option<DistinctRow>> {
    let mut sql = Sql::new(
        "SELECT COUNT(DISTINCT s.visitor_id) AS unique_visitors,
                COUNT(DISTINCT CASE WHEN s.session_number = 1 THEN s.visitor_id END) AS new_visitors,
                COUNT(DISTINCT CASE WHEN s.is_returning = 1 THEN s.visitor_id END) AS returning_visitors,
                CAST(COALESCE(SUM(s.consent = 'anonymous'), 0) AS INTEGER) AS anonymous_sessions
         FROM analytics_sessions s",
    );
    push_session_scope(&mut sql, filters);
    sql.fetch_one::<DistinctRow>().await
}

async fn totals(filters: &ReportFilters) -> laravel::Result<Totals> {
    let (groups, distinct) = tokio::try_join!(daily_groups(filters), distinct_totals(filters))?;

    Ok(Totals::new(&groups, distinct))
}

/// One trend bucket: summed daily stats plus summed daily distinct returning visitors.
#[derive(Clone, Debug, Default)]
pub(crate) struct Bucket {
    pub key: String,
    pub stat: DailyStat,
    pub returning_visitors: i64,
}

async fn returning_by(filters: &ReportFilters, keys: &[&str]) -> laravel::Result<Vec<(Vec<String>, i64)>> {
    let mut sql = Sql::new("SELECT ");
    push_keys(&mut sql, keys);
    sql.push("COUNT(DISTINCT CASE WHEN s.is_returning = 1 THEN s.visitor_id END) AS returning_visitors FROM analytics_sessions s");
    push_session_scope(&mut sql, filters);
    push_group_by(&mut sql, keys.len());

    let mut rows = Vec::new();
    for row in sql.rows().await? {
        rows.push((row_keys(&row, keys.len())?, row.try_get::<i64>("returning_visitors")?));
    }

    Ok(rows)
}

fn bucket_key(filters: &ReportFilters, keys: &[String]) -> Option<String> {
    let date = keys.first()?;
    if filters.granularity == "hour" {
        return Some(hour_bucket(date, keys.get(1)?.parse().ok()?));
    }

    Some(bucket_of(date.parse().ok()?, &filters.granularity))
}

fn returning_keys(filters: &ReportFilters) -> &'static [&'static str] {
    if filters.granularity == "hour" {
        &["s.local_date", "s.local_hour"]
    } else {
        &["s.local_date"]
    }
}

/// Zero-filled buckets over the filter range at its granularity.
pub(crate) async fn bucketed(filters: &ReportFilters) -> laravel::Result<Vec<Bucket>> {
    let groups = async {
        if filters.granularity == "hour" {
            grouped(filters, &[HOUR], true, None).await
        } else {
            daily_groups(filters).await
        }
    };
    let (groups, returning) = tokio::try_join!(groups, returning_by(filters, returning_keys(filters)))?;

    Ok(fill_buckets(filters, &groups, returning))
}

fn fill_buckets(filters: &ReportFilters, groups: &[Group], returning: Vec<(Vec<String>, i64)>) -> Vec<Bucket> {
    let mut map: BTreeMap<String, Bucket> = buckets(filters.from, filters.to, &filters.granularity)
        .into_iter()
        .map(|key| {
            (
                key.clone(),
                Bucket {
                    key,
                    ..Bucket::default()
                },
            )
        })
        .collect();

    for group in groups {
        if let Some(bucket) = bucket_key(filters, &group.keys).and_then(|key| map.get_mut(&key)) {
            add(&mut bucket.stat, &group.stat);
        }
    }
    for (keys, returning) in returning {
        if let Some(bucket) = bucket_key(filters, &keys).and_then(|key| map.get_mut(&key)) {
            bucket.returning_visitors += returning;
        }
    }

    map.into_values().collect()
}

/// Range totals with the trend buckets. Daily-or-coarser buckets sum the same per-date groups as
/// the totals, so those groups are fetched once; hourly buckets have per-hour distinct visitors and
/// need their own query.
async fn totals_and_buckets(filters: &ReportFilters) -> laravel::Result<(Totals, Vec<Bucket>)> {
    if filters.granularity == "hour" {
        return tokio::try_join!(totals(filters), bucketed(filters));
    }

    let (groups, distinct, returning) = tokio::try_join!(
        daily_groups(filters),
        distinct_totals(filters),
        returning_by(filters, returning_keys(filters)),
    )?;

    Ok((
        Totals::new(&groups, distinct),
        fill_buckets(filters, &groups, returning),
    ))
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Kpi {
    pub value: f64,
    pub previous: Option<f64>,
    pub delta: Option<f64>,
    /// One value per trend bucket of the current range.
    pub series: Vec<f64>,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Kpis {
    pub total_visitors: Kpi,
    pub unique_visitors: Kpi,
    pub new_visitors: Kpi,
    pub returning_visitors: Kpi,
    pub sessions: Kpi,
    pub pageviews: Kpi,
    pub avg_duration_ms: Kpi,
    pub bounce_rate: Kpi,
    pub engagement_rate: Kpi,
    pub conversions: Kpi,
    pub conversion_rate: Kpi,
    /// Share of sessions recorded without consent (anonymous, per-day visitor ids).
    pub anonymous_share: f64,
}

/// KPI values in field order: total, unique, new, returning visitors, sessions, pageviews, avg duration,
/// bounce rate, engagement rate, conversions, conversion rate.
fn values(stat: &DailyStat, unique: i64, new: i64, returning: i64) -> [f64; 11] {
    [
        stat.visitors as f64,
        unique as f64,
        new as f64,
        returning as f64,
        stat.sessions as f64,
        stat.pageviews as f64,
        ratio(stat.duration_ms, stat.sessions),
        ratio(stat.bounces, stat.sessions),
        ratio(stat.engaged_sessions, stat.sessions),
        stat.conversions as f64,
        ratio(stat.converted_sessions, stat.sessions),
    ]
}

pub async fn kpis(filters: &ReportFilters) -> laravel::Result<Kpis> {
    let previous = async {
        match filters.comparison() {
            Some(comparison) => totals(&comparison).await.map(Some),
            None => Ok(None),
        }
    };
    let ((current, buckets), previous) = tokio::try_join!(totals_and_buckets(filters), previous)?;
    let series: Vec<[f64; 11]> = buckets
        .iter()
        .map(|bucket| {
            values(
                &bucket.stat,
                bucket.stat.visitors,
                bucket.stat.new_visitors,
                bucket.returning_visitors,
            )
        })
        .collect();

    let now = values(
        &current.stat,
        current.unique_visitors,
        current.new_visitors,
        current.returning_visitors,
    );
    let before = previous.as_ref().map(|totals| {
        values(
            &totals.stat,
            totals.unique_visitors,
            totals.new_visitors,
            totals.returning_visitors,
        )
    });
    let kpi = |index: usize| Kpi {
        value: now[index],
        previous: before.map(|before| before[index]),
        delta: before.and_then(|before| delta(now[index], before[index])),
        series: series.iter().map(|values| values[index]).collect(),
    };

    Ok(Kpis {
        total_visitors: kpi(0),
        unique_visitors: kpi(1),
        new_visitors: kpi(2),
        returning_visitors: kpi(3),
        sessions: kpi(4),
        pageviews: kpi(5),
        avg_duration_ms: kpi(6),
        bounce_rate: kpi(7),
        engagement_rate: kpi(8),
        conversions: kpi(9),
        conversion_rate: kpi(10),
        anonymous_share: ratio(current.anonymous_sessions, current.stat.sessions),
    })
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrendPoint {
    /// Bucket start: `YYYY-MM-DD`, or `YYYY-MM-DDTHH:00` for hourly buckets.
    pub date: String,
    /// Distinct visitors per day, summed over the days of the bucket (distinct per hour when hourly).
    pub visitors: i64,
    pub sessions: i64,
    pub pageviews: i64,
    pub conversions: i64,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Trend {
    pub granularity: String,
    pub points: Vec<TrendPoint>,
    /// The comparison window at the same granularity, aligned with `points` by index.
    pub comparison: Vec<TrendPoint>,
}

fn points(buckets: Vec<Bucket>) -> Vec<TrendPoint> {
    buckets
        .into_iter()
        .map(|bucket| TrendPoint {
            date: bucket.key,
            visitors: bucket.stat.visitors,
            sessions: bucket.stat.sessions,
            pageviews: bucket.stat.pageviews,
            conversions: bucket.stat.conversions,
        })
        .collect()
}

pub async fn trend(filters: &ReportFilters) -> laravel::Result<Trend> {
    let comparison = async {
        match filters.comparison() {
            Some(comparison) => bucketed(&comparison).await,
            None => Ok(Vec::new()),
        }
    };
    let (current, comparison) = tokio::try_join!(bucketed(filters), comparison)?;

    Ok(Trend {
        granularity: filters.granularity.clone(),
        points: points(current),
        comparison: points(comparison),
    })
}

/// Sessions per bucket and dimension value, zero-filled buckets.
async fn bucketed_by(
    filters: &ReportFilters,
    dimension: &'static str,
) -> laravel::Result<BTreeMap<String, BTreeMap<String, i64>>> {
    let column = Key::session(dimension_expression(dimension));
    let mut map: BTreeMap<String, BTreeMap<String, i64>> = buckets(filters.from, filters.to, &filters.granularity)
        .into_iter()
        .map(|key| (key, BTreeMap::new()))
        .collect();
    let groups = if filters.granularity == "hour" {
        grouped(filters, &[HOUR, column], true, None).await?
    } else {
        grouped(filters, &[column], true, Some(dimension)).await?
    };

    for group in groups {
        let Some(value) = group.keys.last().cloned() else {
            continue;
        };
        if group.stat.sessions == 0 {
            continue;
        }
        if let Some(bucket) = bucket_key(filters, &group.keys).and_then(|key| map.get_mut(&key)) {
            *bucket.entry(value).or_default() += group.stat.sessions;
        }
    }

    Ok(map)
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Choice {
    pub value: String,
    pub label: String,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChannelTrendPoint {
    pub date: String,
    /// Sessions per channel key.
    pub channels: BTreeMap<String, i64>,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChannelTrend {
    pub granularity: String,
    /// Channels present in the range, in display order.
    pub channels: Vec<Choice>,
    pub points: Vec<ChannelTrendPoint>,
}

pub async fn channel_trend(filters: &ReportFilters) -> laravel::Result<ChannelTrend> {
    let map = bucketed_by(filters, "channel").await?;
    let present: Vec<Choice> = CHANNELS
        .iter()
        .filter(|(key, _)| map.values().any(|bucket| bucket.contains_key(*key)))
        .map(|(key, label)| Choice {
            value: (*key).to_owned(),
            label: (*label).to_owned(),
        })
        .collect();

    Ok(ChannelTrend {
        granularity: filters.granularity.clone(),
        points: map
            .into_iter()
            .map(|(date, channels)| ChannelTrendPoint { date, channels })
            .collect(),
        channels: present,
    })
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LoyaltyShare {
    pub visitors: i64,
    pub sessions: i64,
    /// Share of sessions.
    pub share: f64,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LoyaltyPoint {
    pub date: String,
    pub new: i64,
    pub returning: i64,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewVsReturning {
    pub new: LoyaltyShare,
    pub returning: LoyaltyShare,
    /// Sessions per bucket.
    pub trend: Vec<LoyaltyPoint>,
}

pub async fn new_vs_returning(filters: &ReportFilters) -> laravel::Result<NewVsReturning> {
    let rows = breakdown(filters, "returning").await?;
    let share = |value: &str| {
        rows.iter()
            .find(|row| row.value == value)
            .map(|row| LoyaltyShare {
                visitors: row.metrics.visitors,
                sessions: row.metrics.sessions,
                share: row.metrics.share,
            })
            .unwrap_or_default()
    };
    let trend = bucketed_by(filters, "returning")
        .await?
        .into_iter()
        .map(|(date, values)| LoyaltyPoint {
            date,
            new: values.get("new").copied().unwrap_or(0),
            returning: values.get("returning").copied().unwrap_or(0),
        })
        .collect();

    Ok(NewVsReturning {
        new: share("new"),
        returning: share("returning"),
        trend,
    })
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HeatCell {
    /// 1-7, Monday = 1.
    pub dow: i64,
    pub hour: i64,
    pub sessions: i64,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Heatmap {
    /// All 168 cells, Monday 00:00 first.
    pub cells: Vec<HeatCell>,
    pub max: i64,
}

#[derive(FromRow)]
struct HeatRow {
    local_dow: i64,
    local_hour: i64,
    sessions: i64,
}

/// Sessions by local weekday and hour of start.
pub async fn heatmap(filters: &ReportFilters) -> laravel::Result<Heatmap> {
    let mut sql = Sql::new("SELECT s.local_dow, s.local_hour, COUNT(*) AS sessions FROM analytics_sessions s");
    push_session_scope(&mut sql, filters);
    sql.push(" GROUP BY s.local_dow, s.local_hour");
    let counts: BTreeMap<(i64, i64), i64> = sql
        .fetch::<HeatRow>()
        .await?
        .into_iter()
        .map(|row| ((row.local_dow, row.local_hour), row.sessions))
        .collect();

    let cells: Vec<HeatCell> = (1..=7)
        .flat_map(|dow| (0..24).map(move |hour| (dow, hour)))
        .map(|(dow, hour)| HeatCell {
            dow,
            hour,
            sessions: counts.get(&(dow, hour)).copied().unwrap_or(0),
        })
        .collect();

    Ok(Heatmap {
        max: cells.iter().map(|cell| cell.sessions).max().unwrap_or(0),
        cells,
    })
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Options {
    pub channels: Vec<Choice>,
    pub sources: Vec<Choice>,
    pub mediums: Vec<Choice>,
    pub campaigns: Vec<Choice>,
    pub devices: Vec<Choice>,
    pub browsers: Vec<Choice>,
    pub os: Vec<Choice>,
    pub countries: Vec<Choice>,
    pub goals: Vec<Choice>,
}

const OPTION_DIMENSIONS: [&str; 8] = [
    "channel", "source", "medium", "campaign", "device", "browser", "os", "country",
];

/// Filter dropdown values present in the range (ignoring the segment), most sessions first.
/// Cached briefly on the range alone: the dropdowns tolerate slight staleness, even for today.
pub async fn options(filters: &ReportFilters) -> laravel::Result<Options> {
    let key = format!("analytics:options:{}:{}", filters.from, filters.to);

    cache::remember(&key, 5.minutes(), || present_options(filters)).await
}

/// The top 100 values per dimension, from one pass over the range's sessions.
async fn present_options(filters: &ReportFilters) -> laravel::Result<Options> {
    let columns = OPTION_DIMENSIONS.map(|dimension| format!("s.{dimension}")).join(", ");
    let present = OPTION_DIMENSIONS
        .map(|dimension| {
            format!(
                "SELECT '{dimension}' AS dimension, CAST({dimension} AS TEXT) AS value, SUM(n) AS n \
                 FROM counts WHERE {dimension} <> '' GROUP BY 2"
            )
        })
        .join(" UNION ALL ");
    let mut sql = Sql::new(format!(
        "WITH counts AS MATERIALIZED (SELECT {columns}, COUNT(*) AS n FROM analytics_sessions s"
    ));
    sql.push(" WHERE s.local_date >= ")
        .bind(filters.from.to_string())
        .push(" AND s.local_date <= ")
        .bind(filters.to.to_string())
        .push(&format!(
            " GROUP BY {columns}), present AS ({present}), \
             ranked AS (SELECT dimension, value, \
                ROW_NUMBER() OVER (PARTITION BY dimension ORDER BY n DESC, value) AS position FROM present) \
             SELECT dimension, value FROM ranked WHERE position <= 100 ORDER BY dimension, position"
        ));

    let mut choices: BTreeMap<String, Vec<Choice>> = BTreeMap::new();
    for (dimension, value) in sql.fetch::<(String, String)>().await? {
        choices.entry(dimension.clone()).or_default().push(Choice {
            label: label(&dimension, &value),
            value,
        });
    }
    let mut take = |dimension: &str| choices.remove(dimension).unwrap_or_default();

    let mut channels = take("channel");
    channels.sort_by_key(|choice| CHANNELS.iter().position(|(key, _)| *key == choice.value));

    Ok(Options {
        channels,
        sources: take("source"),
        mediums: take("medium"),
        campaigns: take("campaign"),
        devices: take("device"),
        browsers: take("browser"),
        os: take("os"),
        countries: take("country"),
        goals: GOALS
            .iter()
            .map(|goal| Choice {
                value: goal.key.to_owned(),
                label: goal.label.to_owned(),
            })
            .collect(),
    })
}
