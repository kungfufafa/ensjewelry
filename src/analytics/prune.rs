use laravel::db::{self, col};
use laravel::time::{Dates, ToSpan, civil};

use crate::analytics::local_time::local_today;
use crate::config::analytics::Analytics;

const BATCH: u64 = 5_000;

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Pruned {
    pub events: u64,
    pub sessions: u64,
    pub visitors: u64,
    pub salts: u64,
}

/// The earliest local date whose raw sessions and events are still kept.
pub fn retention_cutoff(config: &Analytics) -> laravel::Result<civil::Date> {
    Ok(local_today(&config.timezone)?.minus(i64::from(config.retention_days).days()))
}

/// Deletes raw data older than the retention window, in batches; rollups are kept forever.
pub async fn prune() -> laravel::Result<Pruned> {
    let config = Analytics::current();
    let today = local_today(&config.timezone)?;
    let retention = i64::from(config.retention_days);
    let cutoff_date = retention_cutoff(&config)?.to_string();
    let cutoff_seen = laravel::now().minus(retention.days()).timestamp();
    let yesterday = today.yesterday()?.to_string();

    Ok(Pruned {
        events: delete_in_batches("analytics_events", "id", col("local_date").lt(cutoff_date.as_str())).await?,
        sessions: delete_in_batches("analytics_sessions", "id", col("local_date").lt(cutoff_date.as_str())).await?,
        visitors: delete_in_batches("analytics_visitors", "id", col("last_seen_at").lt(cutoff_seen)).await?,
        salts: db::table("analytics_salts")
            .filter(col("day").lt(yesterday.as_str()))
            .delete()
            .await?,
    })
}

async fn delete_in_batches(table: &str, key: &str, condition: db::Condition) -> laravel::Result<u64> {
    let mut deleted = 0;

    loop {
        let batch = db::table(table)
            .select([key])
            .filter(condition.clone())
            .order_by(key)
            .limit(BATCH);
        let count = db::table(table).filter(col(key).is_in(batch)).delete().await?;
        deleted += count;

        if count < BATCH {
            return Ok(deleted);
        }
    }
}
