use laravel::db::AnyTransaction;

/// Report breakdowns count pageviews and conversions per session over a date range. Carrying
/// `goal` and `session_id` in the date index lets SQLite answer that from the index alone.
pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("analytics_events", |table| {
            table.drop_index("analytics_events_local_date_kind_index");
            table.index(["local_date", "kind", "goal", "session_id"]);
        })
        .await
}
