use laravel::db::{self, AnyTransaction};

/// The themes the site opened with, each in the look drawn for it; the dashboard renames, adds and removes them
/// from here on.
const STARTING: [(&str, &str); 5] = [
    ("natal", "Natal"),
    ("tahun_baru", "Tahun Baru"),
    ("imlek", "Imlek"),
    ("valentine", "Valentine"),
    ("lebaran", "Lebaran"),
];

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("season_themes", |table| {
            table.id();
            table.string("look").length(20);
            table.string("name").length(40);
            table.string("banner_text").length(120).nullable();
            table
                .foreign_id("banner_article_id")
                .nullable()
                .references("articles")
                .null_on_delete();
            table.date("starts_on").nullable();
            table.date("ends_on").nullable();
            table.timestamps();
        })
        .await?;

    let now = laravel::now().timestamp();
    for (look, name) in STARTING {
        db::query!(
            tx,
            "INSERT INTO season_themes (look, name, created_at, updated_at) VALUES ({look}, {name}, {now}, {now})"
        )
        .insert()
        .await?;
    }

    Ok(())
}
