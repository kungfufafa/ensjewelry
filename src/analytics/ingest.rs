use laravel::db::{self, col, values};
use laravel::model::{create, update};
use laravel::str::Uuid;
use laravel::time::Timestamp;
use laravel::validation::Validate;
use serde::Deserialize;

use crate::analytics::channel::{self, Acquisition};
use crate::analytics::geo::Geo;
use crate::analytics::local_time::{LocalTime, local_time};
use crate::analytics::{salts, user_agent};
use crate::config::analytics::{Analytics, goal_for_event};
use crate::models::{AnalyticsEvent, AnalyticsSession, AnalyticsVisitor};

const MAX_ENGAGED_MS: i64 = 6 * 60 * 60 * 1000;
const ENGAGED_THRESHOLD_MS: i64 = 10_000;

/// One beacon payload. Keys are short on the wire to keep the tracker small.
#[derive(Clone, Debug, Default, Deserialize, Validate)]
pub struct Hit {
    #[serde(rename = "t")]
    #[validate(required, one_of(["pageview", "engagement", "click", "section", "consent"]))]
    pub kind: String,
    #[serde(rename = "c", default)]
    #[validate(one_of(["granted", "denied", "pending"]))]
    pub consent: Option<String>,
    #[serde(rename = "p", default)]
    pub path: Option<String>,
    #[serde(rename = "u", default)]
    pub url: Option<String>,
    #[serde(rename = "r", default)]
    pub referrer: Option<String>,
    #[serde(rename = "ti", default)]
    pub title: Option<String>,
    #[serde(rename = "pv", default)]
    #[validate(regex(r"\A[A-Za-z0-9]{8,32}\z"))]
    pub pageview_id: Option<String>,
    #[serde(rename = "sw", default)]
    pub screen_width: Option<i64>,
    #[serde(rename = "lg", default)]
    pub language: Option<String>,
    #[serde(rename = "tz", default)]
    pub timezone: Option<String>,
    #[serde(rename = "n", default)]
    #[validate(regex(r"\A[a-z0-9_]{1,64}\z"))]
    pub name: Option<String>,
    #[serde(rename = "l", default)]
    pub label: Option<String>,
    #[serde(rename = "h", default)]
    pub href: Option<String>,
    #[serde(rename = "s", default)]
    #[validate(regex(r"\A[A-Za-z0-9_-]{0,64}\z"))]
    pub section: Option<String>,
    #[serde(rename = "e", default)]
    pub engaged_ms: Option<i64>,
    #[serde(rename = "d", default)]
    pub scroll_depth: Option<i64>,
}

