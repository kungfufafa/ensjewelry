mod analytics;
pub mod backup;
mod users;

use laravel::schedule::{self, Schedule};

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule
        .command("analytics:rollup")
        .every_five_minutes()
        .without_overlapping();

    // 00:15 WIB (UTC+7, no DST)...
    schedule
        .command("analytics:prune")
        .daily_at("17:15")
        .without_overlapping();

    // 01:00 WIB, after the prune so the copy doesn't carry rows that were just due for deletion.
    schedule.command("db:backup").daily_at("18:00").without_overlapping();
}
