use laravel::auth::Auth;
use laravel::model::update;
use laravel::prelude::*;

use super::users::{self, manager};
use crate::models::User;

#[laravel::input]
#[validate(authenticated)]
pub struct PasswordReset {
    #[validate(
        required.message("Masukkan kata sandi."),
        min_length(12).message("Kata sandi minimal :min karakter."),
        max_length(72).message("Kata sandi maksimal :max karakter."),
        label = "kata sandi"
    )]
    password: String,
}

/// `PUT /users/{user}/password`: an admin sets a new password for a user.
pub async fn update(auth: Auth<User>, mut user: User, Valid(input): Valid<PasswordReset>) -> laravel::Result<Redirect> {
    manager(&auth).await?;

    update!(user {
        password: &input.password
    })
    .await?;

    Ok(Redirect::route(users::index, ()).with("status", format!("Kata sandi {} diatur ulang.", user.email)))
}
