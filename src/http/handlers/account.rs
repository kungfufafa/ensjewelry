use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::model::update;
use laravel::prelude::*;
use serde::Serialize;

use crate::models::User;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Account {
    name: String,
    email: String,
    role_label: &'static str,
}

/// `GET /account`: the signed-in user's own profile and password forms.
pub async fn show(Authenticated(user): Authenticated<User>) -> Page {
    let account = Account {
        role_label: user.role.label(),
        name: user.name,
        email: user.email,
    };

    inertia::render("account/Edit", props! { account })
}

#[laravel::input]
#[validate(authenticated)]
pub struct ProfileChange {
    #[validate(
        required.message("Masukkan nama."),
        max_length(255).message("Nama maksimal :max karakter."),
        label = "nama"
    )]
    name: String,
}

/// `PATCH /account`: the signed-in user renames themselves.
pub async fn update(
    Authenticated(mut user): Authenticated<User>,
    Valid(input): Valid<ProfileChange>,
) -> laravel::Result<Redirect> {
    update!(user { name: &input.name }).await?;

    Ok(Redirect::route(show, ()).with("status", "Nama disimpan."))
}
