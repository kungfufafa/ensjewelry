//! Live view of the last minutes, independent of the report filters.

use laravel::db::FromRow;
use laravel::time::{Timestamp, ToSpan};
use serde::{Deserialize, Serialize};

use super::Sql;
use crate::analytics::local_time::local_today;
use crate::config::analytics::Analytics;

const ACTIVE_MINUTES: i64 = 5;
const MINUTES: i64 = 30;
const FEED_SIZE: i64 = 50;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct ActiveSession {
    pub id: String,
    pub visitor_id: String,
    pub current_path: String,
    pub pageviews: i64,
    pub device: String,
    pub browser: String,
    pub country: String,
    pub region: String,
    pub city: String,
    pub channel: String,
    pub source: String,
    pub started_at: Timestamp,
    pub last_activity_at: Timestamp,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MinutePoint {
    /// Start of the minute (UTC).
    pub at: Timestamp,
    /// `HH:MM` in the reporting timezone.
    pub label: String,
    pub pageviews: i64,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct LiveEvent {
    pub id: i64,
    pub kind: String,
    pub name: String,
    pub path: String,
    pub label: String,
    pub section: String,
    pub goal: String,
    pub occurred_at: Timestamp,
    pub session_id: String,
    pub visitor_id: String,
    pub device: String,
    pub country: String,
    pub city: String,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct TodayTotals {
    pub visitors: i64,
    pub sessions: i64,
    pub pageviews: i64,
    pub conversions: i64,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Realtime {
    /// Distinct visitors active in the last 5 minutes.
    pub active_visitors: i64,
    pub active_sessions: Vec<ActiveSession>,
    /// Pageviews per minute over the last 30 minutes, oldest first.
    pub minutes: Vec<MinutePoint>,
    /// The 50 most recent events, newest first.
    pub events: Vec<LiveEvent>,
    pub today: TodayTotals,
    pub generated_at: Timestamp,
}

pub async fn realtime() -> laravel::Result<Realtime> {
    let timezone = Analytics::current().timezone;
    let now = laravel::now().timestamp();
    let active_since = now.checked_sub(ACTIVE_MINUTES.minutes())?;

    let mut sessions = Sql::new(
        "SELECT s.id, s.visitor_id, s.exit_path AS current_path, s.pageviews, s.device, s.browser, s.country,
                s.region, s.city, s.channel, s.source, s.started_at, s.last_activity_at
         FROM analytics_sessions s WHERE s.last_activity_at >= ",
    );
    sessions
        .bind(active_since)
        .push(" ORDER BY s.last_activity_at DESC, s.id LIMIT 100");
    let active_sessions = sessions.fetch::<ActiveSession>().await?;

    let mut visitors = Sql::new("SELECT COUNT(DISTINCT visitor_id) FROM analytics_sessions WHERE last_activity_at >= ");
    visitors.bind(active_since);
    let active_visitors = visitors.fetch_one::<i64>().await?.unwrap_or(0);

    let second = now.as_second();
    let current_minute = Timestamp::from_second(second - second.rem_euclid(60))?;
    let first_minute = current_minute.checked_sub((MINUTES - 1).minutes())?;
    let mut pageviews =
        Sql::new("SELECT occurred_at FROM analytics_events WHERE kind = 'pageview' AND occurred_at >= ");
    pageviews.bind(first_minute);
    let mut counts = vec![0_i64; MINUTES as usize];
    for at in pageviews.fetch::<Timestamp>().await? {
        let index = (at.as_second() - first_minute.as_second()).div_euclid(60);
        if let Some(count) = usize::try_from(index).ok().and_then(|index| counts.get_mut(index)) {
            *count += 1;
        }
    }
    let mut minutes = Vec::with_capacity(counts.len());
    for (index, pageviews) in counts.into_iter().enumerate() {
        let at = first_minute.checked_add((index as i64).minutes())?;
        minutes.push(MinutePoint {
            at,
            label: at.in_tz(&timezone)?.strftime("%H:%M").to_string(),
            pageviews,
        });
    }

    let mut feed = Sql::new(
        "SELECT e.id, e.kind, e.name, e.path, e.label, e.section, e.goal, e.occurred_at, e.session_id,
                e.visitor_id, COALESCE(s.device, '') AS device, COALESCE(s.country, '') AS country,
                COALESCE(s.city, '') AS city
         FROM analytics_events e LEFT JOIN analytics_sessions s ON s.id = e.session_id
         ORDER BY e.occurred_at DESC, e.id DESC LIMIT ",
    );
    feed.bind(FEED_SIZE);
    let events = feed.fetch::<LiveEvent>().await?;

    let today = local_today(&timezone)?.to_string();
    let mut totals = Sql::new("SELECT (SELECT COUNT(DISTINCT visitor_id) FROM analytics_sessions WHERE local_date = ");
    totals
        .bind(today.clone())
        .push(") AS visitors, (SELECT COUNT(*) FROM analytics_sessions WHERE local_date = ")
        .bind(today.clone())
        .push(") AS sessions, (SELECT COUNT(*) FROM analytics_events WHERE kind = 'pageview' AND local_date = ")
        .bind(today.clone())
        .push(") AS pageviews, (SELECT COUNT(*) FROM analytics_events WHERE goal <> '' AND local_date = ")
        .bind(today)
        .push(") AS conversions");
    let today = totals.fetch_one::<TodayTotals>().await?.unwrap_or_default();

    Ok(Realtime {
        active_visitors,
        active_sessions,
        minutes,
        events,
        today,
        generated_at: now,
    })
}