/// Request facts the collect endpoint resolved; the raw IP and user agent are used in memory only.
#[derive(Clone, Debug, Default)]
pub struct HitContext {
    pub ip: String,
    pub user_agent: String,
    pub host: String,
    /// Raw `ens_vid` cookie, if the browser sent one.
    pub visitor_cookie: Option<String>,
    pub geo: Geo,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum CookieAction {
    Keep,
    /// (Re)issue `ens_vid` with this visitor id.
    Set(String),
    Expire,
}

/// Records one hit and tells the caller what to do with the visitor cookie.
pub async fn ingest(hit: &Hit, context: &HitContext) -> laravel::Result<CookieAction> {
    let config = Analytics::current();
    let now = laravel::now().timestamp();
    let local = local_time(now, &config.timezone)?;
    let clock = Clock { now, local };

    if hit.consent.as_deref() != Some("granted") {
        let cookie = if context.visitor_cookie.is_some() {
            CookieAction::Expire
        } else {
            CookieAction::Keep
        };

        if !config.cookieless || (hit.kind == "consent" && hit.url.is_none()) {
            return Ok(cookie);
        }

        let salt = salts::salt_for(&clock.local.date).await?;
        let visitor = Visitor {
            id: salts::anonymous_id(&salt, &context.ip, &context.user_agent, &context.host),
            anonymous: true,
        };

        db::transaction_with_attempts(3, async |_| {
            take_write_lock().await?;
            record(hit, context, &visitor, None, &clock, &config).await
        })
        .await?;

        return Ok(cookie);
    }

    let cookie_id = context
        .visitor_cookie
        .as_deref()
        .filter(|value| value.parse::<Uuid>().is_ok());
    let visitor = Visitor {
        id: cookie_id.map_or_else(|| laravel::str::uuid().to_string(), str::to_owned),
        anonymous: false,
    };
    // Only the consent upgrade itself may claim today's anonymous visitor: the hash is shared by
    // everyone behind the same IP and UA, so merging on later hits would absorb other people.
    let upgrades_consent = hit.kind == "consent" && cookie_id.is_none();
    let anonymous_id = if upgrades_consent && config.cookieless {
        salts::existing(&clock.local.date)
            .await?
            .map(|salt| salts::anonymous_id(&salt, &context.ip, &context.user_agent, &context.host))
    } else {
        None
    };

    let refresh = db::transaction_with_attempts(3, async |_| {
        take_write_lock().await?;
        if let Some(anonymous_id) = &anonymous_id {
            merge(anonymous_id, &visitor.id, clock.now).await?;
        }

        let existing = AnalyticsVisitor::find(visitor.id.as_str()).await?;
        let seen_today = match &existing {
            Some(existing) => local_time(existing.last_seen_at, &config.timezone)?.date == clock.local.date,
            None => false,
        };

        record(hit, context, &visitor, Some(existing), &clock, &config).await?;

        Ok(cookie_id.is_none() || !seen_today)
    })
    .await?;

    Ok(if refresh {
        CookieAction::Set(visitor.id)
    } else {
        CookieAction::Keep
    })
}

/// SQLite begins a transaction as a reader, and a reader that writes after another connection's
/// commit fails at once with SQLITE_BUSY instead of waiting. Writing first takes the write lock up
/// front, so concurrent beacons queue on the busy timeout rather than failing.
async fn take_write_lock() -> laravel::Result<()> {
    db::query!("UPDATE analytics_salts SET day = day WHERE 1 = 0")
        .update()
        .await?;

    Ok(())
}

/// GA4-style engaged session.
pub const fn is_engaged(engaged_ms: i64, pageviews: i64, conversions: i64) -> bool {
    engaged_ms >= ENGAGED_THRESHOLD_MS || pageviews >= 2 || conversions >= 1
}

/// A session without engagement and without any interaction.
pub const fn is_bounce(engaged_ms: i64, pageviews: i64, conversions: i64, interactions: i64) -> bool {
    !is_engaged(engaged_ms, pageviews, conversions) && pageviews <= 1 && interactions == 0
}

/// Folds today's anonymous visitor into the consented one: sessions and events move over,
/// counters add up, the earliest first touch wins, and session numbers are recomputed.
pub async fn merge(anonymous_id: &str, persistent_id: &str, now: Timestamp) -> laravel::Result<()> {
    let Some(anonymous) = AnalyticsVisitor::find(anonymous_id).await? else {
        return Ok(());
    };

    for table in ["analytics_sessions", "analytics_events"] {
        db::table(table)
            .filter(col("visitor_id").eq(anonymous_id))
            .update(values! { visitor_id: persistent_id })
            .await?;
    }

    match AnalyticsVisitor::find(persistent_id).await? {
        None => {
            db::table("analytics_visitors")
                .filter(col("id").eq(anonymous_id))
                .update(values! { id: persistent_id, is_anonymous: false, updated_at: now })
                .await?;
        }
        Some(mut persistent) => {
            let earlier = if anonymous.first_seen_at < persistent.first_seen_at {
                &anonymous
            } else {
                &persistent
            };
            let first = (
                earlier.first_seen_at,
                earlier.first_local_date.clone(),
                earlier.first_channel.clone(),
                earlier.first_source.clone(),
                earlier.first_medium.clone(),
                earlier.first_campaign.clone(),
                earlier.first_referrer_host.clone(),
                earlier.first_landing_path.clone(),
            );
            let last_seen_at = anonymous.last_seen_at.max(persistent.last_seen_at);
            let pageviews = persistent.pageviews_count + anonymous.pageviews_count;
            let events = persistent.events_count + anonymous.events_count;
            let conversions = persistent.conversions_count + anonymous.conversions_count;
            let engaged_ms = persistent.engaged_ms + anonymous.engaged_ms;

            update!(persistent {
                first_seen_at: first.0,
                first_local_date: first.1,
                first_channel: first.2,
                first_source: first.3,
                first_medium: first.4,
                first_campaign: first.5,
                first_referrer_host: first.6,
                first_landing_path: first.7,
                last_seen_at: last_seen_at,
                pageviews_count: pageviews,
                events_count: events,
                conversions_count: conversions,
                engaged_ms: engaged_ms,
            })
            .await?;
            anonymous.delete().await?;
        }
    }

    renumber_sessions(persistent_id).await
}

struct Visitor {
    id: String,
    anonymous: bool,
}

struct Clock {
    now: Timestamp,
    local: LocalTime,
}

/// `known` is the visitor row already loaded in this transaction (`Some(None)` when it does not
/// exist yet), so the pageview path can skip looking it up again.
async fn record(
    hit: &Hit,
    context: &HitContext,
    visitor: &Visitor,
    known: Option<Option<AnalyticsVisitor>>,
    clock: &Clock,
    config: &Analytics,
) -> laravel::Result<()> {
    match hit.kind.as_str() {
        "pageview" => pageview(hit, context, visitor, known, clock, config).await,
        "engagement" => engagement(hit, visitor, clock, config).await,
        "click" | "section" => interaction(hit, visitor, clock, config).await,
        "consent" => consent(hit, context, visitor, known, clock, config).await,
        _ => Ok(()),
    }
}

/// A consent change can switch the visitor's identity mid-visit (a new cookie id, or back to the
/// anonymous hash). When that identity has no active session, the consent hit's page context
/// opens one, or every later click and engagement of the visit would be dropped.
async fn consent(
    hit: &Hit,
    context: &HitContext,
    visitor: &Visitor,
    known: Option<Option<AnalyticsVisitor>>,
    clock: &Clock,
    config: &Analytics,
) -> laravel::Result<()> {
    if hit.url.is_none() || active_session(&visitor.id, clock.now, config).await?.is_some() {
        return Ok(());
    }

    pageview(hit, context, visitor, known, clock, config).await
}

async fn pageview(
    hit: &Hit,
    context: &HitContext,
    visitor: &Visitor,
    known: Option<Option<AnalyticsVisitor>>,
    clock: &Clock,
    config: &Analytics,
) -> laravel::Result<()> {
    let own_hosts = config.own_hosts();
    let path = hit_path(hit);
    let landing = channel::parse_landing(hit.url.as_deref().unwrap_or_default());
    let referrer = channel::parse_referrer(hit.referrer.as_deref().unwrap_or_default(), &own_hosts);
    let acquisition = channel::classify(&landing.utm, &landing.click_id, &referrer.host, &own_hosts);
    let agent = user_agent::parse(&context.user_agent, hit.screen_width);
    let geo = &context.geo;

    let existing = match known {
        Some(existing) => existing,
        None => AnalyticsVisitor::find(visitor.id.as_str()).await?,
    };
    let profile = match existing {
        Some(profile) => profile,
        None => {
            create!(AnalyticsVisitor {
                id: &visitor.id,
                is_anonymous: visitor.anonymous,
                first_seen_at: clock.now,
                last_seen_at: clock.now,
                first_local_date: &clock.local.date,
                first_channel: &acquisition.channel,
                first_source: &acquisition.source,
                first_medium: &acquisition.medium,
                first_campaign: &acquisition.campaign,
                first_referrer_host: &referrer.host,
                first_landing_path: &path,
            })
            .await?
        }
    };

    let active = active_session(&visitor.id, clock.now, config)
        .await?
        .filter(|session| !starts_new_campaign(session, &acquisition));
    let (session, sessions_count) = match active {
        Some(session) => (session, profile.sessions_count),
        None => {
            let number = i64::try_from(
                AnalyticsSession::query()
                    .filter(AnalyticsSession::visitor_id.eq(visitor.id.as_str()))
                    .count()
                    .await?,
            )
            .unwrap_or(i64::MAX - 1)
                + 1;
            let session = create!(AnalyticsSession {
                id: laravel::str::uuid().to_string(),
                visitor_id: &visitor.id,
                session_number: number,
                is_returning: number > 1,
                consent: if visitor.anonymous { "anonymous" } else { "granted" },
                started_at: clock.now,
                last_activity_at: clock.now,
                duration_ms: 0,
                local_date: &clock.local.date,
                local_hour: clock.local.hour,
                local_dow: clock.local.dow,
                entry_path: &path,
                exit_path: &path,
                pageviews: 0,
                channel: &acquisition.channel,
                source: &acquisition.source,
                medium: &acquisition.medium,
                campaign: &acquisition.campaign,
                term: &acquisition.term,
                content: &acquisition.content,
                referrer_host: &referrer.host,
                referrer_path: &referrer.path,
                click_id: &landing.click_id,
                device: &agent.device,
                browser: &agent.browser,
                browser_version: &agent.browser_version,
                os: &agent.os,
                os_version: &agent.os_version,
                screen_width: hit.screen_width.unwrap_or(0).clamp(0, 20_000),
                language: limit(hit.language.as_deref(), 35),
                timezone: limit(hit.timezone.as_deref(), 64),
                country: &geo.country,
                region: &geo.region,
                city: &geo.city,
            })
            .await?;
            (session, profile.sessions_count + 1)
        }
    };

    let pageviews = session.pageviews + 1;
    create!(AnalyticsEvent {
        session_id: &session.id,
        visitor_id: &visitor.id,
        kind: "pageview",
        name: "pageview",
        path: &path,
        title: limit(hit.title.as_deref(), 200),
        pageview_id: hit.pageview_id.clone().unwrap_or_else(|| laravel::str::random(16)),
        occurred_at: clock.now,
        local_date: &clock.local.date,
        local_hour: clock.local.hour,
        local_dow: clock.local.dow,
        sequence: pageviews,
    })
    .await?;

    let mut session = session;
    let duration_ms = elapsed_ms(session.started_at, clock.now);
    let engaged = is_engaged(session.engaged_ms, pageviews, session.conversions);
    let bounce = is_bounce(session.engaged_ms, pageviews, session.conversions, session.interactions);
    update!(session {
        pageviews: pageviews,
        exit_path: &path,
        last_activity_at: clock.now,
        duration_ms: duration_ms,
        is_engaged: engaged,
        is_bounce: bounce,
    })
    .await?;

    let mut profile = profile;
    let pageviews_count = profile.pageviews_count + 1;
    update!(profile {
        last_seen_at: clock.now,
        sessions_count: sessions_count,
        pageviews_count: pageviews_count,
        device: &agent.device,
        browser: &agent.browser,
        os: &agent.os,
        country: &geo.country,
        region: &geo.region,
        city: &geo.city,
    })
    .await?;

    Ok(())
}

async fn engagement(hit: &Hit, visitor: &Visitor, clock: &Clock, config: &Analytics) -> laravel::Result<()> {
    let Some(session) = active_session(&visitor.id, clock.now, config).await? else {
        return Ok(());
    };
    let Some(pageview_id) = hit.pageview_id.as_deref() else {
        return Ok(());
    };
    let Some(mut event) = AnalyticsEvent::query()
        .filter(
            AnalyticsEvent::session_id.eq(session.id.as_str())
                & AnalyticsEvent::pageview_id.eq(pageview_id)
                & AnalyticsEvent::kind.eq("pageview"),
        )
        .first()
        .await?
    else {
        return Ok(());
    };

    let reported_ms = hit.engaged_ms.unwrap_or(0).clamp(0, MAX_ENGAGED_MS);
    let reported_depth = hit.scroll_depth.unwrap_or(0).clamp(0, 100);
    let delta = (reported_ms - event.engaged_ms).max(0);
    let event_ms = event.engaged_ms.max(reported_ms);
    let event_depth = event.scroll_depth.max(reported_depth);
    update!(event {
        engaged_ms: event_ms,
        scroll_depth: event_depth
    })
    .await?;

    let mut session = session;
    let engaged_ms = session.engaged_ms + delta;
    let max_scroll = session.max_scroll.max(reported_depth);
    let duration_ms = elapsed_ms(session.started_at, clock.now);
    let engaged = is_engaged(engaged_ms, session.pageviews, session.conversions);
    let bounce = is_bounce(engaged_ms, session.pageviews, session.conversions, session.interactions);
    update!(session {
        engaged_ms: engaged_ms,
        max_scroll: max_scroll,
        last_activity_at: clock.now,
        duration_ms: duration_ms,
        is_engaged: engaged,
        is_bounce: bounce,
    })
    .await?;

    if delta > 0 {
        db::table("analytics_visitors")
            .filter(col("id").eq(visitor.id.as_str()))
            .update(values! { engaged_ms: col("engaged_ms") + delta, last_seen_at: clock.now, updated_at: clock.now })
            .await?;
    }

    Ok(())
}

async fn interaction(hit: &Hit, visitor: &Visitor, clock: &Clock, config: &Analytics) -> laravel::Result<()> {
    let Some(session) = active_session(&visitor.id, clock.now, config).await? else {
        return Ok(());
    };
    let is_click = hit.kind == "click";
    let section = hit.section.clone().unwrap_or_default();
    let pageview_id = hit.pageview_id.clone().unwrap_or_default();

    if !is_click
        && (section.is_empty()
            || AnalyticsEvent::query()
                .filter(
                    AnalyticsEvent::session_id.eq(session.id.as_str())
                        & AnalyticsEvent::kind.eq("section")
                        & AnalyticsEvent::pageview_id.eq(pageview_id.as_str())
                        & AnalyticsEvent::section.eq(section.as_str()),
                )
                .exists()
                .await?)
    {
        return Ok(());
    }

    let name = if is_click {
        hit.name.clone().unwrap_or_else(|| "click".to_owned())
    } else {
        "section_view".to_owned()
    };
    let goal = if is_click {
        goal_for_event(&name).map_or("", |goal| goal.key)
    } else {
        ""
    };

    create!(AnalyticsEvent {
        session_id: &session.id,
        visitor_id: &visitor.id,
        kind: &hit.kind,
        name: &name,
        path: hit_path(hit),
        title: limit(hit.title.as_deref(), 200),
        label: limit(hit.label.as_deref(), 120),
        target: target(hit.href.as_deref().unwrap_or_default()),
        section: &section,
        pageview_id: &pageview_id,
        goal: goal,
        occurred_at: clock.now,
        local_date: &clock.local.date,
        local_hour: clock.local.hour,
        local_dow: clock.local.dow,
        sequence: 0,
    })
    .await?;

    let converts = i64::from(!goal.is_empty());
    let mut session = session;
    let interactions = session.interactions + i64::from(is_click);
    let conversions = session.conversions + converts;
    let converted = session.converted || converts > 0;
    let duration_ms = elapsed_ms(session.started_at, clock.now);
    let engaged = is_engaged(session.engaged_ms, session.pageviews, conversions);
    let bounce = is_bounce(session.engaged_ms, session.pageviews, conversions, interactions);
    update!(session {
        interactions: interactions,
        conversions: conversions,
        converted: converted,
        last_activity_at: clock.now,
        duration_ms: duration_ms,
        is_engaged: engaged,
        is_bounce: bounce,
    })
    .await?;

    db::table("analytics_visitors")
        .filter(col("id").eq(visitor.id.as_str()))
        .update(values! {
            events_count: col("events_count") + 1,
            conversions_count: col("conversions_count") + converts,
            last_seen_at: clock.now,
            updated_at: clock.now,
        })
        .await?;

    Ok(())
}

async fn active_session(
    visitor_id: &str,
    now: Timestamp,
    config: &Analytics,
) -> laravel::Result<Option<AnalyticsSession>> {
    let cutoff = now.checked_sub(*config.session_timeout)?;

    AnalyticsSession::query()
        .filter(AnalyticsSession::visitor_id.eq(visitor_id) & AnalyticsSession::last_activity_at.ge(cutoff))
        .order_by(AnalyticsSession::last_activity_at.desc())
        .first()
        .await
}

/// A non-direct pageview whose attribution differs from the session's starts a new session (GA-style).
fn starts_new_campaign(session: &AnalyticsSession, acquisition: &Acquisition) -> bool {
    acquisition.channel != "direct"
        && (
            acquisition.channel.as_str(),
            acquisition.source.as_str(),
            acquisition.campaign.as_str(),
        ) != (
            session.channel.as_str(),
            session.source.as_str(),
            session.campaign.as_str(),
        )
}

async fn renumber_sessions(visitor_id: &str) -> laravel::Result<()> {
    db::query!(
        "UPDATE analytics_sessions
         SET session_number = (
             SELECT COUNT(*) FROM analytics_sessions AS earlier
             WHERE earlier.visitor_id = analytics_sessions.visitor_id
               AND (earlier.started_at < analytics_sessions.started_at
                    OR (earlier.started_at = analytics_sessions.started_at AND earlier.id <= analytics_sessions.id))
         )
         WHERE visitor_id = {visitor_id}"
    )
    .update()
    .await?;
    db::query!("UPDATE analytics_sessions SET is_returning = session_number > 1 WHERE visitor_id = {visitor_id}")
        .update()
        .await?;
    db::query!(
        "UPDATE analytics_visitors
         SET sessions_count = (SELECT COUNT(*) FROM analytics_sessions WHERE visitor_id = {visitor_id})
         WHERE id = {visitor_id}"
    )
    .update()
    .await?;

    Ok(())
}

/// `location.pathname` without query or fragment, falling back to the path of `u`.
fn hit_path(hit: &Hit) -> String {
    let raw = hit
        .path
        .clone()
        .filter(|path| !path.trim().is_empty())
        .or_else(|| {
            hit.url
                .as_deref()
                .and_then(|url| url::Url::parse(url).ok())
                .map(|url| url.path().to_owned())
        })
        .unwrap_or_else(|| "/".to_owned());
    let path = raw.trim().split(['?', '#']).next().unwrap_or_default();
    let path = if path.starts_with('/') {
        path.to_owned()
    } else {
        format!("/{path}")
    };

    path.chars().take(512).collect()
}

/// A link target without its query (WhatsApp `text=` messages and tracking params are dropped).
fn target(href: &str) -> String {
    let href = href.trim();
    let target = match url::Url::parse(href) {
        Ok(mut url) if matches!(url.scheme(), "http" | "https") => {
            url.set_query(None);
            url.set_fragment(None);
            url.to_string()
        }
        Ok(url) => format!("{}:{}", url.scheme(), url.path()),
        Err(_) => href.split('?').next().unwrap_or_default().to_owned(),
    };

    target.chars().take(512).collect()
}

fn limit(value: Option<&str>, max: usize) -> String {
    value.unwrap_or_default().trim().chars().take(max).collect()
}

fn elapsed_ms(from: Timestamp, to: Timestamp) -> i64 {
    i64::try_from(to.duration_since(from).as_millis())
        .unwrap_or(i64::MAX)
        .max(0)
}
