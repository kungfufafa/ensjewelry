use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("analytics_salts", |table| {
            table.string("day").primary();
            table.string("salt");
            table.timestamp("created_at").nullable();
        })
        .await
}
