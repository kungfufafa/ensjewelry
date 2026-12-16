use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("news_category_redirects", |table| {
            table.id();
            table.string("slug").length(80).unique();
            table
                .foreign_id("category_id")
                .references("news_categories")
                .cascade_on_delete();
            table.timestamps();
        })
        .await
}
