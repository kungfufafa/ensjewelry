use laravel::db::Transaction;

/// The real-time page polls "pageviews since N minutes ago" and the latest events every few seconds.
pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("analytics_events", |table| {
            table.index(["kind", "occurred_at"]);
            table.index("occurred_at");
        })
        .await
}
