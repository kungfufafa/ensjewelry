use laravel::auth::Auth;
use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::invalid;
use serde::Serialize;

use super::articles::editor;
use crate::http::site_origin;
use crate::models::{Article, NewsCategory, NewsCategoryRedirect, User};
use crate::news::slug::{self, SlugFormat};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CategoryRow {
    id: i64,
    name: String,
    slug: String,
    description: Option<String>,
    /// What the landing page says when no description is set.
    page_description: String,
    path: String,
    article_count: u64,
    updated_at: Timestamp,
}

pub async fn index(auth: Auth<User>) -> laravel::Result<Page> {
    editor(&auth).await?;

    let categories: Vec<CategoryRow> = NewsCategory::query()
        .with_count(NewsCategory::articles)
        .order_by(NewsCategory::position)
        .order_by(NewsCategory::id)
        .get()
        .await?
        .into_iter()
        .map(|category| CategoryRow {
            page_description: category.page_description(),
            path: category.path(),
            article_count: category.articles.count(),
            updated_at: category.updated_at,
            id: category.id,
            name: category.name,
            slug: category.slug,
            description: category.description,
        })
        .collect();

    Ok(inertia::render(
        "articles/Categories",
        props! { categories, site => site_origin() },
    ))
}

#[laravel::input]
#[validate(authenticated)]
pub struct CategoryForm {
    #[validate(
        required.message("Masukkan nama kategori."),
        max_length(60).message("Nama maksimal :max karakter."),
        label = "nama"
    )]
    name: String,
    #[transform(lowercase)]
    #[validate(bail, max_length(80).message("Slug maksimal :max karakter."), SlugFormat, label = "slug")]
    slug: Option<String>,
    #[validate(max_length(160).message("Deskripsi maksimal :max karakter."), label = "deskripsi")]
    description: Option<String>,
}

impl CategoryForm {
    /// The slug to save: the one typed, or one made from the name. Either must not be another category's.
    async fn slug(&self, current: Option<i64>) -> laravel::Result<String> {
        let name = self.name.as_str();
        let taken = match current {
            Some(id) => {
                db::query!("SELECT 1 FROM news_categories WHERE LOWER(name) = LOWER({name}) AND id != {id} LIMIT 1")
                    .scalar::<i64>()
                    .await?
                    .is_some()
            }
            None => db::query!("SELECT 1 FROM news_categories WHERE LOWER(name) = LOWER({name}) LIMIT 1")
                .scalar::<i64>()
                .await?
                .is_some(),
        };
        if taken {
            invalid!(name => "Nama ini sudah dipakai kategori lain.");
        }

        if let Some(slug) = &self.slug {
            if slug_taken(slug, current).await? {
                invalid!(slug => "Slug ini sudah dipakai kategori lain.");
            }
            return Ok(slug.clone());
        }

        let base = slug::from_text(&self.name, NewsCategory::SLUG_MAX, "kategori");
        let mut candidate = base.clone();
        let mut number = 2;
        while slug_taken(&candidate, current).await? {
            candidate = format!("{base}-{number}");
            number += 1;
        }

        Ok(candidate)
    }
}

pub async fn store(auth: Auth<User>, Valid(input): Valid<CategoryForm>) -> laravel::Result<Redirect> {
    editor(&auth).await?;

    let category = db::transaction(async |_| {
        let slug = input.slug(None).await?;
        let last = NewsCategory::query().max(NewsCategory::position).await?;

        let category = create!(NewsCategory {
            name: &input.name,
            slug: &slug,
            description: input.description.clone(),
            position: last.unwrap_or(0) + 1,
        })
        .await?;
        // A new category may take an address another one left; the address now belongs to it.
        forget_redirect(&slug).await?;

        Ok(category)
    })
    .await?;

    Ok(Redirect::route(index, ()).with("status", format!("Kategori \"{}\" ditambahkan.", category.name)))
}

pub async fn update(
    auth: Auth<User>,
    mut category: NewsCategory,
    Valid(input): Valid<CategoryForm>,
) -> laravel::Result<Redirect> {
    editor(&auth).await?;
    let old_slug = category.slug.clone();

    let name = db::transaction(async |_| {
        let slug = input.slug(Some(category.id)).await?;

        update!(category {
            name: &input.name,
            slug: &slug,
            description: input.description.clone(),
        })
        .await?;

        if old_slug != slug {
            forget_redirect(&slug).await?;
            create!(NewsCategoryRedirect {
                slug: &old_slug,
                category_id: category.id,
            })
            .await?;
        }

        Ok(category.name)
    })
    .await?;

    Ok(Redirect::route(index, ()).with("status", format!("Kategori \"{name}\" tersimpan.")))
}

pub async fn destroy(auth: Auth<User>, category: NewsCategory) -> laravel::Result<Redirect> {
    editor(&auth).await?;
    let id = category.id;
    let name = category.name.clone();

    db::transaction(async |_| {
        // Every post keeps a category, so the posts move first; deleting them along with it would be a surprise.
        let posts = Article::query().filter(Article::category_id.eq(id)).count().await?;
        if posts > 0 {
            invalid!(category => format!(
                "Masih ada {posts} berita di kategori ini. Pindahkan beritanya ke kategori lain dulu."
            ));
        }
        if NewsCategory::query().count().await? <= 1 {
            invalid!(category => "Minimal harus ada satu kategori.");
        }

        NewsCategory::destroy([id]).await?;

        Ok(())
    })
    .await?;

    Ok(Redirect::route(index, ()).with("status", format!("Kategori \"{name}\" dihapus.")))
}

async fn slug_taken(slug: &str, except: Option<i64>) -> laravel::Result<bool> {
    NewsCategory::query()
        .filter(NewsCategory::slug.eq(slug))
        .filter(except.map(|id| NewsCategory::id.ne(id)))
        .exists()
        .await
}

async fn forget_redirect(slug: &str) -> laravel::Result<()> {
    NewsCategoryRedirect::query()
        .filter(NewsCategoryRedirect::slug.eq(slug))
        .delete()
        .await?;

    Ok(())
}
