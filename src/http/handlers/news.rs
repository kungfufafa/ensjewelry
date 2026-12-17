use laravel::head::schema::{Breadcrumbs, Thing};
use laravel::head::{self, Feed, Head, ImageType, Meta, OgImage, OgType, Robots};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::Serialize;
use serde_json::json;

use crate::http::handlers::{home, stores};
use crate::http::site_origin;
use crate::models::{Article, NewsCategory};
use crate::news::{self, body, images};

/// One post leads each page and twelve follow as cards, rows that come out even at three, two, or one across.
const PER_PAGE: u64 = 13;
const RELATED: u64 = 3;
pub const FEED_PATH: &str = "/berita/feed.xml";
pub const FEED_TITLE: &str = "Berita En's Collections";

pub const INDEX_TITLE: &str = "Berita, promo, dan acara";
pub const INDEX_DESCRIPTION: &str = "Kabar terbaru dari En's Collections: promo perhiasan dan cincin nikah, acara di \
                                     store Cirebon dan Bandung, dan koleksi baru.";

/// A post on the news index, a category page, the home page and under another post.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArticleCard {
    path: String,
    title: String,
    excerpt: String,
    category: CategoryLink,
    /// The day it went up in WIB, as `YYYY-MM-DD`.
    published_on: Option<String>,
    cover: Option<Cover>,
}

impl ArticleCard {
    /// Reads the post's category, so the query has to load `Article::category`.
    pub async fn from_article(article: &Article) -> laravel::Result<Self> {
        Ok(Self {
            path: article.path(),
            title: article.title.clone(),
            excerpt: article.excerpt.clone(),
            category: CategoryLink::from(&*article.category),
            published_on: published_on(article)?,
            cover: Cover::of(article).await?,
        })
    }
}

#[derive(Serialize)]
pub struct CategoryLink {
    slug: String,
    label: String,
    path: String,
}

impl From<&NewsCategory> for CategoryLink {
    fn from(category: &NewsCategory) -> Self {
        Self {
            slug: category.slug.clone(),
            label: category.name.clone(),
            path: category.path(),
        }
    }
}

#[derive(Serialize)]
pub struct Cover {
    src: String,
    small: String,
    alt: String,
    width: u32,
    height: u32,
}

impl Cover {
    async fn of(article: &Article) -> laravel::Result<Option<Self>> {
        let Some(path) = &article.cover_image else {
            return Ok(None);
        };
        let (src, small) = images::cover_urls(path).await?;

        Ok(Some(Self {
            src,
            small,
            alt: article.cover_alt.clone().unwrap_or_else(|| article.title.clone()),
            width: images::COVER_WIDTH,
            height: images::COVER_HEIGHT,
        }))
    }
}

/// One page of posts, newest first, with links to its neighbours.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Listing {
    articles: Vec<ArticleCard>,
    current_page: u64,
    last_page: u64,
    previous_path: Option<String>,
    next_path: Option<String>,
}

pub async fn index() -> laravel::Result<Page> {
    list(None).await
}

pub async fn show(article: Article) -> laravel::Result<Page> {
    if !article.is_live() {
        return Err(laravel::abort(404));
    }

    render(article, false).await
}

/// `/berita` and `/berita/kategori/{slug}`: the same page, all posts or one category's.
pub async fn list(category: Option<&NewsCategory>) -> laravel::Result<Page> {
    let page = Article::query()
        .with(Article::category)
        .filter(Article::live())
        .filter(category.map(|category| Article::category_id.eq(category.id)))
        .order_by(Article::published_at.desc())
        .order_by(Article::id.desc())
        .paginate(PER_PAGE)
        .await?;
    if page.current_page() > 1 && page.items().is_empty() {
        return Err(laravel::abort(404));
    }

    let mut articles = Vec::with_capacity(page.items().len());
    for article in page.items() {
        articles.push(ArticleCard::from_article(article).await?);
    }

    let path = category.map_or_else(|| Article::INDEX_PATH.to_owned(), NewsCategory::path);
    let page_path = |number: u64| match number {
        1 => path.clone(),
        _ => format!("{path}?page={number}"),
    };
    let current = page.current_page();
    let listing = Listing {
        previous_path: (current > 1).then(|| page_path(current - 1)),
        next_path: (current < page.last_page()).then(|| page_path(current + 1)),
        current_page: current,
        last_page: page.last_page(),
        articles,
    };

    head::merge(listing_head(category, &listing, &site_origin()));

    // Only categories with something to read, so no filter leads to an empty page; the one on screen stays.
    let categories: Vec<CategoryLink> = NewsCategory::query()
        .filter(
            NewsCategory::articles.exists_where(Article::live())
                | NewsCategory::id.eq(category.map_or(0, |category| category.id)),
        )
        .order_by(NewsCategory::position)
        .order_by(NewsCategory::id)
        .get()
        .await?
        .iter()
        .map(CategoryLink::from)
        .collect();
    let current = category.map(|category| category.slug.clone());
    let description = category.map_or_else(|| INDEX_DESCRIPTION.to_owned(), NewsCategory::page_description);

    Ok(inertia::render(
        "News",
        props! { listing, categories, current, description, stores => stores::cards() },
    ))
}

