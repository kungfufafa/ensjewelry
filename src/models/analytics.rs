use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::time::{Timestamp, ToSpan};

use crate::analytics::local_time::local_time;

#[model(table = "analytics_visitors")]
#[serde(rename_all = "camelCase")]
pub struct AnalyticsVisitor {
    /// A UUID for consented visitors, `a_` + a daily hash for anonymous ones.
    pub id: String,
    #[default]
    pub is_anonymous: bool,
    pub first_seen_at: Timestamp,
    pub last_seen_at: Timestamp,
    pub first_local_date: String,
    #[default]
    pub sessions_count: i64,
    #[default]
    pub pageviews_count: i64,
    #[default]
    pub events_count: i64,
    #[default]
    pub conversions_count: i64,
    #[default]
    pub engaged_ms: i64,
    #[default]
    pub first_channel: String,
    #[default]
    pub first_source: String,
    #[default]
    pub first_medium: String,
    #[default]
    pub first_campaign: String,
    #[default]
    pub first_referrer_host: String,
    #[default]
    pub first_landing_path: String,
    #[default]
    pub device: String,
    #[default]
    pub browser: String,
    #[default]
    pub os: String,
    #[default]
    pub country: String,
    #[default]
    pub region: String,
    #[default]
    pub city: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model(table = "analytics_sessions")]
#[serde(rename_all = "camelCase")]
pub struct AnalyticsSession {
    pub id: String,
    pub visitor_id: String,
    #[default]
    pub session_number: i64,
    #[default]
    pub is_returning: bool,
    /// `granted` or `anonymous`.
    #[default]
    pub consent: String,
    pub started_at: Timestamp,
    pub last_activity_at: Timestamp,
    #[default]
    pub duration_ms: i64,
    pub local_date: String,
    pub local_hour: i64,
    pub local_dow: i64,
    #[default]
    pub entry_path: String,
    #[default]
    pub exit_path: String,
    #[default]
    pub pageviews: i64,
    #[default]
    pub interactions: i64,
    #[default]
    pub engaged_ms: i64,
    #[default]
    pub max_scroll: i64,
    #[default]
    pub is_engaged: bool,
    #[default]
    pub is_bounce: bool,
    #[default]
    pub conversions: i64,
    #[default]
    pub converted: bool,
    #[default]
    pub channel: String,
    #[default]
    pub source: String,
    #[default]
    pub medium: String,
    #[default]
    pub campaign: String,
    #[default]
    pub term: String,
    #[default]
    pub content: String,
    #[default]
    pub referrer_host: String,
    #[default]
    pub referrer_path: String,
    #[default]
    pub click_id: String,
    #[default]
    pub device: String,
    #[default]
    pub browser: String,
    #[default]
    pub browser_version: String,
    #[default]
    pub os: String,
    #[default]
    pub os_version: String,
    #[default]
    pub screen_width: i64,
    #[default]
    pub language: String,
    #[default]
    pub timezone: String,
    #[default]
    pub country: String,
    #[default]
    pub region: String,
    #[default]
    pub city: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model(table = "analytics_events")]
#[serde(rename_all = "camelCase")]
pub struct AnalyticsEvent {
    pub id: i64,
    pub session_id: String,
    pub visitor_id: String,
    /// `pageview`, `click`, `section` or `custom`.
    pub kind: String,
    pub name: String,
    #[default]
    pub path: String,
    #[default]
    pub title: String,
    #[default]
    pub label: String,
    #[default]
    pub target: String,
    #[default]
    pub section: String,
    #[default]
    pub pageview_id: String,
    #[default]
    pub goal: String,
    pub occurred_at: Timestamp,
    pub local_date: String,
    pub local_hour: i64,
    pub local_dow: i64,
    #[default]
    pub engaged_ms: i64,
    #[default]
    pub scroll_depth: i64,
    #[default]
    pub sequence: i64,
    pub created_at: Option<Timestamp>,
}

fn local_columns(at: Timestamp) -> (String, i64, i64) {
    let local = local_time(at, &crate::config::analytics::Analytics::current().timezone)
        .expect("the analytics timezone is valid");

    (local.date, local.hour, local.dow)
}

