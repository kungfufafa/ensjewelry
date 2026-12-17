use std::collections::HashMap;

use laravel::auth::Auth;
use laravel::db::{self, Order};
use laravel::http::UploadedFile;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::invalid;
use serde::{Deserialize, Serialize};

use crate::http::site_origin;
use crate::models::{Article, ArticleStatus, NewsCategory, Permission, Publication, User};
use crate::news::slug::{self, SlugFormat};
use crate::news::{self, body, images};

const PER_PAGE: u64 = 20;
const SLUG_MAX: usize = 80;

/// The signed-in user when they may manage news; 403 otherwise (the route middleware checks too).
pub(crate) async fn editor(auth: &Auth<User>) -> laravel::Result<User> {
    auth.user()
        .await?
        .filter(|user| user.can_access(Permission::NewsManage))
        .ok_or_else(|| laravel::abort(403))
}

#[laravel::query]
#[derive(Serialize)]
pub struct ArticleFilters {
    #[validate(max_length(100))]
    search: Option<String>,
    status: Option<Publication>,
    category: Option<i64>,
    sort: Option<ArticleSort>,
    dir: Option<SortDirection>,
}

/// The columns the post list sorts by; the last change comes first until the editor picks another.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum ArticleSort {
    Title,
    PublishedAt,
    UpdatedAt,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum SortDirection {
    Asc,
    Desc,
}

impl ArticleFilters {
    fn order(&self) -> Order {
        let ascending = self.dir == Some(SortDirection::Asc);
        match (self.sort.unwrap_or(ArticleSort::UpdatedAt), ascending) {
            (ArticleSort::Title, true) => Article::title.asc(),
            (ArticleSort::Title, false) => Article::title.desc(),
            (ArticleSort::PublishedAt, true) => Article::published_at.asc(),
            (ArticleSort::PublishedAt, false) => Article::published_at.desc(),
            (ArticleSort::UpdatedAt, true) => Article::updated_at.asc(),
            (ArticleSort::UpdatedAt, false) => Article::updated_at.desc(),
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArticleRow {
    id: i64,
    title: String,
    url: String,
    preview_url: String,
    category: String,
    publication: Publication,
    publication_label: &'static str,
    published_at: Option<Timestamp>,
    updated_at: Timestamp,
    author: Option<String>,
    thumbnail: Option<String>,
}

#[derive(Serialize)]
pub struct StatusTab {
    value: Option<Publication>,
    label: &'static str,
    count: u64,
}

pub async fn index(auth: Auth<User>, Query(filters): Query<ArticleFilters>) -> laravel::Result<Page> {
    editor(&auth).await?;

    let page = Article::query()
        .with((Article::author, Article::category))
        .filter(filters.search.as_deref().map(|term| Article::title.contains(term)))
        .filter(filters.status.map(Publication::condition))
        .filter(filters.category.map(|id| Article::category_id.eq(id)))
        .order_by(filters.order())
        .order_by(Article::id.desc())
        .paginate(PER_PAGE)
        .await?
        .appends(&filters);

    let mut thumbnails = HashMap::new();
    for article in page.items() {
        if let Some(path) = &article.cover_image {
            thumbnails.insert(article.id, images::cover_urls(path).await?.1);
        }
    }
    let articles = page.map(|article| ArticleRow {
        thumbnail: thumbnails.get(&article.id).cloned(),
        url: article.path(),
        preview_url: article.preview_path(),
        category: article.category.name.clone(),
        publication: article.publication(),
        publication_label: article.publication().label(),
        author: article
            .author
            .try_loaded()
            .and_then(|author| author.as_ref().map(|author| author.name.clone())),
        id: article.id,
        title: article.title,
        published_at: article.published_at,
        updated_at: article.updated_at,
    });

    // The tabs count what the other filters leave, so each tab says how many rows it would show.
    let in_scope = || {
        Article::query()
            .filter(filters.search.as_deref().map(|term| Article::title.contains(term)))
            .filter(filters.category.map(|id| Article::category_id.eq(id)))
    };
    let mut tabs = vec![StatusTab {
        value: None,
        label: "Semua",
        count: in_scope().count().await?,
    }];
    for publication in Publication::ALL {
        tabs.push(StatusTab {
            value: Some(publication),
            label: publication.label(),
            count: in_scope().filter(publication.condition()).count().await?,
        });
    }

    let categories = category_choices().await?;

    Ok(inertia::render(
        "articles/Index",
        props! { articles, filters, tabs, categories },
    ))
}

pub async fn create(auth: Auth<User>) -> laravel::Result<Page> {
    editor(&auth).await?;

    Ok(inertia::render(
        "articles/Create",
        props! { categories => category_choices().await?, site => site_origin() },
    ))
}

#[laravel::input]
#[validate(authenticated)]
pub struct ArticleForm {
    #[validate(
        required.message("Masukkan judul."),
        max_length(150).message("Judul maksimal :max karakter."),
        label = "judul"
    )]
    title: String,
    #[transform(lowercase)]
    #[validate(bail, max_length(80).message("Slug maksimal :max karakter."), SlugFormat, label = "slug")]
    slug: Option<String>,
    #[validate(
        required.message("Pilih kategori."),
        exists(NewsCategory::id).message("Kategori ini sudah dihapus. Pilih kategori lain."),
        label = "kategori",
        invalid = "Pilih salah satu kategori."
    )]
    category_id: i64,
    #[validate(
        required.message("Tulis ringkasan singkat."),
        max_length(300).message("Ringkasan maksimal :max karakter."),
        label = "ringkasan"
    )]
    excerpt: String,
    #[validate(
        required.message("Tulis isi berita."),
        max_length(200_000).message("Isi berita terlalu panjang."),
        label = "isi"
    )]
    body: String,
    #[validate(
        image.message("Pilih foto JPG, PNG, atau WebP."),
        max_kilobytes(10240).message("Foto maksimal 10 MB."),
        label = "foto sampul"
    )]
    cover: Option<UploadedFile>,
    #[serde(default)]
    remove_cover: bool,
    #[validate(max_length(200).message("Teks alternatif maksimal :max karakter."), label = "teks alternatif")]
    cover_alt: Option<String>,
    #[validate(max_length(70).message("Judul SEO maksimal :max karakter."), label = "judul SEO")]
    meta_title: Option<String>,
    #[validate(max_length(160).message("Deskripsi SEO maksimal :max karakter."), label = "deskripsi SEO")]
    meta_description: Option<String>,
    #[validate(
        required.message("Pilih status."),
        label = "status",
        invalid = "Pilih Draf atau Terbit."
    )]
    status: ArticleStatus,
    #[validate(label = "waktu terbit")]
    published_at: Option<Timestamp>,
}

