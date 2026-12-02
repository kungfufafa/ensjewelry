use laravel::auth::{Auth, Authenticated};
use laravel::hash::Password;
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::invalid;

use super::account;
use crate::models::User;

const ATTEMPT_LIMIT: Limit = Limit::per_minute(5);

#[laravel::input]
#[validate(authenticated)]
pub struct PasswordChange {
    // Checked in the handler rather than with `current_password` so wrong guesses can be throttled.
    #[validate(required.message("Masukkan kata sandi saat ini."), label = "kata sandi saat ini")]
    current_password: Password,
    #[validate(
        required.message("Masukkan kata sandi baru."),
        min_length(12).message("Kata sandi minimal :min karakter."),
        max_length(72).message("Kata sandi maksimal :max karakter."),
        confirmed.message("Ulangi kata sandi baru dengan sama persis."),
        label = "kata sandi"
    )]
    password: Password,
}

/// `PUT /account/password`: the signed-in user changes their own password and stays signed in here.
pub async fn update(
    auth: Auth<User>,
    user: Authenticated<User>,
    Valid(input): Valid<PasswordChange>,
) -> laravel::Result<Redirect> {
    let key = format!("account-password:{}", user.id);

    if let Err(throttled) = rate_limit::check(&key, ATTEMPT_LIMIT).await? {
        let seconds = throttled.retry_after().as_secs().max(1);
        invalid!(current_password => format!("Terlalu banyak percobaan. Coba lagi dalam {seconds} detik."));
    }

    if !auth.check_password(&input.current_password).await? {
        rate_limit::hit(&key, ATTEMPT_LIMIT).await?;
        invalid!(current_password => "Kata sandi saat ini salah.");
    }

    rate_limit::clear(&key).await?;
    // Re-hashes the password, keeps this session signed in, and signs out every other device.
    auth.update_password(&input.password).await?;

    Ok(Redirect::route(account::show, ()).with("status", "Kata sandi diperbarui."))
}
