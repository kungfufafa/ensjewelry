use std::net::SocketAddr;

use laravel::axum::extract::ConnectInfo;
use laravel::cookie::{Cookie, SameSite};
use laravel::http::NoContent;
use laravel::prelude::*;
use laravel::validation::Validate;

use crate::analytics::geo::{self, GeoQuery};
use crate::analytics::ingest::{self, CookieAction, Hit, HitContext};
use crate::analytics::user_agent;
use crate::config::analytics::{Analytics, normalize_host};

pub const VISITOR_COOKIE: &str = "ens_vid";

/// Receives tracker beacons (`text/plain` from `sendBeacon` or JSON). Always answers 204 unless the payload is malformed.
pub async fn store(request: Request) -> laravel::Result<Response> {
    let config = Analytics::current();
    let user_agent = request.header("user-agent").unwrap_or_default().to_owned();

    if request.prefetch() || user_agent::is_bot(&user_agent) || !is_allowed_origin(&request, &config) {
        return Ok(accepted());
    }

    let hit: Hit = request
        .json()
        .map_err(|_| laravel::abort_with(422, "Payload tidak valid."))?;
    hit.validate().await?;

    let peer = request.extension::<ConnectInfo<SocketAddr>>().map(|info| info.0.ip());
    let from_trusted_proxy = peer.is_some_and(|peer| geo::is_trusted_peer(peer, &config.trusted_proxies));
    let ip = request.ip();
    let geo = geo::locate(&GeoQuery {
        headers: request.headers(),
        from_trusted_proxy,
        ip,
        timezone: hit.timezone.as_deref().unwrap_or_default(),
        database: config.geoip_database.as_deref(),
    });
    let context = HitContext {
        ip: ip.to_string(),
        user_agent,
        host: request.host(),
        visitor_cookie: request.cookie(VISITOR_COOKIE),
        geo,
    };

    Ok(match ingest::ingest(&hit, &context).await? {
        CookieAction::Keep => accepted(),
        CookieAction::Set(id) => accepted().with_cookie(visitor_cookie(id)),
        CookieAction::Expire => accepted().without_cookie(VISITOR_COOKIE),
    })
}

fn accepted() -> Response {
    NoContent.with_header("cache-control", "no-store")
}

fn visitor_cookie(id: String) -> Cookie {
    Cookie::new(VISITOR_COOKIE, id)
        .max_age(400.days())
        .path("/")
        .http_only(true)
        .same_site(SameSite::Lax)
        .secure(laravel::config().app.url.starts_with("https://"))
}

/// Hits must come from the site itself (APP_URL host or ANALYTICS_ALLOWED_HOSTS). Browsers always send
/// `Origin` on `fetch` and `sendBeacon` POSTs, so a hit without one is a script, not a visitor.
fn is_allowed_origin(request: &Request, config: &Analytics) -> bool {
    let host = request
        .header("origin")
        .and_then(|origin| url::Url::parse(origin).ok())
        .and_then(|url| url.host_str().map(normalize_host));

    host.is_some_and(|host| config.own_hosts().contains(&host))
}