/// What the handler works out from the form before writing it.
struct Prepared {
    body: String,
    published_at: Option<Timestamp>,
}

impl ArticleForm {
    fn prepare(&self) -> laravel::Result<Prepared> {
        let body = body::clean(&self.body);
        if body::is_blank(&body) {
            invalid!(body => "Tulis isi berita.");
        }

        // A draft has no time: the form hides the field for it, so a time kept from an earlier schedule would come
        // back unseen and date the post in the past once it is published.
        let published_at = match self.status {
            ArticleStatus::Published => Some(self.published_at.unwrap_or_else(|| laravel::now().timestamp())),
            ArticleStatus::Draft => None,
        };

        Ok(Prepared { body, published_at })
    }
}

pub async fn store(auth: Auth<User>, Valid(input): Valid<ArticleForm>) -> laravel::Result<Redirect> {
    let me = editor(&auth).await?;
    let prepared = input.prepare()?;
    let uploaded_cover = match &input.cover {
        Some(file) => Some(images::store_cover(file, "cover").await?),
        None => None,
    };

    let result = db::transaction(async |_| {
        let current_id = None;
        let slug = match &input.slug {
            Some(slug) => {
                if slug_taken(slug, current_id).await? {
                    invalid!(slug => "Slug ini sudah dipakai berita lain.");
                }
                slug.clone()
            }
            None => unique_slug(&input.title, current_id).await?,
        };

        create!(Article {
            title: &input.title,
            slug: &slug,
            category_id: input.category_id,
            excerpt: &input.excerpt,
            body: &prepared.body,
            cover_image: uploaded_cover.clone(),
            cover_alt: input.cover_alt.clone(),
            meta_title: input.meta_title.clone(),
            meta_description: input.meta_description.clone(),
            status: input.status,
            published_at: prepared.published_at,
            author_id: me.id,
        })
        .await
    })
    .await;

    let article = match result {
        Ok(article) => article,
        Err(error) => {
            if let Some(cover) = uploaded_cover {
                let _ = images::delete_cover(&cover).await;
            }
            return Err(error);
        }
    };

    Ok(redirect!(edit, &article).with("status", saved_message(&article)?))
}

pub async fn edit(auth: Auth<User>, article: Article) -> laravel::Result<Page> {
    editor(&auth).await?;
    let article = ArticleDraft::from_article(&article).await?;

    Ok(inertia::render(
        "articles/Edit",
        props! { article, categories => category_choices().await?, site => site_origin() },
    ))
}

