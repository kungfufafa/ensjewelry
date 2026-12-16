use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("articles", |table| {
            table.id();
            table.string("title");
            table.string("slug").unique();
            table.foreign_id("category_id").references("news_categories").restrict_on_delete();
            table.string("excerpt").length(320);
            table.long_text("body");
            table.string("cover_image").nullable();
            table.string("cover_alt").nullable();
            table.string("meta_title").nullable();
            table.string("meta_description").length(320).nullable();
            table.string("status").default("draft");
            table.timestamp("published_at").nullable();
            table.foreign_id("author_id").nullable().references("users").null_on_delete();
            table.timestamps();

            table.index(["status", "published_at"]);
        })
        .await
}