#[factory(AnalyticsVisitor)]
pub struct AnalyticsVisitorFactory;

impl AnalyticsVisitorFactory {
    fn definition(_fake: &mut Faker) -> impl IntoCreate<AnalyticsVisitor> {
        let now = laravel::now().timestamp();
        let (local_date, _, _) = local_columns(now);

        create!(AnalyticsVisitor {
            id: laravel::str::uuid().to_string(),
            is_anonymous: false,
            first_seen_at: now,
            last_seen_at: now,
            first_local_date: local_date,
            sessions_count: 1,
            pageviews_count: 1,
            first_channel: "direct",
            first_source: "(direct)",
            first_medium: "(none)",
            first_landing_path: "/",
            device: "mobile",
            browser: "Safari",
            os: "iOS",
            country: "ID",
        })
    }

    pub fn anonymous(self) -> Self {
        self.state(|visitor, fake| {
            visitor
                .id(format!("a_{}", fake.alphanumeric(24).to_lowercase()))
                .is_anonymous(true)
        })
    }
}

/// Every column can be overridden, e.g. `create!(AnalyticsSession::factory() { visitor_id: &v.id, channel: "paid" })`.
/// Local columns default to the reporting timezone of `started_at` = now; override them together with `started_at`.
#[factory(AnalyticsSession)]
pub struct AnalyticsSessionFactory;

impl AnalyticsSessionFactory {
    fn definition(_fake: &mut Faker) -> impl IntoCreate<AnalyticsSession> {
        let now = laravel::now().timestamp();
        let (local_date, local_hour, local_dow) = local_columns(now);

        create!(AnalyticsSession {
            id: laravel::str::uuid().to_string(),
            visitor_id: laravel::str::uuid().to_string(),
            session_number: 1,
            is_returning: false,
            consent: "granted",
            started_at: now,
            last_activity_at: now,
            duration_ms: 0,
            local_date,
            local_hour,
            local_dow,
            entry_path: "/",
            exit_path: "/",
            pageviews: 1,
            is_bounce: true,
            channel: "direct",
            source: "(direct)",
            medium: "(none)",
            device: "mobile",
            browser: "Safari",
            browser_version: "17",
            os: "iOS",
            os_version: "17.0",
            screen_width: 390,
            language: "id-ID",
            timezone: "Asia/Jakarta",
            country: "ID",
        })
    }

    /// Starts the session at `at` with matching local columns; ends it `duration_ms` later.
    pub fn started_at(self, at: Timestamp, duration_ms: i64) -> Self {
        let (local_date, local_hour, local_dow) = local_columns(at);
        let last = at.checked_add(duration_ms.milliseconds()).unwrap_or(at);

        self.state(move |session, _| {
            session
                .started_at(at)
                .last_activity_at(last)
                .duration_ms(duration_ms)
                .local_date(&local_date)
                .local_hour(local_hour)
                .local_dow(local_dow)
        })
    }
}

/// Defaults to a pageview at now; use `occurred_at(..)` to move it with its local columns.
#[factory(AnalyticsEvent)]
pub struct AnalyticsEventFactory;

impl AnalyticsEventFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<AnalyticsEvent> {
        let now = laravel::now().timestamp();
        let (local_date, local_hour, local_dow) = local_columns(now);

        create!(AnalyticsEvent {
            session_id: laravel::str::uuid().to_string(),
            visitor_id: laravel::str::uuid().to_string(),
            kind: "pageview",
            name: "pageview",
            path: "/",
            title: "En's Collections",
            pageview_id: fake.alphanumeric(16),
            occurred_at: now,
            local_date,
            local_hour,
            local_dow,
            sequence: 1,
        })
    }

    pub fn occurred_at(self, at: Timestamp) -> Self {
        let (local_date, local_hour, local_dow) = local_columns(at);

        self.state(move |event, _| {
            event
                .occurred_at(at)
                .local_date(&local_date)
                .local_hour(local_hour)
                .local_dow(local_dow)
        })
    }

    pub fn click(self, name: &'static str) -> Self {
        let goal = crate::config::analytics::goal_for_event(name).map_or("", |goal| goal.key);

        self.state(move |event, _| event.kind("click").name(name).sequence(0).goal(goal))
    }
}
