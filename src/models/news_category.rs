use laravel::model::{BelongsTo, Faker, HasMany, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::Article;

/// A group of news posts that editors manage in the dashboard. Each one is a landing page of its own at
/// `/berita/kategori/{slug}`.
#[model]
#[serde(rename_all = "camelCase")]
pub struct NewsCategory {
    pub id: i64,
    pub name: String,
    pub slug: String,
    /// The landing page's lead and meta description; a generic one is used when it is empty.
    pub description: Option<String>,
    /// Lower comes first, on the news pages and in the dashboard.
    #[default]
    pub position: i64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[has_many(foreign_key = "category_id")]
    pub articles: HasMany<Article>,
}

impl NewsCategory {
    pub const SLUG_MAX: usize = 80;

    /// Every category in the order editors gave them.
    pub async fn in_order() -> laravel::Result<Vec<Self>> {
        Self::query().order_by(Self::position).order_by(Self::id).get().await
    }

    pub fn path(&self) -> String {
        format!("{}/kategori/{}", Article::INDEX_PATH, self.slug)
    }

    pub fn page_description(&self) -> String {
        self.description
            .clone()
            .unwrap_or_else(|| format!("{}: berita dari En's Collections di Cirebon dan Bandung.", self.name))
    }
}

/// An address a category had before its slug changed, kept so old links and search results still land on it.
#[model]
pub struct NewsCategoryRedirect {
    pub id: i64,
    pub slug: String,
    pub category_id: i64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub category: BelongsTo<NewsCategory>,
}

#[factory(NewsCategory)]
pub struct NewsCategoryFactory;

impl NewsCategoryFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<NewsCategory> {
        create!(NewsCategory {
            name: fake.words(2),
            slug: fake.unique().slug(),
            position: 100,
        })
    }
}
