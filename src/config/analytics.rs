use laravel::config::Section;
use laravel::time::ExactDuration;

#[derive(Debug, Clone, Section)]
pub struct Analytics {
    /// IANA timezone used for every local reporting column (date, hour, weekday).
    #[env("ANALYTICS_TIMEZONE", default = "Asia/Jakarta")]
    pub timezone: String,
    /// Inactivity gap that ends a session.
    #[env("ANALYTICS_SESSION_TIMEOUT", minutes, default = 30)]
    pub session_timeout: ExactDuration,
    /// Raw events, sessions and visitors older than this are pruned; rollups are kept forever.
    #[env("ANALYTICS_RETENTION_DAYS", default = 395)]
    pub retention_days: u32,
    /// Track visitors without consent using a daily-salted, non-reversible hash and no cookie.
    #[env("ANALYTICS_COOKIELESS", default = true)]
    pub cookieless: bool,
    /// Optional MaxMind GeoLite2-City database path, relative to the app root or absolute.
    #[env("ANALYTICS_GEOIP_DATABASE")]
    pub geoip_database: Option<String>,
    /// Extra hosts (besides the APP_URL host) whose pages may send hits and count as internal referrers.
    #[env("ANALYTICS_ALLOWED_HOSTS", separator = ",")]
    pub allowed_hosts: Vec<String>,
    /// Reverse proxy IPs/CIDRs whose forwarded client IP and geo headers are trusted.
    #[env("TRUSTED_PROXIES", separator = ",")]
    pub trusted_proxies: Vec<String>,
}

impl Analytics {
    pub fn current() -> Self {
        laravel::config().section::<Self>().clone()
    }

    /// The APP_URL host plus ANALYTICS_ALLOWED_HOSTS, lowercased and without `www.`.
    pub fn own_hosts(&self) -> Vec<String> {
        let config = laravel::config();
        let app_host = url::Url::parse(&config.app.url)
            .ok()
            .and_then(|url| url.host_str().map(str::to_owned));

        app_host
            .into_iter()
            .chain(self.allowed_hosts.iter().cloned())
            .map(|host| normalize_host(&host))
            .filter(|host| !host.is_empty())
            .collect()
    }
}

pub fn normalize_host(host: &str) -> String {
    let host = host.trim().to_lowercase();

    host.strip_prefix("www.").map(str::to_owned).unwrap_or(host)
}

pub struct Goal {
    pub key: &'static str,
    pub event: &'static str,
    pub label: &'static str,
    pub primary: bool,
}

pub const GOALS: &[Goal] = &[
    Goal {
        key: "whatsapp",
        event: "whatsapp_click",
        label: "Chat WhatsApp",
        primary: true,
    },
    Goal {
        key: "directions",
        event: "map_click",
        label: "Petunjuk arah showroom",
        primary: false,
    },
    Goal {
        key: "phone",
        event: "phone_click",
        label: "Telepon showroom",
        primary: false,
    },
    Goal {
        key: "instagram",
        event: "instagram_click",
        label: "Kunjungi Instagram",
        primary: false,
    },
];

pub fn goal_for_event(event: &str) -> Option<&'static Goal> {
    GOALS.iter().find(|goal| goal.event == event)
}

pub fn goal(key: &str) -> Option<&'static Goal> {
    GOALS.iter().find(|goal| goal.key == key)
}

/// A session reaches a step only after reaching every earlier step at or before that step's first timestamp.
pub struct FunnelStep {
    pub key: &'static str,
    pub label: &'static str,
    pub rule: FunnelRule,
}

pub enum FunnelRule {
    SessionStarted,
    /// A `section_view` in, or a click inside, one of these sections.
    SectionReached(&'static [&'static str]),
    /// A click event with one of these names.
    Clicked(&'static [&'static str]),
    /// An event that converted the given goal.
    Goal(&'static str),
}

pub const FUNNEL: &[FunnelStep] = &[
    FunnelStep {
        key: "visit",
        label: "Kunjungan",
        rule: FunnelRule::SessionStarted,
    },
    FunnelStep {
        key: "collection",
        label: "Lihat koleksi",
        rule: FunnelRule::SectionReached(&["koleksi", "cincin-nikah", "ens-gold"]),
    },
    FunnelStep {
        key: "cta",
        label: "Klik CTA",
        rule: FunnelRule::Clicked(&["cta_click", "whatsapp_click"]),
    },
    FunnelStep {
        key: "whatsapp",
        label: "Chat WhatsApp",
        rule: FunnelRule::Goal("whatsapp"),
    },
];
