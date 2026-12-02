use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("analytics_daily_stats", |table| {
            table.id();
            table.string("local_date");
            table.string("dimension");
            table.string("value").default("");
            for column in [
                "visitors",
                "new_visitors",
                "sessions",
                "pageviews",
                "engaged_sessions",
                "bounces",
                "duration_ms",
                "engaged_ms",
                "conversions",
                "converted_sessions",
            ] {
                table.integer(column).default(0);
            }
            table.timestamp("updated_at").nullable();

            table.unique(["local_date", "dimension", "value"]);
        })
        .await
}
