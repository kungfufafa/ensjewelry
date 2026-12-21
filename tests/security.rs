use laravel::testing::prelude::*;

#[laravel::test]
async fn every_response_carries_the_security_headers(app: Application) {
    for path in ["/", "/login", "/does-not-exist", "/ens/favicon.png"] {
        app.get(path)
            .await
            .assert_header("referrer-policy", "strict-origin-when-cross-origin")
            .assert_header("x-content-type-options", "nosniff")
            .assert_header("x-frame-options", "DENY")
            .assert_header_contains("permissions-policy", "camera=()");
    }
}

#[laravel::test]
async fn the_health_check_carries_the_security_headers(app: Application) {
    app.get("/up")
        .await
        .assert_ok()
        .assert_header("referrer-policy", "strict-origin-when-cross-origin")
        .assert_header("x-content-type-options", "nosniff")
        .assert_header("x-frame-options", "DENY")
        .assert_header_contains("permissions-policy", "camera=()")
        .assert_header_missing("content-security-policy");
}

#[laravel::test]
async fn plain_http_responses_do_not_pin_https(app: Application) {
    app.get("/").await.assert_header_missing("strict-transport-security");
}

#[laravel::test]
async fn the_public_site_has_no_content_security_policy(app: Application) {
    app.get("/").await.assert_header_missing("content-security-policy");
    app.get("/privasi")
        .await
        .assert_header_missing("content-security-policy");
    app.get("/berita/pratinjau")
        .await
        .assert_header_missing("content-security-policy");
}

#[laravel::test]
async fn private_pages_only_run_scripts_carrying_the_request_nonce(app: Application) {
    let response = app.get("/login").await;
    response.assert_ok();

    let policy = response
        .header("content-security-policy")
        .expect("the sign-in page has a content security policy");
    for directive in [
        "default-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "frame-ancestors 'none'",
    ] {
        assert!(policy.contains(directive), "missing `{directive}` in `{policy}`");
    }
    assert!(!policy.contains("'unsafe-eval'"), "`{policy}` allows eval");

    let nonce = policy
        .split("'nonce-")
        .nth(1)
        .and_then(|rest| rest.split('\'').next())
        .expect("the policy names a script nonce");
    let html = response.text();
    let mut checked = 0;
    for script in html.match_indices("<script").map(|(at, _)| &html[at..]) {
        let tag = &script[..script.find('>').expect("a closed script tag")];
        if tag.contains("application/json") {
            continue;
        }
        assert!(tag.contains(&format!(r#"nonce="{nonce}""#)), "`{tag}` has no nonce");
        checked += 1;
    }
    assert!(checked > 0, "the sign-in page renders no scripts");
}

#[laravel::test]
async fn every_private_area_gets_a_content_security_policy(app: Application) {
    for path in ["/login", "/analytics", "/users", "/account", "/articles", "/seasons"] {
        app.get(path).await.assert_header_present("content-security-policy");
    }
}

#[laravel::test]
async fn each_private_response_gets_its_own_nonce(app: Application) {
    let first = app.get("/login").await;
    let second = app.get("/login").await;

    assert_ne!(
        first.header("content-security-policy"),
        second.header("content-security-policy"),
    );
}
