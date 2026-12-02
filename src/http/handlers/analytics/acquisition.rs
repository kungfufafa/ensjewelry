use laravel::inertia::Page;
use laravel::prelude::*;

use super::{block, report_page};
use crate::analytics::reports::{FilterQuery, ReportFilters, stats};

const TOP_ROWS: usize = 100;

pub async fn index(Query(query): Query<FilterQuery>) -> laravel::Result<Page> {
    let filters = ReportFilters::from_query(&query)?;

    Ok(report_page("analytics/Acquisition", &filters)
        .with(
            "channels",
            block(&filters, "acquisition.channels", |f| async move {
                stats::breakdown(&f, "channel").await
            })
            .group("channels"),
        )
        .with(
            "channelTrend",
            block(&filters, "acquisition.channel_trend", |f| async move {
                stats::channel_trend(&f).await
            })
            .group("channels"),
        )
        .with(
            "sources",
            block(&filters, "acquisition.sources", |f| async move {
                let mut rows = stats::sources(&f).await?;
                rows.truncate(TOP_ROWS);
                Ok(rows)
            })
            .group("sources"),
        )
        .with(
            "referrers",
            block(&filters, "acquisition.referrers", |f| async move {
                let mut rows = stats::breakdown(&f, "referrer").await?;
                rows.truncate(TOP_ROWS);
                Ok(rows)
            })
            .group("sources"),
        )
        .with(
            "campaigns",
            block(&filters, "acquisition.campaigns", |f| async move {
                let mut rows = stats::campaigns(&f).await?;
                rows.truncate(TOP_ROWS);
                Ok(rows)
            })
            .group("campaigns"),
        ))
}
