use app::models::User;
use laravel::testing::prelude::*;

#[laravel::test]
async fn guests_are_redirected_to_login(app: Application) {
    app.get("/account").await.assert_redirect_to("/login");
    app.patch("/account")
        .form([("name", "Tamu")])
        .await
        .assert_redirect_to("/login");
    app.put("/account/password")
        .form([
            ("current_password", "password"),
            ("password", "kata-sandi-baru-99"),
            ("password_confirmation", "kata-sandi-baru-99"),
        ])
        .await
        .assert_redirect_to("/login");
}

#[laravel::test]
async fn every_role_can_open_its_account_privately(app: Application) -> laravel::Result<()> {
    for user in [
        User::factory().admin().create().await?,
        User::factory().analyst().create().await?,
        User::factory().viewer().create().await?,
        User::factory().staff().create().await?,
    ] {
        let response = app.get("/account").acting_as(&user).await;
        response
            .assert_ok()
            .assert_header("x-robots-tag", "noindex, nofollow")
            .assert_dont_see("/ens/assets/system.css");
        response.assert_head().title("Akun · En's Collections");
        response
            .assert_inertia()
            .component("account/Edit")
            .equals("account.name", user.name.as_str())
            .equals("account.email", user.email.as_str())
            .equals("account.roleLabel", user.role.label())
            .missing("account.password");
    }
    Ok(())
}

#[laravel::test]
async fn every_role_can_rename_itself(app: Application) -> laravel::Result<()> {
    for user in [
        User::factory().admin().create().await?,
        User::factory().analyst().create().await?,
        User::factory().viewer().create().await?,
        User::factory().staff().create().await?,
    ] {
        app.patch("/account")
            .acting_as(&user)
            .form([("name", "Nama Baru")])
            .await
            .assert_redirect_to("/account")
            .assert_session_has("status", "Nama disimpan.");
        assert_eq!(User::find_or_fail(user.id).await?.name, "Nama Baru");
    }
    Ok(())
}

#[laravel::test]
async fn a_blank_name_is_rejected(app: Application) -> laravel::Result<()> {
    let user = User::factory().staff().create().await?;

    app.patch("/account")
        .acting_as(&user)
        .from("/account")
        .form([("name", "")])
        .await
        .assert_redirect_back_with_errors(&["name"])
        .assert_invalid_messages(&[("name", "Masukkan nama.")]);
    assert_eq!(User::find_or_fail(user.id).await?.name, user.name);
    Ok(())
}

#[laravel::test]
async fn every_role_can_change_its_password_and_stay_signed_in(app: Application) -> laravel::Result<()> {
    for user in [
        User::factory().admin().create().await?,
        User::factory().analyst().create().await?,
        User::factory().viewer().create().await?,
        User::factory().staff().create().await?,
    ] {
        app.put("/account/password")
            .acting_as(&user)
            .form([
                ("current_password", "password"),
                ("password", "kata-sandi-baru-99"),
                ("password_confirmation", "kata-sandi-baru-99"),
            ])
            .await
            .assert_redirect_to("/account")
            .assert_session_has("status", "Kata sandi diperbarui.")
            .assert_authenticated_as(&user);

        app.post("/login")
            .form([("email", user.email.as_str()), ("password", "password")])
            .await
            .assert_guest();
        app.post("/login")
            .form([("email", user.email.as_str()), ("password", "kata-sandi-baru-99")])
            .await
            .assert_authenticated_as(&user);
    }
    Ok(())
}

#[laravel::test]
async fn a_wrong_current_password_is_rejected(app: Application) -> laravel::Result<()> {
    let user = User::factory().viewer().create().await?;

    app.put("/account/password")
        .acting_as(&user)
        .from("/account")
        .form([
            ("current_password", "bukan-sandi-ini"),
            ("password", "kata-sandi-baru-99"),
            ("password_confirmation", "kata-sandi-baru-99"),
        ])
        .await
        .assert_redirect_back_with_errors(&["current_password"])
        .assert_invalid_messages(&[("current_password", "Kata sandi saat ini salah.")]);

    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_authenticated();
    Ok(())
}

#[laravel::test]
async fn short_or_mismatched_passwords_are_rejected(app: Application) -> laravel::Result<()> {
    let user = User::factory().staff().create().await?;

    app.put("/account/password")
        .acting_as(&user)
        .from("/account")
        .form([
            ("current_password", "password"),
            ("password", "pendek"),
            ("password_confirmation", "pendek"),
        ])
        .await
        .assert_invalid_messages(&[("password", "Kata sandi minimal 12 karakter.")]);

    app.put("/account/password")
        .acting_as(&user)
        .from("/account")
        .form([
            ("current_password", "password"),
            ("password", "kata-sandi-baru-99"),
            ("password_confirmation", "kata-sandi-lain-99"),
        ])
        .await
        .assert_invalid_messages(&[("password", "Ulangi kata sandi baru dengan sama persis.")]);

    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_authenticated();
    Ok(())
}

#[laravel::test]
async fn wrong_current_passwords_are_throttled(app: Application) -> laravel::Result<()> {
    let user = User::factory().viewer().create().await?;
    let change = |current: &'static str| {
        [
            ("current_password", current),
            ("password", "kata-sandi-baru-99"),
            ("password_confirmation", "kata-sandi-baru-99"),
        ]
    };

    for _ in 0..5 {
        app.put("/account/password")
            .acting_as(&user)
            .from("/account")
            .form(change("salah"))
            .await
            .assert_invalid(&["current_password"]);
    }

    app.put("/account/password")
        .acting_as(&user)
        .from("/account")
        .form(change("password"))
        .await
        .assert_invalid_messages(&[("current_password", "Terlalu banyak percobaan")]);

    app.travel(2.minutes());
    app.put("/account/password")
        .acting_as(&user)
        .form(change("password"))
        .await
        .assert_redirect_to("/account");
    Ok(())
}

#[laravel::test]
async fn the_routes_only_ever_touch_the_signed_in_user(app: Application) -> laravel::Result<()> {
    let staff = User::factory().staff().create().await?;
    let admin = User::factory().admin().create().await?;
    let id = admin.id.to_string();

    app.patch("/account")
        .acting_as(&staff)
        .form([("id", id.as_str()), ("email", admin.email.as_str()), ("name", "Diubah")])
        .await
        .assert_redirect_to("/account");
    app.put("/account/password")
        .acting_as(&staff)
        .form([
            ("id", id.as_str()),
            ("current_password", "password"),
            ("password", "kata-sandi-baru-99"),
            ("password_confirmation", "kata-sandi-baru-99"),
        ])
        .await
        .assert_redirect_to("/account");

    let admin_after = User::find_or_fail(admin.id).await?;
    assert_eq!(admin_after.name, admin.name);
    assert_eq!(admin_after.email, admin.email);
    let staff_after = User::find_or_fail(staff.id).await?;
    assert_eq!(staff_after.name, "Diubah");
    assert_eq!(staff_after.email, staff.email);

    app.post("/login")
        .form([("email", admin.email.as_str()), ("password", "password")])
        .await
        .assert_authenticated_as(&admin);
    app.get(format!("/account/{}", admin.id))
        .acting_as(&staff)
        .await
        .assert_not_found();
    Ok(())
}
