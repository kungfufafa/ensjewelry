use url::Url;

use crate::config::analytics::normalize_host;

/// Stored channel keys with their Indonesian UI labels, in display order.
pub const CHANNELS: &[(&str, &str)] = &[
    ("paid", "Iklan berbayar"),
    ("organic_search", "Pencarian organik"),
    ("social", "Media sosial"),
    ("referral", "Referral"),
    ("email", "Email"),
    ("campaign", "Kampanye lain"),
    ("direct", "Langsung"),
];

const CLICK_IDS: &[(&str, &str)] = &[
    ("gclid", "google"),
    ("fbclid", "facebook"),
    ("msclkid", "bing"),
    ("ttclid", "tiktok"),
];

const PAID_MEDIUMS: &[&str] = &[
    "cpc",
    "ppc",
    "paid",
    "paidsearch",
    "paid_search",
    "paid_social",
    "paidsocial",
    "cpm",
    "cpv",
    "display",
    "banner",
    "ads",
    "ad",
];
const EMAIL_MEDIUMS: &[&str] = &["email", "e-mail", "newsletter"];
const SOCIAL_MEDIUMS: &[&str] = &["social", "social-media", "sm", "organic_social"];

const SOCIAL_SOURCES: &[&str] = &[
    "facebook",
    "fb",
    "instagram",
    "ig",
    "twitter",
    "x",
    "tiktok",
    "youtube",
    "linkedin",
    "pinterest",
    "threads",
    "whatsapp",
    "wa",
    "telegram",
    "line",
];

const SOCIAL_HOSTS: &[&str] = &[
    "facebook.com",
    "m.facebook.com",
    "l.facebook.com",
    "lm.facebook.com",
    "instagram.com",
    "l.instagram.com",
    "t.co",
    "twitter.com",
    "x.com",
    "tiktok.com",
    "youtube.com",
    "youtu.be",
    "linkedin.com",
    "lnkd.in",
    "threads.net",
    "wa.me",
    "whatsapp.com",
    "telegram.org",
    "t.me",
    "line.me",
];

const SEARCH_HOSTS: &[&str] = &[
    "bing.com",
    "duckduckgo.com",
    "baidu.com",
    "ecosia.org",
    "search.brave.com",
    "startpage.com",
];
const SEARCH_BRANDS: &[&str] = &["google", "yahoo", "yandex"];

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Utm {
    pub source: String,
    pub medium: String,
    pub campaign: String,
    pub term: String,
    pub content: String,
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Acquisition {
    pub channel: String,
    pub source: String,
    pub medium: String,
    pub campaign: String,
    pub term: String,
    pub content: String,
}

/// Attribution parameters extracted from a landing URL; the rest of the query is discarded.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Landing {
    pub utm: Utm,
    /// `gclid`, `fbclid`, `msclkid`, `ttclid` or ''.
    pub click_id: String,
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Referrer {
    /// Lowercased, without `www.`; '' for none or internal.
    pub host: String,
    pub path: String,
}

pub fn label(channel: &str) -> &'static str {
    CHANNELS
        .iter()
        .find(|(key, _)| *key == channel)
        .map_or("", |(_, label)| label)
}

/// What puts a visit in each channel, for the settings page. Each reads on its own, since `classify` checks them
/// in a different order from the one channels are listed in.
pub fn rule(channel: &str) -> &'static str {
    match channel {
        "paid" => "ID klik iklan (gclid, fbclid, msclkid, ttclid) atau utm_medium berbayar seperti cpc dan display",
        "organic_search" => "Datang dari mesin pencari, tanpa tag UTM",
        "social" => "utm_medium social, utm_source media sosial seperti instagram, atau datang dari situs media sosial",
        "referral" => "Datang dari situs lain, tanpa tag UTM",
        "email" => "utm_medium email atau newsletter",
        "campaign" => "Ada utm_source, tetapi bukan iklan, email, atau media sosial",
        "direct" => "Tanpa tag UTM dan tanpa situs perujuk, misalnya diketik langsung atau dari bookmark",
        _ => "",
    }
}

