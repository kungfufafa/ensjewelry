use laravel::inertia::Page;
use laravel::prelude::*;

use super::{block, report_page};
use crate::analytics::reports::{FilterQuery, ReportFilters, behavior, stats};

const TOP_ROWS: usize = 10;

#[laravel::auth::page(home)]
pub async fn index(Query(query): Query<FilterQuery>) -> laravel::Result<Page> {
    let filters = ReportFilters::from_query(&query)?;

    Ok(report_page("analytics/Overview", &filters)
        .with(
            "kpis",
            block(&filters, "overview.kpis", |f| async move { stats::kpis(&f).await }).group("kpis"),
        )
        .with(
            "trend",
            block(&filters, "overview.trend", |f| async move { stats::trend(&f).await }).group("trend"),
        )
        .with(
            "channels",
            block(&filters, "overview.channels", |f| async move {
                stats::breakdown(&f, "channel").await
            })
            .group("breakdown"),
        )
        .with(
            "topPages",
            block(&filters, "overview.pages", |f| async move {
                let mut pages = behavior::pages(&f).await?;
                pages.truncate(TOP_ROWS);
                Ok(pages)
            })
            .group("breakdown"),
        )
        .with(
            "devices",
            block(&filters, "overview.devices", |f| async move {
                stats::breakdown(&f, "device").await
            })
            .group("breakdown"),
        )
        .with(
            "newVsReturning",
            block(&filters, "overview.loyalty", |f| async move {
                stats::new_vs_returning(&f).await
            })
            .group("breakdown"),
        ))
}
