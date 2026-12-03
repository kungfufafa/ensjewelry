use laravel::db::AnyTransaction;

/// Engagement and section beacons look up their pageview by `pageview_id` and `kind`. Without a
/// composite index SQLite picks `(kind, occurred_at)` and scans every event of that kind inside the
/// ingest write lock, so beacon latency grows with the table.
pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("analytics_events", |table| {
            table.drop_index("analytics_events_pageview_id_index");
            table.index(["pageview_id", "kind"]);
        })
        .await
}
