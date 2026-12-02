use laravel::auth::Auth;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::invalid;
use serde::Serialize;

use crate::models::{Permission, Role, User};

/// The signed-in user when they may manage users; 403 otherwise (the route middleware checks too).
pub(crate) async fn manager(auth: &Auth<User>) -> laravel::Result<User> {
    auth.user()
        .await?
        .filter(|user| user.can_access(Permission::UsersManage))
        .ok_or_else(|| laravel::abort(403))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UserRow {
    id: i64,
    name: String,
    email: String,
    role: Role,
    role_label: &'static str,
    created_at: Timestamp,
    is_self: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RoleOption {
    value: Role,
    label: &'static str,
    permissions: Vec<&'static str>,
}

pub async fn index(auth: Auth<User>) -> laravel::Result<Page> {
    let me = manager(&auth).await?;
    let users: Vec<UserRow> = User::query()
        .order_by(User::name.asc())
        .order_by(User::id.asc())
        .get()
        .await?
        .into_iter()
        .map(|user| UserRow {
            is_self: user.id == me.id,
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            role_label: user.role.label(),
            created_at: user.created_at,
        })
        .collect();
    let roles: Vec<RoleOption> = Role::ALL
        .into_iter()
        .map(|role| RoleOption {
            value: role,
            label: role.label(),
            permissions: role.permissions().iter().map(|permission| permission.name()).collect(),
        })
        .collect();

    Ok(inertia::render("users/Index", props! { users, roles }))
}

#[laravel::input]
#[validate(authenticated)]
pub struct NewUser {
    #[validate(
        required.message("Masukkan nama."),
        max_length(255).message("Nama maksimal :max karakter."),
        label = "nama"
    )]
    name: String,
    #[transform(lowercase)]
    #[validate(
        required.message("Masukkan email."),
        email.message("Masukkan alamat email yang benar, misalnya nama@enscollections.com."),
        max_length(255).message("Email maksimal :max karakter."),
        unique(User::email).message("Email ini sudah terdaftar."),
        label = "email"
    )]
    email: String,
    #[validate(
        required.message("Pilih peran."),
        label = "peran",
        invalid = "Pilih salah satu peran yang tersedia."
    )]
    role: Role,
    #[validate(
        required.message("Masukkan kata sandi."),
        min_length(12).message("Kata sandi minimal :min karakter."),
        max_length(72).message("Kata sandi maksimal :max karakter."),
        label = "kata sandi"
    )]
    password: String,
}

pub async fn store(auth: Auth<User>, Valid(input): Valid<NewUser>) -> laravel::Result<Redirect> {
    manager(&auth).await?;

    create!(User {
        name: &input.name,
        email: &input.email,
        email_verified_at: laravel::now(),
        password: &input.password,
        role: input.role,
    })
    .await?;

    Ok(Redirect::route(index, ()).with("status", format!("Pengguna {} ditambahkan.", input.email)))
}

#[laravel::input]
#[validate(authenticated)]
pub struct RoleChange {
    #[validate(
        required.message("Pilih peran."),
        label = "peran",
        invalid = "Pilih salah satu peran yang tersedia."
    )]
    role: Role,
}

pub async fn update(auth: Auth<User>, mut user: User, Valid(input): Valid<RoleChange>) -> laravel::Result<Redirect> {
    let me = manager(&auth).await?;
    if me.id == user.id && input.role != Role::Admin {
        invalid!(role => "Anda tidak dapat menurunkan peran akun sendiri.");
    }

    update!(user { role: input.role }).await?;

    Ok(Redirect::route(index, ()).with(
        "status",
        format!("Peran {} diubah menjadi {}.", user.email, user.role.label()),
    ))
}

pub async fn destroy(auth: Auth<User>, user: User) -> laravel::Result<Redirect> {
    let me = manager(&auth).await?;
    if me.id == user.id {
        invalid!(user => "Anda tidak dapat menghapus akun sendiri.");
    }

    let email = user.email.clone();
    user.delete().await?;

    Ok(Redirect::route(index, ()).with("status", format!("Pengguna {email} dihapus.")))
}
