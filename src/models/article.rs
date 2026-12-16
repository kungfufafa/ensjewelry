use laravel::db::Condition;
use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::{Timestamp, ToSpan};
use serde::{Deserialize, Serialize};

use crate::models::{NewsCategory, User};

/// A news post written in the dashboard. Visitors see it at `/berita/{slug}` once it is published and its
/// `published_at` has passed, so scheduling needs no job: the post simply becomes visible.
#[model]
#[serde(rename_all = "camelCase")]
pub struct Article {
    pub id: i64,
    pub title: String,
    pub slug: String,
    pub category_id: i64,
    /// One or two sentences under the title, on cards and in the feed; the meta description when none is set.
    pub excerpt: String,
    /// Sanitized HTML from the editor.
    pub body: String,
    /// Path of the 16:9 cover on the public disk; its small copy sits next to it (see `news::images`).
    pub cover_image: Option<String>,
    pub cover_alt: Option<String>,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
    #[default]
    pub status: ArticleStatus,
    pub published_at: Option<Timestamp>,
    pub author_id: Option<i64>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub category: BelongsTo<NewsCategory>,
    #[belongs_to]
    pub author: BelongsTo<Option<User>>,
}

impl Article {
    pub const INDEX_PATH: &'static str = "/berita";

    /// Published and due: what visitors, the sitemap and the feed may see.
    pub fn live() -> Condition {
        Article::status.eq(ArticleStatus::Published) & Article::published_at.le(laravel::now())
    }

    pub fn is_live(&self) -> bool {
        self.publication() == Publication::Published
    }

    pub fn publication(&self) -> Publication {
        match (self.status, self.published_at) {
            (ArticleStatus::Published, Some(at)) if at <= laravel::now().timestamp() => Publication::Published,
            (ArticleStatus::Published, _) => Publication::Scheduled,
            (ArticleStatus::Draft, _) => Publication::Draft,
        }
    }

    pub fn path(&self) -> String {
        format!("{}/{}", Self::INDEX_PATH, self.slug)
    }

    /// Where editors see the post as visitors will, before it is live.
    pub fn preview_path(&self) -> String {
        format!("{}/pratinjau/{}", Self::INDEX_PATH, self.id)
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum ArticleStatus {
    #[default]
    Draft,
    Published,
}

/// Where a post stands for visitors, as the dashboard labels it.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Publication {
    Draft,
    Scheduled,
    Published,
}

impl Publication {
    pub const ALL: [Self; 3] = [Self::Draft, Self::Scheduled, Self::Published];

    /// The posts in this state.
    pub fn condition(self) -> Condition {
        match self {
            Self::Draft => Article::status.eq(ArticleStatus::Draft),
            Self::Scheduled => {
                Article::status.eq(ArticleStatus::Published)
                    & (Article::published_at.is_null() | Article::published_at.gt(laravel::now()))
            }
            Self::Published => Article::live(),
        }
    }

    pub const fn label(self) -> &'static str {
        match self {
            Self::Draft => "Draf",
            Self::Scheduled => "Terjadwal",
            Self::Published => "Terbit",
        }
    }
}

#[factory(Article)]
pub struct ArticleFactory;

impl ArticleFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Article> {
        create!(Article {
            category: NewsCategory::factory(),
            title: fake.sentence(),
            slug: fake.unique().slug(),
            excerpt: fake.sentence(),
            body: format!("<p>{}</p>", fake.paragraph()),
            status: ArticleStatus::Published,
            published_at: fake.past(30.days()),
        })
    }

    pub fn draft(self) -> Self {
        self.state(|article, _| article.status(ArticleStatus::Draft).published_at(None::<Timestamp>))
    }

    pub fn scheduled(self) -> Self {
        self.state(|article, fake| article.published_at(fake.future(1.week())))
    }
}
