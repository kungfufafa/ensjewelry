use laravel::console::{Console, command};

use crate::news::images;

/// Delete stored news photos that no post shows any more.
#[command("news:prune-images")]
pub async fn prune_images_command(console: &mut Console) -> laravel::Result<()> {
    let deleted = images::prune_unused().await?;
    console.success(format!("{deleted} foto berita yang tidak dipakai dihapus."));

    Ok(())
}