pub fn parse_landing(url: &str) -> Landing {
    let Ok(url) = Url::parse(url) else {
        return Landing::default();
    };
    let mut landing = Landing::default();

    for (key, value) in url.query_pairs() {
        let value = value.trim().chars().take(100).collect::<String>();
        match key.as_ref() {
            "utm_source" => landing.utm.source = value,
            "utm_medium" => landing.utm.medium = value,
            "utm_campaign" => landing.utm.campaign = value,
            "utm_term" => landing.utm.term = value,
            "utm_content" => landing.utm.content = value,
            key if landing.click_id.is_empty() && !value.is_empty() => {
                if let Some((id, _)) = CLICK_IDS.iter().find(|(id, _)| *id == key) {
                    landing.click_id = (*id).to_owned();
                }
            }
            _ => {}
        }
    }

    landing
}

/// Parses `document.referrer`; hosts in `own_hosts` count as internal navigation (no referrer).
pub fn parse_referrer(referrer: &str, own_hosts: &[String]) -> Referrer {
    let Ok(url) = Url::parse(referrer.trim()) else {
        return Referrer::default();
    };
    if !matches!(url.scheme(), "http" | "https") {
        return Referrer::default();
    }
    let host = normalize_host(url.host_str().unwrap_or_default());

    if host.is_empty() || own_hosts.contains(&host) {
        return Referrer::default();
    }

    Referrer {
        host,
        path: url.path().chars().take(512).collect(),
    }
}

pub fn classify(utm: &Utm, click_id: &str, referrer_host: &str, own_hosts: &[String]) -> Acquisition {
    let referrer_host = normalize_host(referrer_host);
    let referrer_host = if own_hosts.contains(&referrer_host) {
        String::new()
    } else {
        referrer_host
    };
    let source = clean(&utm.source).to_lowercase();
    let medium = clean(&utm.medium).to_lowercase();

    let channel = if !click_id.is_empty() || PAID_MEDIUMS.contains(&medium.as_str()) {
        "paid"
    } else if EMAIL_MEDIUMS.contains(&medium.as_str()) {
        "email"
    } else if SOCIAL_MEDIUMS.contains(&medium.as_str()) || is_social_source(&source) {
        "social"
    } else if !source.is_empty() {
        "campaign"
    } else if is_search_engine(&referrer_host) {
        "organic_search"
    } else if is_social_host(&referrer_host) {
        "social"
    } else if !referrer_host.is_empty() {
        "referral"
    } else {
        "direct"
    };

    let source = if !source.is_empty() {
        source
    } else if !referrer_host.is_empty() {
        referrer_host.clone()
    } else if let Some((_, network)) = CLICK_IDS.iter().find(|(id, _)| *id == click_id) {
        (*network).to_owned()
    } else {
        "(direct)".to_owned()
    };

    let medium = if !medium.is_empty() {
        medium
    } else {
        match channel {
            "paid" => "cpc",
            "organic_search" => "organic",
            "social" => "social",
            "referral" => "referral",
            _ => "(none)",
        }
        .to_owned()
    };

    Acquisition {
        channel: channel.to_owned(),
        source: truncate(&source),
        medium: truncate(&medium),
        campaign: clean(&utm.campaign).to_lowercase(),
        term: clean(&utm.term).to_lowercase(),
        content: clean(&utm.content).to_lowercase(),
    }
}

fn is_social_source(source: &str) -> bool {
    !source.is_empty() && (SOCIAL_SOURCES.contains(&source) || is_social_host(&normalize_host(source)))
}

fn is_social_host(host: &str) -> bool {
    !host.is_empty()
        && (SOCIAL_HOSTS.iter().any(|social| matches_domain(host, social))
            || host.split('.').next() == Some("pinterest")
            || host.contains(".pinterest."))
}

fn is_search_engine(host: &str) -> bool {
    if host.is_empty() {
        return false;
    }

    SEARCH_HOSTS.iter().any(|search| matches_domain(host, search))
        || host
            .split('.')
            .enumerate()
            .any(|(index, label)| SEARCH_BRANDS.contains(&label) && index + 1 < host.split('.').count())
}

fn matches_domain(host: &str, domain: &str) -> bool {
    host == domain || host.ends_with(&format!(".{domain}"))
}

fn clean(value: &str) -> String {
    truncate(value.trim())
}

fn truncate(value: &str) -> String {
    value.chars().take(100).collect()
}
