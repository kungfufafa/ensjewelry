use laravel::inertia::Page;
use laravel::prelude::*;

use super::{block, report_page};
use crate::analytics::reports::{FilterQuery, ReportFilters, conversions};

pub async fn index(Query(query): Query<FilterQuery>) -> laravel::Result<Page> {
    let filters = ReportFilters::from_query(&query)?;

    Ok(report_page("analytics/Conversions", &filters)
        .with(
            "goals",
            block(&filters, "conversions.goals", |f| async move {
                conversions::goals(&f).await
            })
            .group("goals"),
        )
        .with(
            "conversionTrend",
            block(&filters, "conversions.trend", |f| async move {
                conversions::conversion_trend(&f).await
            })
            .group("goals"),
        )
        .with(
            "funnel",
            block(&filters, "conversions.funnel", |f| async move {
                conversions::funnel(&f).await
            })
            .group("funnel"),
        )
        .with(
            "breakdowns",
            block(&filters, "conversions.breakdowns", |f| async move {
                conversions::breakdowns(&f).await
            })
            .group("breakdowns"),
        ))
}
