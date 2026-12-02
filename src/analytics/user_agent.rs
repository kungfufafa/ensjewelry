use std::sync::LazyLock;

use woothee::parser::{Parser, WootheeResult};

static PARSER: LazyLock<Parser> = LazyLock::new(Parser::new);

const BOT_MARKERS: &[&str] = &[
    "bot",
    "crawl",
    "spider",
    "slurp",
    "headless",
    "lighthouse",
    "pagespeed",
    "preview",
    "facebookexternalhit",
    "whatsapp",
    "telegrambot",
    "discordbot",
    "curl",
    "wget",
    "python-requests",
    "httpclient",
    "monitor",
    "uptime",
];

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct UserAgent {
    pub browser: String,
    /// Major version only.
    pub browser_version: String,
    pub os: String,
    pub os_version: String,
    /// `desktop`, `mobile` or `tablet`.
    pub device: String,
}

pub fn is_bot(user_agent: &str) -> bool {
    let user_agent = user_agent.trim();

    if user_agent.is_empty() {
        return true;
    }

    let lowered = user_agent.to_lowercase();

    BOT_MARKERS.iter().any(|marker| lowered.contains(marker))
        || PARSER
            .parse(user_agent)
            .is_some_and(|result| result.category == "crawler")
}

pub fn parse(user_agent: &str, screen_width: Option<i64>) -> UserAgent {
    let result = PARSER.parse(user_agent).unwrap_or_default();
    let (os, os_version) = operating_system(&result);

    UserAgent {
        browser: known(result.name).to_owned(),
        browser_version: known(result.version).split('.').next().unwrap_or_default().to_owned(),
        os,
        os_version,
        device: device(user_agent, result.category, screen_width).to_owned(),
    }
}

fn device(user_agent: &str, category: &str, screen_width: Option<i64>) -> &'static str {
    let android_tablet = user_agent.contains("Android") && !user_agent.contains("Mobile");

    if user_agent.contains("iPad") || user_agent.contains("Tablet") || android_tablet {
        return "tablet";
    }

    match category {
        "smartphone" | "mobilephone" => "mobile",
        "pc" => "desktop",
        _ => match screen_width {
            Some(width) if width > 0 && width < 768 => "mobile",
            Some(width) if width > 0 && width < 1024 => "tablet",
            _ => "desktop",
        },
    }
}

fn operating_system(result: &WootheeResult<'_>) -> (String, String) {
    let version = known(&result.os_version).replace('_', ".");

    match known(result.os) {
        "" => (String::new(), String::new()),
        "iPhone" | "iPad" | "iPod" | "iOS" => ("iOS".to_owned(), version),
        "Mac OSX" | "Mac OS X" => ("macOS".to_owned(), version),
        os if os.starts_with("Windows") => {
            let edition = os.trim_start_matches("Windows").trim();
            let edition = if edition.is_empty() {
                version
            } else {
                edition.to_owned()
            };
            ("Windows".to_owned(), edition)
        }
        os => (os.to_owned(), version),
    }
}

fn known(value: &str) -> &str {
    if value == "UNKNOWN" { "" } else { value }
}
