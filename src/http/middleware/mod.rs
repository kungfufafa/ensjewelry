mod handle_inertia_requests;
mod security;

use laravel::auth::Auth;
use laravel::http::{Method, Next, middleware};
use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::models::{Permission, User};

pub use handle_inertia_requests::HandleInertiaRequests;
pub use security::security_headers;

/// Gives every page one URL: `/privasi/` answers with a 301 to `/privasi`, so search engines don't
/// index both. Paths such as `//example.com/` or `/\\example.com/` are left alone, because trimming
/// them would give a redirect that browsers read as a link to another site.
#[middleware]
pub async fn redirect_trailing_slash(request: Request, next: Next) -> Response {
    let path = request.path();
    let trimmed = path.trim_end_matches('/');
    let redirectable = matches!(request.method(), &Method::GET | &Method::HEAD)
        && trimmed.len() < path.len()
        && trimmed.starts_with('/')
        && !trimmed.starts_with("//")
        && !trimmed.contains('\\');
    if !redirectable {
        return next.run(request).await;
    }

    let target = match request.uri().query() {
        Some(query) => format!("{trimmed}?{query}"),
        None => trimmed.to_owned(),
    };

    Redirect::to(target).permanent().into_response()
}

/// In production every page lives on the host in `APP_URL`: `TrustHosts` still lets its subdomains through,
/// so a visit to `www.` or another subdomain gets a 301 to the same path there, and search engines see one
/// site. Only the host is compared, never the scheme, so a proxy that hides https can't cause a loop.
#[middleware]
pub async fn redirect_to_canonical_host(request: Request, next: Next) -> Response {
    let config = laravel::config();
    let target = (config.app.env.is_production() && matches!(request.method(), &Method::GET | &Method::HEAD))
        .then(|| {
            let path = request.uri().path_and_query().map_or("/", |path| path.as_str());
            canonical_host_redirect(&config.app.url, &request.host(), path)
        })
        .flatten();

    match target {
        Some(target) => Redirect::to(target).permanent().into_response(),
        None => next.run(request).await,
    }
}

/// The URL on `APP_URL`'s host for a request that arrived on `host`, or `None` when it is already there.
pub fn canonical_host_redirect(app_url: &str, host: &str, path_and_query: &str) -> Option<String> {
    let app = url::Url::parse(app_url).ok()?;
    let canonical = app.host_str()?;
    let host = host.split(':').next().unwrap_or(host);
    if host.eq_ignore_ascii_case(canonical) {
        return None;
    }

    // Drop a trailing slash here too, so www.example.com/privasi/ reaches /privasi in one hop.
    let (path, query) = path_and_query
        .split_once('?')
        .map_or((path_and_query, None), |(path, query)| (path, Some(query)));
    let path = match path.trim_end_matches('/') {
        "" => "/",
        trimmed => trimmed,
    };
    let query = query.map(|query| format!("?{query}")).unwrap_or_default();

    Some(format!("{}{path}{query}", app_url.trim_end_matches('/')))
}

/// Lets the request through only when the signed-in user's role grants the permission. Otherwise
/// it answers 403 with a page that explains it and offers logout: `/login` sends signed-in users
/// back to the dashboard, so a bare error page would trap them.
/// Place it after `Authenticate` so guests are redirected to the login page instead.
#[middleware]
pub async fn ensure_permission(
    auth: Auth<User>,
    request: Request,
    next: Next,
    permission: Permission,
) -> laravel::Result<Response> {
    let Some(user) = auth.user().await? else {
        return Err(laravel::abort(403));
    };
    if !user.can_access(permission) {
        return Ok(inertia::render(
            "auth/NoAccess",
            props! {
                email => user.email.clone(),
                canViewAnalytics => user.can_access(Permission::AnalyticsView),
                canManageNews => user.can_access(Permission::NewsManage),
            },
        )
        .with_status(403)
        .into_response());
    }

    Ok(next.run(request).await)
}

/// Dashboard and sign-in responses must never be cached or indexed, and their props are encrypted
/// in the browser history so the `clear_history` on logout makes them unrecoverable via Back.
#[middleware]
pub async fn private_pages(request: Request, next: Next) -> laravel::Result<Response> {
    inertia::encrypt_history(true)?;

    Ok(next
        .run(request)
        .await
        .with_header("cache-control", "no-store")
        .with_header("x-robots-tag", "noindex, nofollow"))
}
