use std::collections::HashMap;

use laravel::auth::Auth;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::time::civil::Date;
use laravel::validation::invalid;
use serde::Serialize;

use crate::models::{
    Article, ArticleStatus, Permission, Publication, ScheduleStatus, SeasonLook, SeasonTheme, User, jakarta_today,
};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ThemeRow {
    id: i64,
    look: SeasonLook,
    look_label: &'static str,
    name: String,
    banner_text: Option<String>,
    banner_article_id: Option<i64>,
    banner_article_title: Option<String>,
    banner_article_status: Option<&'static str>,
    schedule: Option<ScheduleRow>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScheduleRow {
    starts_on: Date,
    ends_on: Date,
    status: ScheduleStatus,
}

impl ThemeRow {
    fn new(theme: SeasonTheme, today: Date, linked_articles: &HashMap<i64, (String, Publication)>) -> Self {
        let schedule = theme
            .window()
            .zip(theme.status(today))
            .map(|((starts_on, ends_on), status)| ScheduleRow {
                starts_on,
                ends_on,
                status,
            });
        let linked = theme.banner_article_id.and_then(|id| linked_articles.get(&id));

        Self {
            id: theme.id,
            look: theme.look,
            look_label: theme.look.label(),
            name: theme.name,
            banner_text: theme.banner_text,
            banner_article_id: theme.banner_article_id,
            banner_article_title: linked.map(|(title, _)| title.clone()),
            banner_article_status: linked.map(|(_, publication)| match publication {
                Publication::Published => "live",
                Publication::Scheduled => "scheduled",
                Publication::Draft => "draft",
            }),
            schedule,
        }
    }

    /// What is on the site first, then what is booked in the order it starts, then the rest as they were added.
    fn listing_order(&self) -> (u8, Option<Date>, i64) {
        match &self.schedule {
            Some(schedule) if schedule.status == ScheduleStatus::Live => (0, Some(schedule.starts_on), self.id),
            Some(schedule) if schedule.status == ScheduleStatus::Scheduled => (1, Some(schedule.starts_on), self.id),
            _ => (2, None, self.id),
        }
    }
}

#[derive(Serialize)]
pub struct LookChoice {
    key: SeasonLook,
    label: &'static str,
}

/// A news post a banner may link to.
#[derive(Serialize)]
pub struct ArticleChoice {
    id: i64,
    title: String,
}

/// How many of the newest posts the banner's list offers; a promotion's post is a recent one.
const ARTICLE_CHOICES: u64 = 50;

/// The signed-in user when they may run themes; 403 otherwise (the route middleware checks too).
pub(crate) async fn manager(auth: &Auth<User>) -> laravel::Result<User> {
    auth.user()
        .await?
        .filter(|user| user.can_access(Permission::SeasonsManage))
        .ok_or_else(|| laravel::abort(403))
}

pub async fn index(auth: Auth<User>) -> laravel::Result<Page> {
    manager(&auth).await?;

    let today = jakarta_today();
    let stored = SeasonTheme::query().get().await?;
    let linked_ids: Vec<i64> = stored.iter().filter_map(|theme| theme.banner_article_id).collect();
    let mut linked_articles = HashMap::new();
    if !linked_ids.is_empty() {
        for article in Article::query().filter(Article::id.is_in(linked_ids)).get().await? {
            let publication = article.publication();
            linked_articles.insert(article.id, (article.title, publication));
        }
    }
    let mut themes: Vec<ThemeRow> = stored
        .into_iter()
        .map(|theme| ThemeRow::new(theme, today, &linked_articles))
        .collect();
    themes.sort_by_key(ThemeRow::listing_order);
    let looks: Vec<LookChoice> = SeasonLook::ALL
        .into_iter()
        .map(|look| LookChoice {
            key: look,
            label: look.label(),
        })
        .collect();

    // Posts set to publish later are offered too: a banner links to one from the moment it is out.
    let articles: Vec<ArticleChoice> = Article::query()
        .filter(Article::status.eq(ArticleStatus::Published))
        .order_by(Article::published_at.desc())
        .order_by(Article::id.desc())
        .limit(ARTICLE_CHOICES)
        .get()
        .await?
        .into_iter()
        .map(|article| ArticleChoice {
            id: article.id,
            title: article.title,
        })
        .collect();

    Ok(inertia::render(
        "seasons/Index",
        props! { themes, looks, articles, today => today.to_string() },
    ))
}

#[laravel::input]
#[validate(authenticated)]
pub struct ThemeForm {
    #[validate(
        required.message("Masukkan nama momen."),
        max_length(32).message("Nama maksimal :max karakter."),
        label = "nama"
    )]
    name: String,
    #[validate(required.message("Pilih nuansa."), label = "nuansa")]
    look: SeasonLook,
    #[validate(max_length(70).message("Teks banner maksimal :max karakter."), label = "teks banner")]
    banner_text: Option<String>,
    #[validate(exists(Article::id).message("Berita ini sudah tidak ada."), label = "berita")]
    banner_article_id: Option<i64>,
}

impl ThemeForm {
    /// A link needs a line to carry it: without the banner's text its post is dropped, and drafts are rejected.
    async fn validated_banner_article_id(&self) -> laravel::Result<Option<i64>> {
        let Some(id) = self.banner_text.as_ref().and(self.banner_article_id) else {
            return Ok(None);
        };
        let Some(article) = Article::find(id).await? else {
            invalid!(banner_article_id => "Berita ini sudah tidak ada.");
        };
        if article.status != ArticleStatus::Published {
            invalid!(banner_article_id => "Pilih berita yang sudah terbit atau terjadwal.");
        }

        Ok(Some(id))
    }
}

pub async fn store(auth: Auth<User>, Valid(input): Valid<ThemeForm>) -> laravel::Result<Redirect> {
    manager(&auth).await?;
    let banner_article_id = input.validated_banner_article_id().await?;

    let theme = create!(SeasonTheme {
        look: input.look,
        name: &input.name,
        banner_text: input.banner_text.clone(),
        banner_article_id: banner_article_id,
    })
    .await?;

    Ok(Redirect::route(index, ()).with(
        "status",
        format!("Tema {} ditambahkan. Jadwalkan supaya tayang.", theme.name),
    ))
}

pub async fn update(
    auth: Auth<User>,
    mut season_theme: SeasonTheme,
    Valid(input): Valid<ThemeForm>,
) -> laravel::Result<Redirect> {
    manager(&auth).await?;
    let banner_article_id = input.validated_banner_article_id().await?;

    update!(season_theme {
        look: input.look,
        name: &input.name,
        banner_text: input.banner_text.clone(),
        banner_article_id: banner_article_id,
    })
    .await?;

    let status = if season_theme.status(jakarta_today()) == Some(ScheduleStatus::Live) {
        format!("Tema {} disimpan dan langsung tampil di situs.", season_theme.name)
    } else {
        format!("Tema {} disimpan.", season_theme.name)
    };

    Ok(Redirect::route(index, ()).with("status", status))
}

pub async fn destroy(auth: Auth<User>, season_theme: SeasonTheme) -> laravel::Result<Redirect> {
    manager(&auth).await?;
    let name = season_theme.name.clone();
    let was_live = season_theme.status(jakarta_today()) == Some(ScheduleStatus::Live);

    season_theme.delete().await?;

    let status = if was_live {
        format!("Tema {name} dihapus. Situs kembali ke tampilan biasa.")
    } else {
        format!("Tema {name} dihapus.")
    };

    Ok(Redirect::route(index, ()).with("status", status))
}
