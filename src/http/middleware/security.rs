use laravel::http::{Next, middleware};
use laravel::prelude::*;
use laravel::view;

const PRIVATE_PREFIXES: [&str; 6] = ["/login", "/analytics", "/users", "/account", "/articles", "/seasons"];

const PERMISSIONS_POLICY: &str = "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), \
                                  microphone=(), payment=(), usb=()";

/// Hardens every response, including error pages and files from `public/`. Laravel's own
/// `SecurityHeaders` keeps any value set here, so `DENY` wins over its `SAMEORIGIN`.
///
/// Only the sign-in page, dashboard and article previews get a Content-Security-Policy. The public
/// site still uses photos and design-system files that a strict policy would have to list one by one.
#[middleware]
pub async fn security_headers(request: Request, next: Next) -> Response {
    let config = laravel::config();
    let https = request.is_secure() || config.app.url.starts_with("https://");
    let policy = if is_private(request.path()) {
        Some(content_security_policy().await)
    } else {
        None
    };

    let mut response = next.run(request).await.with_headers([
        ("referrer-policy", "strict-origin-when-cross-origin"),
        ("x-content-type-options", "nosniff"),
        ("x-frame-options", "DENY"),
        ("permissions-policy", PERMISSIONS_POLICY),
    ]);
    if https {
        response = response.with_header("strict-transport-security", "max-age=31536000");
    }
    if let Some(policy) = policy {
        response = response.with_header("content-security-policy", policy);
    }

    response
}

fn is_private(path: &str) -> bool {
    path.starts_with("/berita/pratinjau/")
        || PRIVATE_PREFIXES.iter().any(|prefix| {
            path.strip_prefix(prefix)
                .is_some_and(|rest| rest.is_empty() || rest.starts_with('/'))
        })
}

/// Scripts run only with this request's nonce, which `vite(...)`, `vite_react_refresh()` and the
/// dev reload script all carry; `'strict-dynamic'` then trusts the modules they import. Styles stay
/// `'unsafe-inline'` because React and Recharts write `style` attributes, and a nonce there would
/// switch that off.
async fn content_security_policy() -> String {
    let nonce = laravel::str::random(32);
    view::use_csp_nonce(&nonce);

    let (dev, dev_socket) = match vite_dev_server().await {
        Some(origin) => {
            let socket = origin.replacen("http", "ws", 1);
            (format!(" {origin}"), format!(" {origin} {socket}"))
        }
        None => (String::new(), String::new()),
    };

    [
        "default-src 'self'".to_owned(),
        format!("script-src 'nonce-{nonce}' 'strict-dynamic' 'self'{dev}"),
        format!("style-src 'self' 'unsafe-inline'{dev}"),
        format!("img-src 'self' data: blob:{dev}"),
        format!("font-src 'self' data:{dev}"),
        format!("connect-src 'self'{dev_socket}"),
        "object-src 'none'".to_owned(),
        "base-uri 'self'".to_owned(),
        "form-action 'self'".to_owned(),
        "frame-ancestors 'none'".to_owned(),
    ]
    .join("; ")
}

/// The Vite dev server's origin while `npm run dev` runs, read the same way Laravel's `vite(...)`
/// decides to point at it: debug mode on and `public/hot` present.
async fn vite_dev_server() -> Option<String> {
    let config = laravel::config();
    if !config.app.debug {
        return None;
    }

    let url = tokio::fs::read_to_string(config.app.public_path("hot")).await.ok()?;
    let origin = url.trim().trim_end_matches('/');

    (origin.starts_with("http://") || origin.starts_with("https://")).then(|| origin.to_owned())
}
