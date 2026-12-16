use laravel::inertia::{self, Page, props};
use serde::Serialize;

use crate::analytics::channel::{self, CHANNELS};
use crate::analytics::geo;
use crate::config::analytics::{Analytics, FUNNEL, FunnelRule, GOALS};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Tracking {
    timezone: String,
    session_timeout_minutes: u64,
    retention_days: u32,
    cookieless: bool,
    /// `maxmind`, `proxy` or `timezone`.
    geo_source: &'static str,
    own_hosts: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GoalSetting {
    key: &'static str,
    event: &'static str,
    label: &'static str,
    primary: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FunnelSetting {
    key: &'static str,
    label: &'static str,
    /// Indonesian description of what reaches the step.
    rule: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChannelSetting {
    key: &'static str,
    label: &'static str,
    /// Indonesian description of what puts a visit in the channel.
    rule: &'static str,
}

fn describe(rule: &FunnelRule) -> String {
    match rule {
        FunnelRule::SessionStarted => "Sesi dimulai".to_owned(),
        FunnelRule::SectionReached(sections) => format!("Melihat bagian {}", sections.join(", ")),
        FunnelRule::Clicked(names) => format!("Klik {}", names.join(", ")),
        FunnelRule::Goal(goal) => format!("Konversi goal {goal}"),
    }
}

pub async fn index() -> Page {
    let config = Analytics::current();
    let tracking = Tracking {
        session_timeout_minutes: config.session_timeout.as_secs() / 60,
        retention_days: config.retention_days,
        cookieless: config.cookieless,
        geo_source: geo::source(config.geoip_database.as_deref(), !config.trusted_proxies.is_empty()),
        own_hosts: config.own_hosts(),
        timezone: config.timezone,
    };
    let goals: Vec<GoalSetting> = GOALS
        .iter()
        .map(|goal| GoalSetting {
            key: goal.key,
            event: goal.event,
            label: goal.label,
            primary: goal.primary,
        })
        .collect();
    let funnel: Vec<FunnelSetting> = FUNNEL
        .iter()
        .map(|step| FunnelSetting {
            key: step.key,
            label: step.label,
            rule: describe(&step.rule),
        })
        .collect();
    let channels: Vec<ChannelSetting> = CHANNELS
        .iter()
        .map(|(key, label)| ChannelSetting {
            key,
            label,
            rule: channel::rule(key),
        })
        .collect();

    inertia::render("analytics/Settings", props! { tracking, goals, funnel, channels })
}
