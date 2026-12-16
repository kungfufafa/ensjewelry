use laravel::console::{Console, command};
use laravel::model::{create, update};

use crate::models::{Role, User};

pub const MIN_PASSWORD_LENGTH: usize = 12;

fn long_enough(value: &str) -> Result<(), &'static str> {
    if value.chars().count() >= MIN_PASSWORD_LENGTH {
        Ok(())
    } else {
        Err("Kata sandi minimal 12 karakter.")
    }
}

/// Create a dashboard user.
#[command("users:create")]
pub async fn create_user(
    /// Display name (asked for when omitted).
    #[arg(long)]
    name: Option<String>,
    /// Email address used to sign in (asked for when omitted).
    #[arg(long)]
    email: Option<String>,
    /// Role: admin, analyst, viewer, editor or staff.
    #[arg(long, default_value = "viewer")]
    role: String,
    /// Password for non-interactive use; prompted (hidden) when omitted.
    #[arg(long)]
    password: Option<String>,
    console: &mut Console,
) -> laravel::Result<u8> {
    let role = match role.parse::<Role>() {
        Ok(role) => role,
        Err(message) => {
            console.error(message);
            return Ok(1);
        }
    };
    let name = match name {
        Some(name) => name,
        None => console.ask("Nama").required(true).await?,
    };
    let email = match email {
        Some(email) => email,
        None => console.ask("Email").required(true).await?,
    };
    let email = email.trim().to_lowercase();
    let password = match password {
        Some(password) => password,
        None => {
            console
                .password("Kata sandi")
                .required(true)
                .validate(|value: &String| long_enough(value))
                .await?
        }
    };

    if name.trim().is_empty() || !email.contains('@') {
        console.error("Nama wajib diisi dan email harus valid.");
        return Ok(1);
    }
    if password.chars().count() < MIN_PASSWORD_LENGTH {
        console.error(format!("Kata sandi minimal {MIN_PASSWORD_LENGTH} karakter."));
        return Ok(1);
    }
    if User::first_where(User::email.eq(email.as_str())).await?.is_some() {
        console.error(format!("Pengguna dengan email {email} sudah ada."));
        return Ok(1);
    }

    create!(User {
        name: name.trim(),
        email: &email,
        password: &password,
        role: role,
        email_verified_at: laravel::now(),
    })
    .await?;

    console.success(format!("Pengguna {email} dibuat dengan peran {role}."));

    Ok(0)
}

/// Change a user's role.
#[command("users:role")]
pub async fn change_role(
    /// Email address of the user.
    email: String,
    /// New role: admin, analyst, viewer, editor or staff.
    role: String,
    console: &mut Console,
) -> laravel::Result<u8> {
    let role = match role.parse::<Role>() {
        Ok(role) => role,
        Err(message) => {
            console.error(message);
            return Ok(1);
        }
    };
    let email = email.trim().to_lowercase();
    let Some(mut user) = User::first_where(User::email.eq(email.as_str())).await? else {
        console.error(format!("Pengguna dengan email {email} tidak ditemukan."));
        return Ok(1);
    };

    update!(user { role: role }).await?;
    console.success(format!("Peran {email} sekarang {role}."));

    Ok(0)
}

/// Set a new password for a user, such as after a lockout.
#[command("users:password")]
pub async fn change_password(
    /// Email address of the user.
    email: String,
    /// New password for non-interactive use; prompted (hidden) when omitted.
    #[arg(long)]
    password: Option<String>,
    console: &mut Console,
) -> laravel::Result<u8> {
    let email = email.trim().to_lowercase();
    let Some(mut user) = User::first_where(User::email.eq(email.as_str())).await? else {
        console.error(format!("Pengguna dengan email {email} tidak ditemukan."));
        return Ok(1);
    };
    let password = match password {
        Some(password) => password,
        None => {
            console
                .password("Kata sandi baru")
                .required(true)
                .validate(|value: &String| long_enough(value))
                .await?
        }
    };
    if password.chars().count() < MIN_PASSWORD_LENGTH {
        console.error(format!("Kata sandi minimal {MIN_PASSWORD_LENGTH} karakter."));
        return Ok(1);
    }

    // Dropping the remember token signs out "remember me" cookies made with the old password.
    update!(user {
        password: &password,
        remember_token: None,
    })
    .await?;
    console.success(format!("Kata sandi {email} diganti."));

    Ok(0)
}
