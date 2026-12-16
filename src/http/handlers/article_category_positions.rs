use laravel::auth::Auth;
use laravel::model::update;
use laravel::prelude::*;

use super::article_categories;
use super::articles::editor;
use crate::models::{NewsCategory, User};

#[laravel::input]
#[validate(authenticated)]
pub struct MoveCategory {
    /// Where the category goes, counting from 1; past the end puts it last.
    #[validate(
        required.message("Pilih urutan."),
        min_value(1).message("Urutan mulai dari 1."),
        label = "urutan",
        invalid = "Urutan harus berupa angka."
    )]
    position: i64,
}

/// Puts a category at a place in the order, as a drag in the dashboard does, then numbers them all again so the
/// order never has ties.
pub async fn update(
    auth: Auth<User>,
    category: NewsCategory,
    Valid(input): Valid<MoveCategory>,
) -> laravel::Result<Redirect> {
    editor(&auth).await?;

    let mut ids: Vec<i64> = NewsCategory::in_order()
        .await?
        .into_iter()
        .map(|other| other.id)
        .filter(|id| *id != category.id)
        .collect();
    let index = usize::try_from(input.position - 1).unwrap_or(0).min(ids.len());
    ids.insert(index, category.id);

    for (position, id) in (1_i64..).zip(ids) {
        update!(NewsCategory::query().filter(NewsCategory::id.eq(id)) { position: position }).await?;
    }

    Ok(Redirect::route(article_categories::index, ()))
}
