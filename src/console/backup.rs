use std::io;
use std::path::{Path, PathBuf};

use laravel::console::{Console, command};
use laravel::db::{self, Driver};

pub const KEEP_BACKUPS: usize = 14;

const PREFIX: &str = "database-";
const EXTENSION: &str = ".sqlite";

/// Copy the SQLite database to storage/backups and keep only the newest backups.
#[command("db:backup")]
pub async fn backup_command(
    /// Directory for the backup files, defaults to storage/backups.
    #[arg(long)]
    path: Option<PathBuf>,
    /// How many of the newest backups to keep.
    #[arg(long, default_value_t = KEEP_BACKUPS)]
    keep: usize,
    console: &mut Console,
) -> laravel::Result<u8> {
    if keep == 0 {
        console.error("--keep minimal 1.");
        return Ok(1);
    }
    let dir = path.unwrap_or_else(|| laravel::config().app.storage_path("backups"));

    let file = backup(&dir).await?;
    let removed = rotate(&dir, keep)?;

    console.success(format!(
        "Cadangan dibuat: {}. {removed} cadangan lama dihapus.",
        file.display()
    ));

    Ok(0)
}

/// Write a consistent copy of the default SQLite database into `dir`, named by the current UTC time.
pub async fn backup(dir: &Path) -> laravel::Result<PathBuf> {
    let connection = db::default_connection()?;
    if !matches!(connection.driver(), Driver::Sqlite) {
        return Err(laravel::Error::msg("db:backup hanya mendukung SQLite."));
    }

    tokio::fs::create_dir_all(dir).await?;
    let name = format!("{PREFIX}{}{EXTENSION}", laravel::now().strftime("%Y-%m-%d-%H%M%S"));
    let file = dir.join(&name);
    // VACUUM INTO refuses to overwrite and may leave a partial file on failure, so write beside the
    // final name and rename, so rotation and restores only ever see complete copies.
    let partial = dir.join(format!("{name}.partial"));
    let _ = tokio::fs::remove_file(&partial).await;
    let target = partial.to_string_lossy().into_owned();

    db::query!(connection, "VACUUM INTO {target}").statement().await?;
    tokio::fs::rename(&partial, &file).await?;

    Ok(file)
}

/// Delete all but the newest `keep` backups in `dir`, returning how many were deleted.
pub fn rotate(dir: &Path, keep: usize) -> io::Result<usize> {
    let mut backups: Vec<PathBuf> = std::fs::read_dir(dir)?
        .filter_map(|entry| entry.ok().map(|entry| entry.path()))
        .filter(|path| {
            path.file_name()
                .and_then(|name| name.to_str())
                .is_some_and(|name| name.starts_with(PREFIX) && name.ends_with(EXTENSION))
        })
        .collect();
    // Names embed a zero-padded timestamp, so name order is age order.
    backups.sort();

    let excess = backups.len().saturating_sub(keep);
    for path in &backups[..excess] {
        std::fs::remove_file(path)?;
    }

    Ok(excess)
}
