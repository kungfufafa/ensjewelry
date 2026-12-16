use laravel::inertia::{self, Props, RootPage, props};
use laravel::prelude::*;
use laravel::view::Html;
use serde_json::json;

use crate::http::handlers::{guides, stores};
use crate::models::User;

pub struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {
    fn root_view(&self, page: &RootPage<'_>) -> laravel::Result<Html> {
        let object = page.page();
        let private = ["account/", "analytics/", "articles/", "auth/", "seasons/", "users/"]
            .iter()
            .any(|prefix| object.component.starts_with(prefix))
            || ["/account", "/analytics", "/articles", "/login", "/seasons", "/users"]
                .iter()
                .any(|prefix| object.url.starts_with(prefix));

        page.view(if private { "analytics" } else { "app" }).render()
    }

    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user: Option<User> = request.user().await?;
        let permissions: Vec<&str> = user
            .as_ref()
            .map(|user| {
                user.role
                    .permissions()
                    .iter()
                    .map(|permission| permission.name())
                    .collect()
            })
            .unwrap_or_default();
        let user = user.map(|user| json!({ "id": user.id, "name": user.name, "email": user.email, "role": user.role }));

        Ok(props! {
            name => laravel::config().app.name.clone(),
            status => request.session().ok().and_then(|session| session.get::<String>("status")),
            auth => json!({ "user": user, "permissions": permissions }),
            // The public menu lists every store and guide, on pages that send neither themselves.
            menu => json!({ "stores": stores::links(), "guides": guides::links() }),
        })
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
