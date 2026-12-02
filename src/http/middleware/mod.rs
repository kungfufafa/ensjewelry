mod handle_inertia_requests;

use laravel::auth::Auth;
use laravel::http::{Next, middleware};
use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::models::{Permission, User};

pub use handle_inertia_requests::HandleInertiaRequests;

#[middleware]
pub async fn example_middleware(request: Request, next: Next) -> Response {
    next.run(request).await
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
