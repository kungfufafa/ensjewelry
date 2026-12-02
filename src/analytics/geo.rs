use std::net::IpAddr;
use std::path::PathBuf;
use std::sync::OnceLock;

use ipnet::IpNet;
use laravel::http::HeaderMap;
use maxminddb::{Reader, geoip2};
use percent_encoding::percent_decode_str;

static READER: OnceLock<Option<Reader<Vec<u8>>>> = OnceLock::new();

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Geo {
    /// ISO-3166 alpha-2, '' when unknown.
    pub country: String,
    pub region: String,
    pub city: String,
}

impl Geo {
    fn is_known(&self) -> bool {
        !self.country.is_empty()
    }
}

/// Inputs for one lookup. The raw IP is used in memory only and never persisted.
pub struct GeoQuery<'a> {
    pub headers: &'a HeaderMap,
    /// Whether the TCP peer is one of `TRUSTED_PROXIES`; proxy geo headers are ignored otherwise.
    pub from_trusted_proxy: bool,
    pub ip: IpAddr,
    /// Browser `Intl` timezone, used as the last fallback.
    pub timezone: &'a str,
    pub database: Option<&'a str>,
}

pub fn locate(query: &GeoQuery<'_>) -> Geo {
    if query.from_trusted_proxy
        && let Some(geo) = from_proxy_headers(query.headers)
    {
        return geo;
    }

    if let Some(geo) = query.database.and_then(|path| from_database(path, query.ip)) {
        return geo;
    }

    from_timezone(query.timezone)
}

/// Which source would currently resolve locations, for the settings page.
pub fn source(database: Option<&str>, trusts_proxies: bool) -> &'static str {
    if database.is_some_and(|path| reader(path).is_some()) {
        "maxmind"
    } else if trusts_proxies {
        "proxy"
    } else {
        "timezone"
    }
}

pub fn is_trusted_peer(peer: IpAddr, proxies: &[String]) -> bool {
    let peer = match peer {
        IpAddr::V6(v6) => v6.to_ipv4_mapped().map_or(peer, IpAddr::V4),
        IpAddr::V4(_) => peer,
    };

    proxies.iter().map(|proxy| proxy.trim()).any(|proxy| {
        proxy == "*"
            || proxy.parse::<IpAddr>().is_ok_and(|ip| ip == peer)
            || proxy.parse::<IpNet>().is_ok_and(|net| net.contains(&peer))
    })
}

fn from_proxy_headers(headers: &HeaderMap) -> Option<Geo> {
    let header = |name: &str| {
        headers
            .get(name)
            .and_then(|value| value.to_str().ok())
            .map(|value| percent_decode_str(value.trim()).decode_utf8_lossy().into_owned())
            .unwrap_or_default()
    };

    let candidates = [
        ("cf-ipcountry", "cf-region", "cf-ipcity"),
        ("x-vercel-ip-country", "x-vercel-ip-country-region", "x-vercel-ip-city"),
        (
            "cloudfront-viewer-country",
            "cloudfront-viewer-country-region-name",
            "cloudfront-viewer-city",
        ),
    ];

    candidates
        .iter()
        .map(|(country, region, city)| Geo {
            country: country_code(&header(country)),
            region: limit(&header(region), 100),
            city: limit(&header(city), 100),
        })
        .find(Geo::is_known)
}

fn from_database(path: &str, ip: IpAddr) -> Option<Geo> {
    let reader = reader(path)?;
    let city = reader.lookup(ip).ok()?.decode::<geoip2::City<'_>>().ok()??;

    let geo = Geo {
        country: country_code(city.country.iso_code.unwrap_or_default()),
        region: city
            .subdivisions
            .first()
            .and_then(|subdivision| subdivision.names.english)
            .map(|name| limit(name, 100))
            .unwrap_or_default(),
        city: city.city.names.english.map(|name| limit(name, 100)).unwrap_or_default(),
    };

    geo.is_known().then_some(geo)
}

fn reader(path: &str) -> Option<&'static Reader<Vec<u8>>> {
    READER
        .get_or_init(|| {
            let path = PathBuf::from(path);
            let path = if path.is_absolute() {
                path
            } else {
                laravel::config().app.base_path.join(path)
            };

            Reader::open_readfile(&path)
                .inspect_err(|error| tracing::warn!(%error, "GeoIP database unavailable"))
                .ok()
        })
        .as_ref()
}

/// The browser timezone only says which country a visitor is probably in. A timezone such as
/// `Asia/Jakarta` covers half of Indonesia, so it never fills `region` or `city`: those stay
/// empty (shown as unknown) rather than passing a time zone off as a geographic region.
fn from_timezone(timezone: &str) -> Geo {
    let country = match timezone {
        "Asia/Jakarta" | "Asia/Pontianak" | "Asia/Makassar" | "Asia/Jayapura" => "ID",
        _ => timezone_country(timezone),
    };

    Geo {
        country: country.to_owned(),
        ..Geo::default()
    }
}

fn timezone_country(timezone: &str) -> &'static str {
    match timezone {
        "Asia/Singapore" => "SG",
        "Asia/Kuala_Lumpur" | "Asia/Kuching" => "MY",
        tz if tz.starts_with("Australia/") => "AU",
        tz if tz.starts_with("America/")
            && matches!(
                tz,
                "America/New_York"
                    | "America/Chicago"
                    | "America/Denver"
                    | "America/Los_Angeles"
                    | "America/Phoenix"
                    | "America/Anchorage"
                    | "America/Detroit"
            ) =>
        {
            "US"
        }
        "Pacific/Honolulu" => "US",
        "Europe/London" => "GB",
        "Asia/Tokyo" => "JP",
        "Asia/Riyadh" => "SA",
        "Asia/Dubai" => "AE",
        "Europe/Amsterdam" => "NL",
        "Europe/Berlin" => "DE",
        "Asia/Hong_Kong" => "HK",
        "Asia/Taipei" => "TW",
        "Asia/Shanghai" | "Asia/Urumqi" => "CN",
        "Asia/Seoul" => "KR",
        "Asia/Bangkok" => "TH",
        "Asia/Manila" => "PH",
        "Asia/Ho_Chi_Minh" | "Asia/Saigon" => "VN",
        "Asia/Kolkata" | "Asia/Calcutta" => "IN",
        _ => "",
    }
}

fn country_code(value: &str) -> String {
    let value = value.trim();

    if value.len() == 2 && value.chars().all(|c| c.is_ascii_alphabetic()) && !value.eq_ignore_ascii_case("xx") {
        value.to_ascii_uppercase()
    } else {
        String::new()
    }
}

fn limit(value: &str, max: usize) -> String {
    value.trim().chars().take(max).collect()
}
