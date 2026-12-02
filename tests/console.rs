use std::path::PathBuf;

use app::console::backup;
use app::models::User;
use laravel::testing::prelude::*;
use laravel::{db, hash};

#[laravel::test]
async fn users_password_resets_a_password(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.command_args(["users:password", user.email.as_str()])
        .expects_password("Kata sandi baru", "kata-sandi-baru-123")
        .await
        .assert_successful();

    let user = User::find_or_fail(user.id).await?;
    assert!(hash::check("kata-sandi-baru-123", &user.password).await);
    assert!(user.remember_token.is_none());
    Ok(())
}

#[laravel::test]
async fn users_password_rejects_short_passwords_and_unknown_users(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.command_args(["users:password", user.email.as_str(), "--password=pendek"])
        .await
        .assert_failed();
    assert!(!hash::check("pendek", &User::find_or_fail(user.id).await?.password).await);

    app.command("users:password nobody@enscollections.test --password=panjang-sekali-123")
        .await
        .assert_failed();
    Ok(())
}

fn scratch_dir(name: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("ens-backup-test-{name}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).expect("scratch dir");
    dir
}

#[test]
fn rotate_keeps_only_the_newest_backups() -> std::io::Result<()> {
    let dir = scratch_dir("rotate");
    for day in 1..=16 {
        std::fs::write(dir.join(format!("database-2026-11-{day:02}-180000.sqlite")), "")?;
    }
    std::fs::write(dir.join("database-2026-11-17-180000.sqlite.partial"), "")?;
    std::fs::write(dir.join("notes.txt"), "")?;

    assert_eq!(backup::rotate(&dir, 14)?, 2);

    let mut left: Vec<String> = std::fs::read_dir(&dir)?
        .map(|entry| entry.map(|entry| entry.file_name().to_string_lossy().into_owned()))
        .collect::<Result<_, _>>()?;
    left.sort();
    assert_eq!(left.len(), 16);
    assert_eq!(left[0], "database-2026-11-03-180000.sqlite");
    assert!(left.contains(&"notes.txt".to_string()));
    assert!(left.contains(&"database-2026-11-17-180000.sqlite.partial".to_string()));

    std::fs::remove_dir_all(&dir)
}

// VACUUM INTO can't run inside the rolled-back transaction `refresh_database` wraps each test in, so
// this test gets its own throwaway SQLite file instead.
fn app_with_scratch_database() -> Application {
    let path = scratch_dir("database").join("database.sqlite");
    app::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_env("DATABASE_URL", format!("sqlite://{}?mode=rwc", path.display()))
        .create()
}

#[laravel::test(app = app_with_scratch_database)]
async fn db_backup_writes_a_sqlite_copy(app: Application) -> laravel::Result<()> {
    db::query!("CREATE TABLE notes (body TEXT)").statement().await?;
    let dir = scratch_dir("backups");
    std::fs::write(dir.join("database-2000-01-01-000000.sqlite"), "")?;

    app.command_args(["db:backup", "--keep=1", "--path", dir.to_str().unwrap()])
        .await
        .assert_successful();

    let files: Vec<PathBuf> = std::fs::read_dir(&dir)?
        .map(|entry| entry.map(|entry| entry.path()))
        .collect::<Result<_, _>>()?;
    assert_eq!(files.len(), 1);
    assert!(std::fs::read(&files[0])?.starts_with(b"SQLite format 3\0"));

    std::fs::remove_dir_all(&dir)?;
    Ok(())
}
