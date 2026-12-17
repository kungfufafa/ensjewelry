use laravel::auth::Auth;
use laravel::db;
use laravel::model::update;
use laravel::prelude::*;
use laravel::time::civil::Date;
use laravel::validation::invalid;

use super::seasons::{self, manager};
use crate::models::{ScheduleStatus, SeasonTheme, User, jakarta_today, short_date};

#[laravel::input]
#[validate(authenticated)]
pub struct ScheduleForm {
    #[validate(required.message("Pilih tanggal mulai."), label = "tanggal mulai")]
    starts_on: Date,
    #[validate(
        required.message("Pilih tanggal selesai."),
        after_or_equal(starts_on).message("Tanggal selesai tidak boleh sebelum tanggal mulai."),
        label = "tanggal selesai"
    )]
    ends_on: Date,
}

/// Sets when a theme runs, replacing its earlier window.
pub async fn update(
    auth: Auth<User>,
    mut season_theme: SeasonTheme,
    Valid(input): Valid<ScheduleForm>,
) -> laravel::Result<Redirect> {
    manager(&auth).await?;
    let today = jakarta_today();

    if input.ends_on < today {
        invalid!(ends_on => "Tanggal selesai sudah lewat. Pilih hari ini atau sesudahnya.");
    }

    let season_theme = db::transaction(async |_| {
        // Windows that have ended no longer show anywhere, so only the ones still ahead can clash.
        let clash = SeasonTheme::query()
            .filter(SeasonTheme::id.ne(season_theme.id))
            .filter(SeasonTheme::ends_on.ge(today))
            .filter(SeasonTheme::starts_on.le(input.ends_on))
            .filter(SeasonTheme::ends_on.ge(input.starts_on))
            .first()
            .await?;
        if let Some((other, (starts_on, ends_on))) =
            clash.and_then(|other| other.window().map(|window| (other, window)))
        {
            invalid!(starts_on => format!(
                "Bentrok dengan jadwal {} ({} – {}). Satu waktu hanya bisa satu tema.",
                other.name,
                short_date(starts_on),
                short_date(ends_on),
            ));
        }

        update!(season_theme {
            starts_on: Some(input.starts_on),
            ends_on: Some(input.ends_on),
        })
        .await?;

        Ok(season_theme)
    })
    .await?;

    let name = &season_theme.name;
    let status = if season_theme.status(today) == Some(ScheduleStatus::Live) {
        format!("Tema {name} tayang di situs sampai {}.", short_date(input.ends_on))
    } else {
        format!(
            "Tema {name} dijadwalkan {} – {}.",
            short_date(input.starts_on),
            short_date(input.ends_on)
        )
    };

    Ok(Redirect::route(seasons::index, ()).with("status", status))
}

/// Takes a theme off the site now, or calls off one that has not started. The theme itself stays.
pub async fn destroy(auth: Auth<User>, mut season_theme: SeasonTheme) -> laravel::Result<Redirect> {
    manager(&auth).await?;

    let Some(status) = season_theme.status(jakarta_today()) else {
        return Ok(Redirect::route(seasons::index, ()));
    };
    update!(season_theme {
        starts_on: None::<Date>,
        ends_on: None::<Date>,
    })
    .await?;

    let name = &season_theme.name;
    let status = if status == ScheduleStatus::Live {
        format!("Tema {name} dihentikan. Situs kembali ke tampilan biasa.")
    } else {
        format!("Jadwal tema {name} dihapus.")
    };

    Ok(Redirect::route(seasons::index, ()).with("status", status))
}
