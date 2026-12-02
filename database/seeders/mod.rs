use laravel::db::seeder;
use laravel::model::create;

use crate::models::{Role, User};

#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    if laravel::config().app.env.is_local() {
        User::first_or_create(
            User::email.eq("admin@enscollections.test"),
            create!(User {
                name: "Admin En's Collections",
                email: "admin@enscollections.test",
                email_verified_at: laravel::now(),
                password: "password",
                role: Role::Admin,
            }),
        )
        .await?;
    }

    Ok(())
}
