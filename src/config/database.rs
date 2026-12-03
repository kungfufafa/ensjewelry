use laravel::config::database::{ConnectionConfig, Database};
use laravel::config::{self, Env};

#[config::section]
fn database(env: &Env) -> Database {
    let mut database = Database::from_env(env);

    database
        .add_connection(
            "sqlite",
            // Every tracker beacon writes. WAL lets those writes run alongside reads instead of locking
            // the whole file, and NORMAL syncs at checkpoints rather than on every commit.
            ConnectionConfig::new("sqlite://storage/app/database.sqlite?mode=rwc")
                .initialize("PRAGMA journal_mode = WAL")
                .initialize("PRAGMA synchronous = NORMAL"),
        )
        .apply_env(env);

    database
}
