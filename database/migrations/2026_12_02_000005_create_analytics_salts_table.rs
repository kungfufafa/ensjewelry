use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("analytics_salts", |table| {
            table.string("day").primary();
            table.string("salt");
            table.timestamp("created_at").nullable();
        })
        .await
}
