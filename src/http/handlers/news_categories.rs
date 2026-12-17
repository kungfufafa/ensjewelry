use laravel::prelude::*;

use super::news;
use crate::models::{NewsCategory, NewsCategoryRedirect};

/// `/berita/kategori/{category}`: the news index narrowed to one category, a landing page of its own. An address
/// a category had before its slug changed moves permanently to the current one.
pub async fn show(Params(slug): Params<String>, request: Request) -> laravel::Result<Response> {
    if let Some(category) = NewsCategory::first_where(NewsCategory::slug.eq(&slug)).await? {
        return Ok(news::list(Some(&category)).await?.into_response());
    }

    let moved = NewsCategoryRedirect::query()
        .with(NewsCategoryRedirect::category)
        .filter(NewsCategoryRedirect::slug.eq(&slug))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))?;

    let target = match request.uri().query() {
        Some(query) if !query.is_empty() => format!("{}?{query}", moved.category.path()),
        _ => moved.category.path(),
    };

    // Permanent for search engines, but browsers check again each time: an editor may switch a slug back, and a
    // cached hop the other way would send visitors in a loop.
    Ok(Redirect::to(target)
        .permanent()
        .with_header("cache-control", "no-cache")
        .into_response())
}