/// The post page itself; editors also see drafts here through `article_previews`.
pub async fn render(mut article: Article, preview: bool) -> laravel::Result<Page> {
    article.load(Article::category).await?;
    let origin = site_origin();
    let cover = Cover::of(&article).await?;
    head::merge(article_head(&article, cover.as_ref(), &origin));

    let related = related(&article).await?;
    let article = ArticleView {
        path: article.path(),
        excerpt: article.excerpt.clone(),
        body: body::clean(&article.body),
        reading_minutes: body::reading_minutes(&article.body),
        category: CategoryLink::from(&*article.category),
        published_at: article.published_at,
        published_on: published_on(&article)?,
        updated_on: news::local_date(article.updated_at)?.to_string(),
        title: article.title,
        cover,
    };

    Ok(inertia::render(
        "NewsArticle",
        props! { article, related, preview, stores => stores::cards() },
    ))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ArticleView {
    path: String,
    title: String,
    excerpt: String,
    /// Sanitized again on the way out, so a row edited outside the dashboard can't carry a script.
    body: String,
    reading_minutes: usize,
    category: CategoryLink,
    published_at: Option<Timestamp>,
    published_on: Option<String>,
    updated_on: String,
    cover: Option<Cover>,
}

/// The newest posts of the same category, topped up with the newest of the others.
async fn related(article: &Article) -> laravel::Result<Vec<ArticleCard>> {
    let mut posts = Article::query()
        .with(Article::category)
        .filter(Article::live() & Article::id.ne(article.id) & Article::category_id.eq(article.category_id))
        .order_by(Article::published_at.desc())
        .order_by(Article::id.desc())
        .limit(RELATED)
        .get()
        .await?;
    let missing = RELATED.saturating_sub(posts.len() as u64);
    if missing > 0 {
        posts.extend(
            Article::query()
                .with(Article::category)
                .filter(Article::live() & Article::id.ne(article.id) & Article::category_id.ne(article.category_id))
                .order_by(Article::published_at.desc())
                .order_by(Article::id.desc())
                .limit(missing)
                .get()
                .await?,
        );
    }

    let mut cards = Vec::with_capacity(posts.len());
    for post in &posts {
        cards.push(ArticleCard::from_article(post).await?);
    }

    Ok(cards)
}

fn published_on(article: &Article) -> laravel::Result<Option<String>> {
    article
        .published_at
        .map(|at| news::local_date(at).map(|date| date.to_string()))
        .transpose()
}

fn listing_head(category: Option<&NewsCategory>, listing: &Listing, origin: &str) -> Head {
    let name = laravel::config().app.name.clone();
    let index = format!("{origin}{}", Article::INDEX_PATH);
    let (title, description, path) = match category {
        Some(category) => (
            format!("{} · Berita", category.name),
            category.page_description(),
            category.path(),
        ),
        None => (
            INDEX_TITLE.to_owned(),
            INDEX_DESCRIPTION.to_owned(),
            Article::INDEX_PATH.to_owned(),
        ),
    };
    let page = match listing.current_page {
        1 => format!("{origin}{path}"),
        number => format!("{origin}{path}?page={number}"),
    };
    let title = match listing.current_page {
        1 => title,
        number => format!("{title} · Halaman {number}"),
    };
    let description = match listing.current_page {
        1 => description,
        number => format!("{description} · Halaman {number}"),
    };
    let offset = (listing.current_page - 1) * PER_PAGE;
    let items: Vec<_> = listing
        .articles
        .iter()
        .enumerate()
        .map(|(index, article)| {
            json!({
                "@type": "ListItem",
                "position": offset + (index as u64) + 1,
                "url": format!("{origin}{}", article.path),
                "name": article.title,
            })
        })
        .collect();

    let mut head = Head::new()
        .title(&title)
        .description(&description)
        .canonical_url(&page)
        .meta_tag(Meta::property("og:url", &page))
        .feed(Feed::rss(format!("{origin}{FEED_PATH}")).title(FEED_TITLE));
    if let Some(previous) = &listing.previous_path {
        head = head.prev_page(format!("{origin}{previous}"));
    }
    if let Some(next) = &listing.next_path {
        head = head.next_page(format!("{origin}{next}"));
    }
    // An empty news or category page offers no articles yet, so wait until its first live post to index it.
    if listing.articles.is_empty() {
        head = head.robots([Robots::NoIndex, Robots::Follow]);
    }

    let mut collection = Thing::new("CollectionPage")
        .set("@id", &page)
        .set("url", &page)
        .set("name", &title)
        .set("description", &description)
        .set("inLanguage", "id")
        .set("isPartOf", json!({ "@id": format!("{origin}/#website") }));
    if !items.is_empty() {
        collection = collection.set(
            "mainEntity",
            json!({
                "@type": "ItemList",
                "numberOfItems": items.len(),
                "itemListElement": items,
            }),
        );
    }

    let mut crumbs = Breadcrumbs::new()
        .item(&name, format!("{origin}/"))
        .item("Berita", &index);
    if let Some(category) = category {
        crumbs = crumbs.item(&category.name, format!("{origin}{}", category.path()));
    }

    head.schema(collection).schema(crumbs)
}

pub(crate) fn absolute_url(origin: &str, url: &str) -> String {
    if url.starts_with('/') {
        format!("{origin}{url}")
    } else {
        url.to_owned()
    }
}

pub(crate) fn effective_modified(article: &Article) -> Timestamp {
    article
        .published_at
        .map_or(article.updated_at, |published| article.updated_at.max(published))
}

fn article_head(article: &Article, cover: Option<&Cover>, origin: &str) -> Head {
    let name = laravel::config().app.name.clone();
    let page = format!("{origin}{}", article.path());
    let organization = home::organization(origin);
    let description = article
        .meta_description
        .clone()
        .unwrap_or_else(|| article.excerpt.limit(160));
    let modified_at = effective_modified(article);
    let words = body::word_count(&article.body);
    let minutes = body::reading_minutes(&article.body);

    let mut head = Head::new()
        .title(article.meta_title.as_deref().unwrap_or(&article.title))
        .description(&description)
        .canonical_url(&page)
        .meta_tag(Meta::property("og:url", &page))
        .og_type(OgType::Article)
        .meta_tag(Meta::property("article:section", &article.category.name))
        .meta_tag(Meta::property("article:modified_time", modified_at.to_string()))
        .feed(Feed::rss(format!("{origin}{FEED_PATH}")).title(FEED_TITLE));
    let mut schema = Thing::new("NewsArticle")
        .set("@id", format!("{page}#article"))
        .set("headline", &article.title)
        .set("description", &description)
        .set("url", &page)
        .set("mainEntityOfPage", &page)
        .set("inLanguage", "id")
        .set("articleSection", &article.category.name)
        .set("wordCount", words)
        .set("timeRequired", format!("PT{minutes}M"))
        .set("dateModified", modified_at.to_string())
        .set("author", organization.clone())
        .set("publisher", organization)
        .set("isPartOf", json!({ "@id": format!("{origin}/#website") }));

    if let Some(at) = article.published_at {
        head = head.meta_tag(Meta::property("article:published_time", at.to_string()));
        schema = schema.set("datePublished", at.to_string());
    }
    if let Some(cover) = cover {
        let image_url = absolute_url(origin, &cover.src);
        head = head.og_image(
            OgImage::new(&image_url)
                .alt(&cover.alt)
                .size(cover.width, cover.height)
                .mime(ImageType::Jpeg),
        );
        schema = schema.set("image", json!([image_url]));
    } else {
        schema = schema.set("image", json!([format!("{origin}/ens/share-card.jpg")]));
    }

    head.schema(schema).schema(
        Breadcrumbs::new()
            .item(&name, format!("{origin}/"))
            .item("Berita", format!("{origin}{}", Article::INDEX_PATH))
            .item(&article.title, &page),
    )
}
