//! Goals, conversion breakdowns and the funnel.

use std::collections::BTreeMap;

use laravel::db::FromRow;
use serde::{Deserialize, Serialize};

use super::filters::{bucket_of, buckets, hour_bucket};
use super::stats::{self, DimensionRow, push_event_scope, push_session_scope};
use super::{ReportFilters, Sql, delta, ratio};
use crate::config::analytics::{FUNNEL, FunnelRule, GOALS};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GoalCard {
    pub key: String,
    pub label: String,
    pub primary: bool,
    pub conversions: i64,
    pub converted_sessions: i64,
    /// Converted sessions / all sessions in the range.
    pub conversion_rate: f64,
    pub previous_conversions: Option<i64>,
    pub delta: Option<f64>,
}

#[derive(FromRow)]
struct GoalRow {
    goal: String,
    conversions: i64,
    sessions: i64,
}

async fn goal_rows(filters: &ReportFilters) -> laravel::Result<(BTreeMap<String, (i64, i64)>, i64)> {
    let mut sql = Sql::new(
        "SELECT e.goal AS goal, COUNT(*) AS conversions, COUNT(DISTINCT e.session_id) AS sessions
         FROM analytics_events e JOIN analytics_sessions s ON s.id = e.session_id",
    );
    push_event_scope(&mut sql, filters);
    sql.push(" AND e.goal <> '' GROUP BY e.goal");
    let rows = sql
        .fetch::<GoalRow>()
        .await?
        .into_iter()
        .map(|row| (row.goal, (row.conversions, row.sessions)))
        .collect();

    let mut count = Sql::new("SELECT COUNT(*) FROM analytics_sessions s");
    push_session_scope(&mut count, filters);

    Ok((rows, count.fetch_one::<i64>().await?.unwrap_or(0)))
}

