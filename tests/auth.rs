use app::models::{Role, User};
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn guests_are_redirected_to_login(app: Application) {
    app.get("/analytics").await.assert_redirect_to("/login");
}

#[laravel::test]
async fn staff_cannot_open_the_dashboard(app: Application) -> laravel::Result<()> {
    let staff = User::factory().staff().create().await?;

    let response = app.get("/analytics").acting_as(&staff).await;
    response.assert_forbidden().assert_header("cache-control", "no-store");
    response
        .assert_inertia()
        .component("auth/NoAccess")
        .equals("email", staff.email.as_str())
        .equals("canViewAnalytics", false)
        .equals("canManageNews", false);
    Ok(())
}

#[laravel::test]
async fn editors_are_pointed_to_the_news_from_the_dashboard(app: Application) -> laravel::Result<()> {
    let editor = User::factory().editor().create().await?;

    app.get("/analytics")
        .acting_as(&editor)
        .await
        .assert_forbidden()
        .assert_inertia()
        .component("auth/NoAccess")
        .equals("canViewAnalytics", false)
        .equals("canManageNews", true);
    Ok(())
}

#[laravel::test]
async fn viewers_see_the_overview_privately(app: Application) -> laravel::Result<()> {
    let viewer = User::factory().viewer().create().await?;

    let response = app.get("/analytics").acting_as(&viewer).await;
    response
        .assert_ok()
        .assert_header("cache-control", "no-store")
        .assert_header("x-robots-tag", "noindex, nofollow")
        .assert_see("/ens/fonts/figtree.woff2")
        .assert_dont_see("/ens/assets/system.css");
    response
        .assert_head()
        .title("Ringkasan · Analitik En's Collections")
        .meta("robots", "noindex, nofollow");
    response
        .assert_inertia()
        .component("analytics/Overview")
        .equals("auth.user.email", viewer.email.as_str())
        .equals("auth.user.role", "viewer")
        .equals("auth.permissions", json!(["analytics.view"]))
        .missing("auth.user.password");
    assert!(response.assert_inertia().page().encrypt_history);
    Ok(())
}

#[laravel::test]
async fn the_public_page_shares_a_guest_auth_prop(app: Application) {
    let page = app
        .get("/")
        .await
        .assert_see("/ens/assets/motion/motion.js")
        .assert_inertia();
    page.equals("auth.user", json!(null))
        .equals("auth.permissions", json!([]));
    assert!(!page.page().encrypt_history);
}

#[laravel::test]
async fn the_privacy_page_renders(app: Application) {
    let response = app.get("/privasi").await;
    response.assert_inertia().component("Privacy");
    response.assert_head().title("Kebijakan Privasi · En's Collections");
}

#[laravel::test]
async fn the_login_page_renders_and_signed_in_users_skip_it(app: Application) -> laravel::Result<()> {
    app.get("/login")
        .await
        .assert_ok()
        .assert_header("x-robots-tag", "noindex, nofollow")
        .assert_inertia()
        .component("auth/Login");

    let viewer = User::factory().viewer().create().await?;
    app.get("/login")
        .acting_as(&viewer)
        .await
        .assert_redirect_to("/analytics");
    Ok(())
}

#[laravel::test]
async fn users_sign_in_and_land_on_the_dashboard(app: Application) -> laravel::Result<()> {
    let analyst = create!(User::factory() { email: "analis@enscollections.test", role: Role::Analyst }).await?;

    app.post("/login")
        .form([("email", "ANALIS@enscollections.test"), ("password", "password")])
        .await
        .assert_redirect_to("/analytics")
        .assert_authenticated_as(&analyst);
    Ok(())
}

#[laravel::test]
async fn wrong_credentials_are_rejected(app: Application) -> laravel::Result<()> {
    let user = User::factory().viewer().create().await?;

    app.post("/login")
        .from("/login")
        .form([("email", user.email.as_str()), ("password", "wrong-password")])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_invalid_messages(&[("email", "Email atau kata sandi tidak cocok")])
        .assert_guest();
    Ok(())
}

#[laravel::test]
async fn login_errors_are_in_indonesian(app: Application) {
    app.post("/login")
        .from("/login")
        .form([("email", ""), ("password", "")])
        .await
        .assert_invalid_messages(&[("email", "Masukkan email."), ("password", "Masukkan kata sandi.")]);

    app.post("/login")
        .from("/login")
        .form([("email", "bukan-email"), ("password", "rahasia")])
        .await
        .assert_invalid_messages(&[("email", "Masukkan alamat email yang benar")]);
}

