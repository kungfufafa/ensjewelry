use laravel::testing::prelude::*;

#[laravel::test]
async fn a_missing_page_renders_the_error_page(app: Application) {
    let response = app.get("/does-not-exist").await;

    response
        .assert_not_found()
        .assert_inertia()
        .component("Error")
        .equals("error.status", 404);
    response
        .assert_head()
        .title("Halaman tidak ditemukan · En's Collections")
        .meta("robots", "noindex, follow");
}

#[laravel::test]
async fn a_missing_dashboard_page_is_not_indexed_either(app: Application) {
    app.get("/analytics/does-not-exist")
        .await
        .assert_not_found()
        .assert_head()
        .missing("canonical")
        .has("robots");
}

#[laravel::test]
async fn an_expired_form_goes_back_with_a_notice(app: Application) {
    app.post("/login")
        .from("/login")
        .header("sec-fetch-site", "cross-site")
        .header("x-inertia", "true")
        .form([("email", "owner@example.com"), ("password", "secret")])
        .await
        .assert_status(303)
        .assert_redirect_to("/login")
        .assert_session_has("status", "Sesi berakhir. Coba lagi.");
}

#[laravel::test]
async fn an_expired_plain_form_answers_with_a_csrf_error(app: Application) {
    app.post("/login")
        .header("sec-fetch-site", "cross-site")
        .form([("email", "owner@example.com"), ("password", "secret")])
        .await
        .assert_forbidden()
        .assert_header("x-csrf-error", "token-mismatch");
}
