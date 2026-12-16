use laravel::auth::Auth;
use laravel::http::UploadedFile;
use laravel::prelude::*;

use super::articles::editor;
use crate::models::User;
use crate::news::images::{self, BodyImage};

#[laravel::input]
#[validate(authenticated)]
pub struct NewImage {
    #[validate(
        required.message("Pilih foto."),
        image.message("Pilih foto JPG, PNG, atau WebP."),
        max_kilobytes(10240).message("Foto maksimal 10 MB."),
        label = "foto"
    )]
    image: UploadedFile,
}

/// `POST /articles/images`: the editor uploads a photo for a post's body and gets back where it lives.
pub async fn store(auth: Auth<User>, Valid(input): Valid<NewImage>) -> laravel::Result<Json<BodyImage>> {
    editor(&auth).await?;

    Ok(Json(images::store_body_image(&input.image, "image").await?))
}
