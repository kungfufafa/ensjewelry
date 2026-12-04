//! Page and interaction reports, computed from raw events (rollups don't hold paths or clicks).

use laravel::db::FromRow;
use serde::{Deserialize, Serialize};

use super::stats::push_event_scope;
use super::{ReportFilters, Sql, ratio};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PageRow {
    pub path: String,
    pub title: String,
    pub views: i64,
    pub unique_visitors: i64,
    pub avg_engaged_ms: f64,
    /// Pageviews that started a session.
    pub entries: i64,
    /// Pageviews that were the last of their session.
    pub exits: i64,
    pub exit_rate: f64,
    /// Average maximum scroll depth, 0-100.
    pub avg_scroll: f64,
}

#[derive(FromRow)]
struct PageQueryRow {
    path: String,
    title: String,
    views: i64,
    visitors: i64,
    engaged_ms: i64,
    entries: i64,
    exits: i64,
    scroll: i64,
}

pub async fn pages(filters: &ReportFilters) -> laravel::Result<Vec<PageRow>> {
    let mut sql = Sql::new(
        "SELECT e.path AS path, MAX(e.title) AS title, COUNT(*) AS views,
                COUNT(DISTINCT e.visitor_id) AS visitors,
                CAST(COALESCE(SUM(e.engaged_ms), 0) AS INTEGER) AS engaged_ms,
                CAST(COALESCE(SUM(e.sequence = 1), 0) AS INTEGER) AS entries,
                CAST(COALESCE(SUM(e.sequence = s.pageviews), 0) AS INTEGER) AS exits,
                CAST(COALESCE(SUM(e.scroll_depth), 0) AS INTEGER) AS scroll
         FROM analytics_events e JOIN analytics_sessions s ON s.id = e.session_id",
    );
    push_event_scope(&mut sql, filters);
    sql.push(" AND e.kind = 'pageview' GROUP BY e.path ORDER BY views DESC, e.path");

    Ok(sql
        .fetch::<PageQueryRow>()
        .await?
        .into_iter()
        .map(|row| PageRow {
            path: row.path,
            title: row.title,
            views: row.views,
            unique_visitors: row.visitors,
            avg_engaged_ms: ratio(row.engaged_ms, row.views),
            entries: row.entries,
            exits: row.exits,
            exit_rate: ratio(row.exits, row.views),
            avg_scroll: ratio(row.scroll, row.views),
        })
        .collect())
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct InteractionRow {
    pub name: String,
    pub label: String,
    /// Goal key when this click converts, else ''.
    pub goal: String,
    pub clicks: i64,
    pub sessions: i64,
}

/// Clicks by name and label.
pub async fn interactions(filters: &ReportFilters) -> laravel::Result<Vec<InteractionRow>> {
    let mut sql = Sql::new(
        "SELECT e.name AS name, e.label AS label, MAX(e.goal) AS goal, COUNT(*) AS clicks,
                COUNT(DISTINCT e.session_id) AS sessions
         FROM analytics_events e JOIN analytics_sessions s ON s.id = e.session_id",
    );
    push_event_scope(&mut sql, filters);
    sql.push(" AND e.kind = 'click' GROUP BY e.name, e.label ORDER BY clicks DESC, e.name, e.label");

    sql.fetch().await
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SectionRow {
    pub section: String,
    pub views: i64,
    pub sessions: i64,
    /// Share of all sessions in the range that saw the section.
    pub share: f64,
}

async fn session_count(filters: &ReportFilters) -> laravel::Result<i64> {
    let mut sql = Sql::new("SELECT COUNT(*) FROM analytics_sessions s");
    super::stats::push_session_scope(&mut sql, filters);

    Ok(sql.fetch_one::<i64>().await?.unwrap_or(0))
}

pub async fn sections(filters: &ReportFilters) -> laravel::Result<Vec<SectionRow>> {
    let mut sql = Sql::new(
        "SELECT e.section, COUNT(*), COUNT(DISTINCT e.session_id)
         FROM analytics_events e JOIN analytics_sessions s ON s.id = e.session_id",
    );
    push_event_scope(&mut sql, filters);
    sql.push(" AND e.name = 'section_view' AND e.section <> '' GROUP BY e.section ORDER BY 3 DESC, 1");
    let total = session_count(filters).await?;

    Ok(sql
        .fetch::<(String, i64, i64)>()
        .await?
        .into_iter()
        .map(|(section, views, sessions)| SectionRow {
            section,
            views,
            sessions,
            share: ratio(sessions, total),
        })
        .collect())
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct FlowRow {
    pub from_path: String,
    pub to_path: String,
    pub transitions: i64,
}

/// The most common page → next page transitions within sessions. Consecutive views of the same path
/// (reloads, SPA re-tracks) are not a move to another page, so they are left out.
pub async fn flows(filters: &ReportFilters) -> laravel::Result<Vec<FlowRow>> {
    let mut sql = Sql::new(
        // Materialized so SQLite builds a (session_id, sequence) lookup over pageviews instead of
        // walking every event of the session for each step.
        "WITH n AS MATERIALIZED (SELECT session_id, sequence, path FROM analytics_events WHERE kind = 'pageview')
         SELECT e.path AS from_path, n.path AS to_path, COUNT(*) AS transitions
         FROM analytics_events e
         JOIN n ON n.session_id = e.session_id AND n.sequence = e.sequence + 1 AND n.path <> e.path
         JOIN analytics_sessions s ON s.id = e.session_id",
    );
    push_event_scope(&mut sql, filters);
    sql.push(" AND e.kind = 'pageview' GROUP BY 1, 2 ORDER BY transitions DESC, 1, 2 LIMIT 50");

    sql.fetch().await
}
