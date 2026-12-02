mod handle_inertia_requests;

use laravel::auth::Auth;
use laravel::http::{Method, Next, middleware};
use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::models::{Permission, User};

pub use handle_inertia_requests::HandleInertiaRequests;

#[middleware]
pub async fn example_middleware(request: Request, next: Next) -> Response {
    next.run(request).await
}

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
