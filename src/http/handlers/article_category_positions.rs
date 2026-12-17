use laravel::auth::Auth;
use laravel::db;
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
/// order never has ties, without touching `updated_at`.
pub async fn update(
    auth: Auth<User>,
    category: NewsCategory,
    Valid(input): Valid<MoveCategory>,
) -> laravel::Result<Redirect> {
    editor(&auth).await?;

    db::transaction(async |tx| {
        let ordered = NewsCategory::in_order().await?;
        let mut moved: Vec<(i64, i64)> = ordered
            .iter()
            .filter(|other| other.id != category.id)
            .map(|other| (other.id, other.position))
            .collect();
        let index = usize::try_from(input.position - 1).unwrap_or(0).min(moved.len());
        moved.insert(index, (category.id, category.position));

        for (position, (id, current)) in (1_i64..).zip(moved) {
            if current != position {
                db::query!(tx, "UPDATE news_categories SET position = {position} WHERE id = {id}")
                    .update()
                    .await?;
            }
        }

        Ok(())
    })
    .await?;

    Ok(Redirect::route(article_categories::index, ()))
}
