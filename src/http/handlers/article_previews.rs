use laravel::auth::Auth;
use laravel::inertia;
use laravel::prelude::*;

use super::articles::editor;
use super::news;
use crate::models::{Article, User};

/// `/berita/pratinjau/{article}`: a post as visitors will see it, drafts and scheduled posts included, for the
/// people who write them. It sits under `/berita` so it renders with the public site's styles.
pub async fn show(auth: Auth<User>, article: Article, request: Request) -> laravel::Result<Response> {
    editor(&auth).await?;

    // Only the dashboard visits this as an Inertia page, such as right after signing in. Its document has the
    // dashboard's stylesheet, not the public one, so the browser loads the preview as a page of its own...
    if request.header("X-Inertia").is_some() {
        return Ok(inertia::location(article.preview_path())?.into_response());
    }

    Ok(news::render(article, true).await?.into_response())
}
