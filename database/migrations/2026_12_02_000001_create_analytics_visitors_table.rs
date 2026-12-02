use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("analytics_visitors", |table| {
            table.string("id").primary();
            table.boolean("is_anonymous").default(false);
            table.timestamp("first_seen_at");
            table.timestamp("last_seen_at");
            table.string("first_local_date");
            table.integer("sessions_count").default(0);
            table.integer("pageviews_count").default(0);
            table.integer("events_count").default(0);
            table.integer("conversions_count").default(0);
            table.integer("engaged_ms").default(0);
            for column in [
                "first_channel",
                "first_source",
                "first_medium",
                "first_campaign",
                "first_referrer_host",
                "first_landing_path",
                "device",
                "browser",
                "os",
                "country",
                "region",
                "city",
            ] {
                table.string(column).default("");
            }
            table.timestamps();

            table.index("last_seen_at");
            table.index("first_seen_at");
            table.index("first_local_date");
            table.index("conversions_count");
        })
        .await
}