pub async fn goals(filters: &ReportFilters) -> laravel::Result<Vec<GoalCard>> {
    let (current, sessions) = goal_rows(filters).await?;
    let previous = match filters.comparison() {
        Some(comparison) => Some(goal_rows(&comparison).await?.0),
        None => None,
    };

    Ok(GOALS
        .iter()
        .map(|goal| {
            let (conversions, converted) = current.get(goal.key).copied().unwrap_or_default();
            let previous_conversions = previous
                .as_ref()
                .map(|previous| previous.get(goal.key).map_or(0, |(conversions, _)| *conversions));
            GoalCard {
                key: goal.key.to_owned(),
                label: goal.label.to_owned(),
                primary: goal.primary,
                conversions,
                converted_sessions: converted,
                conversion_rate: ratio(converted, sessions),
                previous_conversions,
                delta: previous_conversions.and_then(|previous| delta(conversions as f64, previous as f64)),
            }
        })
        .collect())
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConversionPoint {
    pub date: String,
    pub total: i64,
    /// Conversions per goal key.
    pub goals: BTreeMap<String, i64>,
}

/// Conversions per bucket and goal, zero-filled.
pub async fn conversion_trend(filters: &ReportFilters) -> laravel::Result<Vec<ConversionPoint>> {
    let hourly = filters.granularity == "hour";
    let mut sql = Sql::new(if hourly {
        "SELECT e.local_date, CAST(e.local_hour AS TEXT), e.goal, COUNT(*)"
    } else {
        "SELECT e.local_date, '', e.goal, COUNT(*)"
    });
    sql.push(" FROM analytics_events e JOIN analytics_sessions s ON s.id = e.session_id");
    push_event_scope(&mut sql, filters);
    sql.push(" AND e.goal <> '' GROUP BY 1, 2, 3");

    let mut points: BTreeMap<String, ConversionPoint> = buckets(filters.from, filters.to, &filters.granularity)
        .into_iter()
        .map(|date| {
            (
                date.clone(),
                ConversionPoint {
                    date,
                    ..ConversionPoint::default()
                },
            )
        })
        .collect();
    for (date, hour, goal, count) in sql.fetch::<(String, String, String, i64)>().await? {
        let key = if hourly {
            hour_bucket(&date, hour.parse().unwrap_or(0))
        } else {
            match date.parse() {
                Ok(date) => bucket_of(date, &filters.granularity),
                Err(_) => continue,
            }
        };
        if let Some(point) = points.get_mut(&key) {
            point.total += count;
            *point.goals.entry(goal).or_default() += count;
        }
    }

    Ok(points.into_values().collect())
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FunnelStepRow {
    pub key: String,
    pub label: String,
    pub sessions: i64,
    /// Sessions at this step / sessions at the first step.
    pub rate_from_start: f64,
    /// Sessions at this step / sessions at the previous step.
    pub rate_from_previous: f64,
    /// Sessions lost since the previous step.
    pub drop_off: i64,
}

fn push_rule(sql: &mut Sql, rule: &FunnelRule) {
    match rule {
        FunnelRule::SessionStarted => sql.push("1 = 1"),
        FunnelRule::SectionReached(sections) => sql
            .push("(e.name = 'section_view' OR e.kind = 'click') AND e.section IN ")
            .bind_list(sections),
        // `+` keeps SQLite on the per-session index; on `(kind, occurred_at)` it walks every later click.
        FunnelRule::Clicked(names) => sql.push("+e.kind = 'click' AND e.name IN ").bind_list(names),
        FunnelRule::Goal(goal) => sql.push("e.goal = ").bind(*goal),
    };
}

/// Sessions reaching each funnel step in order: a step counts at its first occurrence at or after the
/// previous step's time, so later steps can't be reached before earlier ones.
pub async fn funnel(filters: &ReportFilters) -> laravel::Result<Vec<FunnelStepRow>> {
    // Without MATERIALIZED SQLite inlines each step into every later one and reruns its subqueries.
    let mut sql = Sql::new("WITH f0 AS MATERIALIZED (SELECT s.id AS id, s.started_at AS t FROM analytics_sessions s");
    push_session_scope(&mut sql, filters);
    sql.push(")");
    for (index, step) in FUNNEL.iter().enumerate().skip(1) {
        sql.push(&format!(
            ", f{index} AS MATERIALIZED (SELECT p.id AS id, (SELECT MIN(e.occurred_at) FROM analytics_events e \
             WHERE e.session_id = p.id AND e.occurred_at >= p.t AND "
        ));
        push_rule(&mut sql, &step.rule);
        sql.push(&format!(") AS t FROM f{} p WHERE p.t IS NOT NULL)", index - 1));
    }
    let counts: Vec<String> = (0..FUNNEL.len())
        .map(|index| format!("(SELECT COUNT(t) FROM f{index})"))
        .collect();
    sql.push(" SELECT ").push(&counts.join(" || ',' || "));

    let counts: Vec<i64> = sql
        .fetch_one::<String>()
        .await?
        .unwrap_or_default()
        .split(',')
        .map(|count| count.parse().unwrap_or(0))
        .collect();
    let first = counts.first().copied().unwrap_or(0);

    Ok(FUNNEL
        .iter()
        .enumerate()
        .map(|(index, step)| {
            let sessions = counts.get(index).copied().unwrap_or(0);
            let previous = if index == 0 {
                sessions
            } else {
                counts.get(index - 1).copied().unwrap_or(0)
            };
            FunnelStepRow {
                key: step.key.to_owned(),
                label: step.label.to_owned(),
                sessions,
                rate_from_start: ratio(sessions, first),
                rate_from_previous: ratio(sessions, previous),
                drop_off: previous - sessions,
            }
        })
        .collect())
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct ConversionRow {
    pub value: String,
    /// Goal key for label rows; '' when the row spans goals.
    pub goal: String,
    pub conversions: i64,
    pub sessions: i64,
}

async fn conversions_by(filters: &ReportFilters, column: &str, by_goal: bool) -> laravel::Result<Vec<ConversionRow>> {
    let goal = if by_goal { "e.goal" } else { "''" };
    let mut sql = Sql::new(format!(
        "SELECT {column} AS value, {goal} AS goal, COUNT(*) AS conversions, COUNT(DISTINCT e.session_id) AS sessions
         FROM analytics_events e JOIN analytics_sessions s ON s.id = e.session_id"
    ));
    push_event_scope(&mut sql, filters);
    sql.push(" AND e.goal <> '' GROUP BY 1, 2 ORDER BY conversions DESC, 1");

    sql.fetch().await
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConversionBreakdowns {
    pub by_channel: Vec<DimensionRow>,
    pub by_campaign: Vec<DimensionRow>,
    pub by_landing: Vec<DimensionRow>,
    pub by_page: Vec<ConversionRow>,
    pub by_label: Vec<ConversionRow>,
}

fn by_conversions(mut rows: Vec<DimensionRow>) -> Vec<DimensionRow> {
    rows.sort_by(|a, b| {
        b.metrics
            .conversions
            .cmp(&a.metrics.conversions)
            .then_with(|| b.metrics.sessions.cmp(&a.metrics.sessions))
            .then_with(|| a.value.cmp(&b.value))
    });
    rows
}

pub async fn breakdowns(filters: &ReportFilters) -> laravel::Result<ConversionBreakdowns> {
    Ok(ConversionBreakdowns {
        by_channel: by_conversions(stats::breakdown(filters, "channel").await?),
        by_campaign: by_conversions(stats::breakdown(filters, "campaign").await?),
        by_landing: by_conversions(stats::breakdown(filters, "entry_path").await?),
        by_page: conversions_by(filters, "e.path", false).await?,
        by_label: conversions_by(filters, "e.label", true).await?,
    })
}
