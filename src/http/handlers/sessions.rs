use laravel::auth::Auth;
use laravel::cookie::Cookie;
use laravel::hash::Password;
use laravel::inertia::{self, Inertia, Page, props};
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::{ValidRequest, invalid};

use crate::http::handlers::analytics::overview;
use crate::http::handlers::articles;
use crate::models::{Permission, User};

const LOGIN_LIMIT: Limit = Limit::per_minute(5);

// Caps guesses at one account however many addresses they come from.
fn account_limit() -> Limit {
    Limit::per(20, 15.minutes())
}

// Encrypted by the `web` group, so only a browser that has signed in to this account can hold it.
const KNOWN_DEVICE_COOKIE: &str = "ens_login_device";

#[laravel::input]
#[validate(anyone)]
pub struct Credentials {
    #[transform(lowercase)]
    #[validate(required.message("Masukkan email."), email.message("Masukkan alamat email yang benar, misalnya nama@enscollections.com."), label = "email")]
    email: String,
    #[validate(required.message("Masukkan kata sandi."), label = "kata sandi")]
    password: Password,
    #[serde(default)]
    remember: bool,
}

#[laravel::auth::page(login)]
pub async fn create() -> Page {
    inertia::render("auth/Login", props! {})
}

pub async fn store(auth: Auth<User>, credentials: ValidRequest<Credentials>) -> laravel::Result<Redirect> {
    let mut limits = vec![(
        format!("login:{}|{}", credentials.email, credentials.request().ip()),
        LOGIN_LIMIT,
    )];
    // Guesses from elsewhere must not lock the owner out of a browser they already signed in from.
    let known_device = credentials.request().cookie(KNOWN_DEVICE_COOKIE).as_deref() == Some(credentials.email.as_str());
    if !known_device {
        limits.push((format!("login-account:{}", credentials.email), account_limit()));
    }

    // Taking the attempt up front, rather than only on failure, stops parallel guesses from all
    // passing the check before any of them is counted.
    for (key, limit) in &limits {
        if let Err(throttled) = rate_limit::attempt(key, *limit).await? {
            let seconds = throttled.retry_after().as_secs().max(1);
            invalid!(email => format!("Terlalu banyak percobaan masuk. Coba lagi dalam {seconds} detik."));
        }
    }

    let Some(user) = auth.validate(&credentials.email, &credentials.password).await? else {
        invalid!(email => "Email atau kata sandi tidak cocok.");
    };

    for (key, _) in &limits {
        rate_limit::clear(key).await?;
    }
    auth.login(&user).remember(credentials.remember).await?;

    let known_device = Cookie::new(KNOWN_DEVICE_COOKIE, credentials.email.clone()).forever();

    // An editor's work is the news, not the reports they may not open.
    if !user.can_access(Permission::AnalyticsView) && user.can_access(Permission::NewsManage) {
        return Ok(Redirect::intended(articles::index, ()).with_cookie(known_device));
    }

    Ok(Redirect::intended(overview::index, ()).with_cookie(known_device))
}

pub async fn destroy(auth: Auth<User>, inertia: Inertia) -> laravel::Result<Redirect> {
    auth.logout().await?;
    inertia.clear_history();

    Ok(Redirect::to("/login"))
}
