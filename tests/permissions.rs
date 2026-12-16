mod support;

use app::models::{Article, NewsCategory, Role, User};
use laravel::testing::TestRequest;
use laravel::testing::prelude::*;
use support::dataset::{self, VISITOR_A, report_now};

const ADMIN: &[Role] = &[Role::Admin];
const EXPORTERS: &[Role] = &[Role::Admin, Role::Analyst];
const READERS: &[Role] = &[Role::Admin, Role::Analyst, Role::Viewer];
const EDITORS: &[Role] = &[Role::Admin, Role::Editor];

/// What an allowed user gets back.
#[derive(Clone, Copy, Debug)]
enum Allowed {
    Ok,
    RedirectTo(&'static str),
}

/// (method, path, roles allowed, response when allowed). `{user}` is another user's id, `{article}` a draft's,
/// `{news_category}` an empty category's.
const ROUTES: &[(&str, &str, &[Role], Allowed)] = &[
    ("GET", "/analytics", READERS, Allowed::Ok),
    ("GET", "/analytics/realtime", READERS, Allowed::Ok),
    ("GET", "/analytics/acquisition", READERS, Allowed::Ok),
    ("GET", "/analytics/behavior", READERS, Allowed::Ok),
    ("GET", "/analytics/audience", READERS, Allowed::Ok),
    ("GET", "/analytics/conversions", READERS, Allowed::Ok),
    ("GET", "/analytics/visitors", READERS, Allowed::Ok),
    ("GET", "/analytics/visitors/{visitor}", READERS, Allowed::Ok),
    ("GET", "/analytics/settings", READERS, Allowed::Ok),
    ("GET", "/analytics/export", EXPORTERS, Allowed::Ok),
    (
        "GET",
        "/analytics/export?report=visitors&format=xlsx",
        EXPORTERS,
        Allowed::Ok,
    ),
    ("GET", "/users", ADMIN, Allowed::Ok),
    ("POST", "/users", ADMIN, Allowed::RedirectTo("/users")),
    ("PATCH", "/users/{user}", ADMIN, Allowed::RedirectTo("/users")),
    ("DELETE", "/users/{user}", ADMIN, Allowed::RedirectTo("/users")),
    ("PUT", "/users/{user}/password", ADMIN, Allowed::RedirectTo("/users")),
    ("GET", "/articles", EDITORS, Allowed::Ok),
    ("GET", "/articles/create", EDITORS, Allowed::Ok),
    ("GET", "/articles/{article}/edit", EDITORS, Allowed::Ok),
    ("GET", "/berita/pratinjau/{article}", EDITORS, Allowed::Ok),
    ("GET", "/articles/categories", EDITORS, Allowed::Ok),
    (
        "DELETE",
        "/articles/categories/{news_category}",
        EDITORS,
        Allowed::RedirectTo("/articles/categories"),
    ),
    (
        "DELETE",
        "/articles/{article}",
        EDITORS,
        Allowed::RedirectTo("/articles"),
    ),
];

fn request(app: &Application, method: &str, path: &str, email: &str) -> TestRequest {
    let request = match method {
        "GET" => app.get(path),
        "POST" => app.post(path).form([
            ("name", "Rina"),
            ("email", email),
            ("role", "viewer"),
            ("password", "sangat-rahasia-1"),
        ]),
        "PATCH" => app.patch(path).form([("role", "analyst")]),
        "PUT" => app.put(path).form([("password", "kata-sandi-baru-99")]),
        "DELETE" => app.delete(path),
        _ => unreachable!("unknown method {method}"),
    };

    request.from("/users")
}

async fn path_for(template: &str) -> laravel::Result<String> {
    let target = User::factory().staff().create().await?;
    let article = Article::factory().draft().create().await?;
    let category = NewsCategory::factory().create().await?;

    Ok(template
        .replace("{user}", &target.id.to_string())
        .replace("{article}", &article.id.to_string())
        .replace("{news_category}", &category.id.to_string())
        .replace("{visitor}", VISITOR_A))
}

#[laravel::test]
async fn guests_are_sent_to_the_login_page(app: Application) -> laravel::Result<()> {
    app.travel_to(report_now());
    dataset::seed().await?;

    for (method, template, _, _) in ROUTES {
        let path = path_for(template).await?;
        let response = request(&app, method, &path, "rina@enscollections.test").await;

        assert!(
            response.status().is_redirection(),
            "{method} {path} as a guest returned {}",
            response.status()
        );
        response.assert_redirect_to("/login");
    }
    Ok(())
}

#[laravel::test]
async fn each_role_reaches_only_what_its_permissions_allow(app: Application) -> laravel::Result<()> {
    app.travel_to(report_now());
    dataset::seed().await?;

    for role in Role::ALL {
        for (method, template, allowed_roles, allowed) in ROUTES {
            // A fresh user per request: the admin's mutations remove or change other users.
            let user = User::factory().state(move |user, _| user.role(role)).create().await?;
            let path = path_for(template).await?;
            let email = format!("{role}-{}@enscollections.test", user.id);
            let response = request(&app, method, &path, &email).acting_as(&user).await;
            let status = response.status();

            match (allowed_roles.contains(&role), allowed) {
                (false, _) => assert_eq!(status, 403, "{role} {method} {path}"),
                (true, Allowed::Ok) => assert_eq!(status, 200, "{role} {method} {path}"),
                (true, Allowed::RedirectTo(target)) => {
                    assert!(status.is_redirection(), "{role} {method} {path} returned {status}");
                    response.assert_redirect_to(*target).assert_session_missing("errors");
                }
            }
        }
    }
    Ok(())
}
