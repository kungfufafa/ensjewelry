use laravel::db::{self, AnyTransaction};

/// The categories the site opened with; editors add, rename and remove them in the dashboard from here on.
const STARTING: [(&str, &str, &str); 4] = [
    (
        "Kabar toko",
        "kabar",
        "Kabar terbaru dari store En's Collections di Cirebon dan Bandung.",
    ),
    (
        "Promo",
        "promo",
        "Promo perhiasan, cincin nikah, dan berlian dari En's Collections di Cirebon dan Bandung.",
    ),
    (
        "Acara",
        "acara",
        "Acara, pameran, dan kegiatan En's Collections di Cirebon dan Bandung.",
    ),
    (
        "Koleksi baru",
        "koleksi",
        "Koleksi perhiasan dan cincin terbaru dari En's Collections.",
    ),
];

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("news_categories", |table| {
            table.id();
            table.string("name").length(60);
            table.string("slug").length(80).unique();
            table.string("description").length(320).nullable();
            table.integer("position").default(0);
            table.timestamps();
        })
        .await?;

    let now = laravel::now().timestamp();
    for (position, (name, slug, description)) in (1_i64..).zip(STARTING) {
        db::query!(
            tx,
            "INSERT INTO news_categories (name, slug, description, position, created_at, updated_at) \
             VALUES ({name}, {slug}, {description}, {position}, {now}, {now})"
        )
        .insert()
        .await?;
    }

    Ok(())
}