#[laravel::test]
async fn login_is_throttled_after_five_failures(app: Application) -> laravel::Result<()> {
    let user = User::factory().viewer().create().await?;

    for _ in 0..5 {
        app.post("/login")
            .form([("email", user.email.as_str()), ("password", "wrong")])
            .await
            .assert_guest();
    }

    app.post("/login")
        .from("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_invalid_messages(&[("email", "Terlalu banyak percobaan masuk")])
        .assert_guest();

    app.travel(2.minutes());
    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_authenticated();
    Ok(())
}

#[laravel::test]
async fn login_is_throttled_per_account_across_addresses(app: Application) -> laravel::Result<()> {
    let user = User::factory().viewer().create().await?;

    for last in 1..=20u8 {
        app.post("/login")
            .with_ip([203, 0, 113, last])
            .form([("email", user.email.as_str()), ("password", "wrong")])
            .await
            .assert_guest();
    }

    app.post("/login")
        .with_ip([198, 51, 100, 7])
        .from("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_invalid_messages(&[("email", "Terlalu banyak percobaan masuk")])
        .assert_guest();

    app.travel(16.minutes());
    app.post("/login")
        .with_ip([198, 51, 100, 7])
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_authenticated();
    Ok(())
}

#[laravel::test]
async fn the_account_limit_cannot_lock_out_a_browser_that_signed_in_before(app: Application) -> laravel::Result<()> {
    let user = User::factory().viewer().create().await?;
    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_cookie("ens_login_device", user.email.as_str());

    for last in 1..=20u8 {
        app.post("/login")
            .with_ip([203, 0, 113, last])
            .form([("email", user.email.as_str()), ("password", "wrong")])
            .await
            .assert_guest();
    }

    app.post("/login")
        .with_ip([198, 51, 100, 7])
        .from("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_invalid_messages(&[("email", "Terlalu banyak percobaan masuk")])
        .assert_guest();

    app.post("/login")
        .with_ip([198, 51, 100, 8])
        .cookie("ens_login_device", user.email.as_str())
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_authenticated_as(&user);
    Ok(())
}

#[laravel::test]
async fn a_known_browser_cookie_only_vouches_for_its_own_account(app: Application) -> laravel::Result<()> {
    let user = User::factory().viewer().create().await?;

    for last in 1..=20u8 {
        app.post("/login")
            .with_ip([203, 0, 113, last])
            .form([("email", user.email.as_str()), ("password", "wrong")])
            .await
            .assert_guest();
    }

    app.post("/login")
        .with_ip([198, 51, 100, 7])
        .from("/login")
        .cookie("ens_login_device", "someone-else@enscollections.test")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_invalid_messages(&[("email", "Terlalu banyak percobaan masuk")])
        .assert_guest();
    Ok(())
}

#[laravel::test]
async fn a_browser_stays_known_to_every_account_signed_in_on_it(app: Application) -> laravel::Result<()> {
    let first = User::factory().viewer().create().await?;
    let second = User::factory().viewer().create().await?;
    let known = format!("{}\n{}", first.email, second.email);

    app.post("/login")
        .cookie("ens_login_device", first.email.as_str())
        .form([("email", second.email.as_str()), ("password", "password")])
        .await
        .assert_cookie("ens_login_device", known.as_str());

    for last in 1..=20u8 {
        app.post("/login")
            .with_ip([203, 0, 113, last])
            .form([("email", first.email.as_str()), ("password", "wrong")])
            .await
            .assert_guest();
    }

    app.post("/login")
        .with_ip([198, 51, 100, 8])
        .cookie("ens_login_device", known.as_str())
        .form([("email", first.email.as_str()), ("password", "password")])
        .await
        .assert_authenticated_as(&first);
    Ok(())
}

#[laravel::test]
async fn signing_in_remembers_the_browser(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() { email: "dian@enscollections.test", role: Role::Viewer }).await?;

    app.post("/login")
        .form([("email", "DIAN@enscollections.test"), ("password", "password")])
        .await
        .assert_cookie("ens_login_device", "dian@enscollections.test")
        .assert_authenticated_as(&user);
    Ok(())
}

#[laravel::test]
async fn users_can_log_out(app: Application) -> laravel::Result<()> {
    let viewer = User::factory().viewer().create().await?;
    let login = app
        .post("/login")
        .form([("email", viewer.email.as_str()), ("password", "password")])
        .await;
    login.assert_authenticated();

    app.post("/logout")
        .with_cookies_from(&login)
        .await
        .assert_redirect_to("/login")
        .assert_guest();
    Ok(())
}

#[laravel::test]
async fn roles_map_to_permissions() {
    use app::models::Permission::{AnalyticsExport, AnalyticsView, NewsManage, SeasonsManage, UsersManage};

    assert!(Role::Admin.allows(UsersManage) && Role::Admin.allows(NewsManage) && Role::Admin.allows(SeasonsManage));
    assert_eq!(Role::Editor.permissions(), [NewsManage, SeasonsManage]);
    assert!(!Role::Analyst.allows(SeasonsManage) && !Role::Viewer.allows(SeasonsManage));
    assert!(Role::Analyst.allows(AnalyticsExport) && !Role::Analyst.allows(UsersManage));
    assert!(Role::Viewer.allows(AnalyticsView) && !Role::Viewer.allows(AnalyticsExport));
    assert!(Role::Staff.permissions().is_empty());
    assert_eq!("Analyst".parse::<Role>(), Ok(Role::Analyst));
    assert_eq!("editor".parse::<Role>(), Ok(Role::Editor));
    assert!("owner".parse::<Role>().is_err());
}