pub async fn update(
    auth: Auth<User>,
    mut article: Article,
    Valid(input): Valid<ArticleForm>,
) -> laravel::Result<Redirect> {
    editor(&auth).await?;
    let prepared = input.prepare()?;
    let old_cover = article.cover_image.clone();
    let uploaded_cover = match &input.cover {
        Some(file) => Some(images::store_cover(file, "cover").await?),
        None => None,
    };
    let cover = match (&uploaded_cover, input.remove_cover) {
        (Some(path), _) => Some(path.clone()),
        (None, true) => None,
        (None, false) => old_cover.clone(),
    };

    let result = db::transaction(async |_| {
        let current_id = Some(article.id);
        let slug = match &input.slug {
            Some(slug) => {
                if slug_taken(slug, current_id).await? {
                    invalid!(slug => "Slug ini sudah dipakai berita lain.");
                }
                slug.clone()
            }
            None => unique_slug(&input.title, current_id).await?,
        };

        update!(article {
            title: &input.title,
            slug: &slug,
            category_id: input.category_id,
            excerpt: &input.excerpt,
            body: &prepared.body,
            cover_image: cover.clone(),
            cover_alt: input.cover_alt.clone(),
            meta_title: input.meta_title.clone(),
            meta_description: input.meta_description.clone(),
            status: input.status,
            published_at: prepared.published_at,
        })
        .await?;

        Ok(article)
    })
    .await;

    let article = match result {
        Ok(article) => article,
        Err(error) => {
            if let Some(uploaded) = uploaded_cover {
                let _ = images::delete_cover(&uploaded).await;
            }
            return Err(error);
        }
    };

    if let Some(old) = old_cover.filter(|old| cover.as_ref() != Some(old)) {
        images::delete_cover(&old).await?;
    }

    Ok(redirect!(edit, &article).with("status", saved_message(&article)?))
}

pub async fn destroy(auth: Auth<User>, article: Article, request: Request) -> laravel::Result<Redirect> {
    editor(&auth).await?;
    let from_list = request.header("referer").is_some_and(is_post_list);
    let title = article.title.clone();
    let cover = article.cover_image.clone();

    article.delete().await?;
    if let Some(cover) = cover {
        images::delete_cover(&cover).await?;
    }

    // From the list the editor stays on the page and filters they were on; the edit page they may have come from is gone.
    let redirect = if from_list {
        Redirect::back()
    } else {
        Redirect::route(index, ())
    };
    Ok(redirect.with("status", format!("Berita \"{title}\" dihapus.")))
}

/// Whether a URL is the dashboard's post list, with or without filters.
fn is_post_list(url: &str) -> bool {
    let path = url
        .split_once("://")
        .and_then(|(_, rest)| rest.find('/').map(|slash| &rest[slash..]))
        .unwrap_or(url);
    path.split(['?', '#']).next() == Some("/articles")
}

/// The edit form's starting values.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArticleDraft {
    id: i64,
    title: String,
    slug: String,
    category_id: i64,
    excerpt: String,
    body: String,
    cover_url: Option<String>,
    cover_alt: Option<String>,
    meta_title: Option<String>,
    meta_description: Option<String>,
    status: ArticleStatus,
    published_at: Option<Timestamp>,
    publication: Publication,
    publication_label: &'static str,
    url: String,
    preview_url: String,
    updated_at: Timestamp,
}

impl ArticleDraft {
    async fn from_article(article: &Article) -> laravel::Result<Self> {
        let cover_url = match &article.cover_image {
            Some(path) => Some(images::cover_urls(path).await?.0),
            None => None,
        };

        Ok(Self {
            id: article.id,
            title: article.title.clone(),
            slug: article.slug.clone(),
            category_id: article.category_id,
            excerpt: article.excerpt.clone(),
            body: article.body.clone(),
            cover_url,
            cover_alt: article.cover_alt.clone(),
            meta_title: article.meta_title.clone(),
            meta_description: article.meta_description.clone(),
            status: article.status,
            published_at: article.published_at,
            publication: article.publication(),
            publication_label: article.publication().label(),
            url: article.path(),
            preview_url: article.preview_path(),
            updated_at: article.updated_at,
        })
    }
}

#[derive(Serialize)]
pub struct CategoryChoice {
    value: i64,
    label: String,
}

async fn category_choices() -> laravel::Result<Vec<CategoryChoice>> {
    Ok(NewsCategory::in_order()
        .await?
        .into_iter()
        .map(|category| CategoryChoice {
            value: category.id,
            label: category.name,
        })
        .collect())
}

fn saved_message(article: &Article) -> laravel::Result<String> {
    Ok(match article.publication() {
        Publication::Draft => format!("Draf \"{}\" tersimpan. Belum tampil di situs.", article.title),
        Publication::Scheduled => format!(
            "\"{}\" dijadwalkan tampil {}.",
            article.title,
            article
                .published_at
                .map(news::long_date_time)
                .transpose()?
                .unwrap_or_default(),
        ),
        Publication::Published => format!("\"{}\" sudah tampil di situs.", article.title),
    })
}

async fn slug_taken(slug: &str, except: Option<i64>) -> laravel::Result<bool> {
    Article::query()
        .filter(Article::slug.eq(slug))
        .filter(except.map(|id| Article::id.ne(id)))
        .exists()
        .await
}

/// A slug from the title, cut at a word under the limit, with `-2`, `-3`... when another post has it.
async fn unique_slug(title: &str, except: Option<i64>) -> laravel::Result<String> {
    let base = slug::from_text(title, SLUG_MAX, "berita");

    let mut candidate = base.clone();
    let mut number = 2;
    while slug_taken(&candidate, except).await? {
        candidate = format!("{base}-{number}");
        number += 1;
    }

    Ok(candidate)
}
