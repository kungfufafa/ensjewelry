use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("analytics_sessions", |table| {
            table.string("id").primary();
            table.string("visitor_id");
            table.integer("session_number").default(1);
            table.boolean("is_returning").default(false);
            table.string("consent").default("anonymous");
            table.timestamp("started_at");
            table.timestamp("last_activity_at");
            table.integer("duration_ms").default(0);
            table.string("local_date");
            table.integer("local_hour");
            table.integer("local_dow");
            table.string("entry_path").default("");
            table.string("exit_path").default("");
            table.integer("pageviews").default(0);
            table.integer("interactions").default(0);
            table.integer("engaged_ms").default(0);
            table.integer("max_scroll").default(0);
            table.boolean("is_engaged").default(false);
            table.boolean("is_bounce").default(true);
            table.integer("conversions").default(0);
            table.boolean("converted").default(false);
            for column in [
                "channel",
                "source",
                "medium",
                "campaign",
                "term",
                "content",
                "referrer_host",
                "referrer_path",
                "click_id",
                "device",
                "browser",
                "browser_version",
                "os",
                "os_version",
            ] {
                table.string(column).default("");
            }
            table.integer("screen_width").default(0);
            for column in ["language", "timezone", "country", "region", "city"] {
                table.string(column).default("");
            }
            table.timestamps();

            table.index("visitor_id");
            table.index("local_date");
            table.index(["visitor_id", "started_at"]);
            table.index("last_activity_at");
            table.index(["channel", "local_date"]);
            table.index(["campaign", "local_date"]);
            table.index(["converted", "local_date"]);
        })
        .await
}
