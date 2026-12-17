use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::time::civil::Date;
use serde::{Deserialize, Serialize};

/// A look drawn for the home page: a palette and one quiet effect over the hero, in resources/js/seasons/<key>.tsx.
/// A theme wears one, so a look is only removed along with a migration that moves its themes to another.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum SeasonLook {
    Kilau,
    Natal,
    TahunBaru,
    Imlek,
    Lebaran,
    Valentine,
}

impl SeasonLook {
    /// In the order the dashboard offers them: the one that suits any day, then the holidays as they come round
    /// from December.
    pub const ALL: [Self; 6] = [
        Self::Kilau,
        Self::Natal,
        Self::TahunBaru,
        Self::Imlek,
        Self::Valentine,
        Self::Lebaran,
    ];

    pub const fn label(self) -> &'static str {
        match self {
            Self::Kilau => "Kilau",
            Self::Natal => "Natal",
            Self::TahunBaru => "Tahun Baru",
            Self::Imlek => "Imlek",
            Self::Lebaran => "Lebaran",
            Self::Valentine => "Valentine",
        }
    }
}

/// A moment the home page dresses up for: its name, the look it wears, an optional line to announce, and when it
/// runs. It runs from the start of `starts_on` to the end of `ends_on`, both days in Asia/Jakarta, and no two
/// themes run at once.
#[model]
#[serde(rename_all = "camelCase")]
pub struct SeasonTheme {
    pub id: i64,
    pub look: SeasonLook,
    pub name: String,
    /// One line above the menu while the theme runs, when there is something to announce.
    pub banner_text: Option<String>,
    /// The news post the banner links to: the promotion's own page. Without one it offers a WhatsApp chat.
    pub banner_article_id: Option<i64>,
    pub starts_on: Option<Date>,
    pub ends_on: Option<Date>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl SeasonTheme {
    /// The theme on the site on `day`, if one is scheduled.
    pub async fn live_on(day: Date) -> laravel::Result<Option<Self>> {
        Self::query()
            .filter(Self::starts_on.le(day))
            .filter(Self::ends_on.ge(day))
            .order_by(Self::starts_on.desc())
            .order_by(Self::id)
            .first()
            .await
    }

    pub fn window(&self) -> Option<(Date, Date)> {
        self.starts_on.zip(self.ends_on)
    }

    pub fn status(&self, today: Date) -> Option<ScheduleStatus> {
        let (starts_on, ends_on) = self.window()?;

        Some(if ends_on < today {
            ScheduleStatus::Ended
        } else if starts_on > today {
            ScheduleStatus::Scheduled
        } else {
            ScheduleStatus::Live
        })
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ScheduleStatus {
    Live,
    Scheduled,
    Ended,
}

#[factory(SeasonTheme)]
pub struct SeasonThemeFactory;

impl SeasonThemeFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<SeasonTheme> {
        create!(SeasonTheme {
            look: SeasonLook::Kilau,
            name: fake.words(2),
        })
    }
}

/// Today in the showrooms' timezone: themes start and end on Jakarta days.
pub fn jakarta_today() -> Date {
    let now = laravel::now();

    now.in_tz("Asia/Jakarta").unwrap_or(now).date()
}

/// "26 Des 2026", as the dashboard's messages write a day.
pub fn short_date(date: Date) -> String {
    const MONTHS: [&str; 12] = [
        "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
    ];
    let month = MONTHS[usize::try_from(date.month() - 1).unwrap_or_default()];

    format!("{} {month} {}", date.day(), date.year())
}
