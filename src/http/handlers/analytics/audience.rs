use laravel::inertia::Page;
use laravel::prelude::*;

use super::{block, report_page};
use crate::analytics::reports::{FilterQuery, ReportFilters, stats};

const TOP_ROWS: usize = 100;

pub async fn index(Query(query): Query<FilterQuery>) -> laravel::Result<Page> {
    let filters = ReportFilters::from_query(&query)?;
    let dimension = |name: &'static str, prop: &'static str, group: &'static str| {
        block(&filters, prop, move |f| async move {
            let mut rows = stats::breakdown(&f, name).await?;
            rows.truncate(TOP_ROWS);
            Ok(rows)
        })
        .group(group)
    };

    Ok(report_page("analytics/Audience", &filters)
        .with("countries", dimension("country", "audience.countries", "geo"))
        .with(
            "regions",
            block(&filters, "audience.regions", |f| async move {
                let mut rows = stats::regions(&f).await?;
                rows.truncate(TOP_ROWS);
                Ok(rows)
            })
            .group("geo"),
        )
        .with(
            "cities",
            block(&filters, "audience.cities", |f| async move {
                let mut rows = stats::cities(&f).await?;
                rows.truncate(TOP_ROWS);
                Ok(rows)
            })
            .group("geo"),
        )
        .with("devices", dimension("device", "audience.devices", "tech"))
        .with("browsers", dimension("browser", "audience.browsers", "tech"))
        .with("os", dimension("os", "audience.os", "tech"))
        .with("languages", dimension("language", "audience.languages", "tech"))
        .with(
            "heatmap",
            block(
                &filters,
                "audience.heatmap",
                |f| async move { stats::heatmap(&f).await },
            )
            .group("heatmap"),
        )
        .with(
            "newVsReturning",
            block(&filters, "audience.loyalty", |f| async move {
                stats::new_vs_returning(&f).await
            })
            .group("heatmap"),
        ))
}
