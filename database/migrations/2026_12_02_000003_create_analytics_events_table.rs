use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("analytics_events", |table| {
            table.id();
            table.string("session_id");
            table.string("visitor_id");
            table.string("kind");
            table.string("name");
            for column in ["path", "title", "label", "target", "section", "pageview_id", "goal"] {
                table.string(column).default("");
            }
            table.timestamp("occurred_at");
            table.string("local_date");
            table.integer("local_hour");
            table.integer("local_dow");
            table.integer("engaged_ms").default(0);
            table.integer("scroll_depth").default(0);
            table.integer("sequence").default(0);
            table.timestamp("created_at").nullable();

            table.index("session_id");
            table.index("visitor_id");
            table.index(["session_id", "occurred_at"]);
            table.index(["local_date", "kind"]);
            table.index(["name", "local_date"]);
            table.index(["goal", "local_date"]);
            table.index(["path", "local_date"]);
            table.index("pageview_id");
        })
        .await
}
