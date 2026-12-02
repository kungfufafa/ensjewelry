mod analytics;
mod inspire;
mod users;

use laravel::schedule::{self, Schedule};

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule.command("inspire").hourly();

    schedule
        .command("analytics:rollup")
        .every_five_minutes()
        .without_overlapping();

    // 00:15 WIB (UTC+7, no DST)...
    schedule
        .command("analytics:prune")
        .daily_at("17:15")
        .without_overlapping();
}
