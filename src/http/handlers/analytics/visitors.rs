use laravel::inertia::{self, Page};
use laravel::prelude::*;

use super::report_page;
use crate::analytics::reports::{FilterQuery, ReportFilters, visitors};
use crate::models::AnalyticsVisitor;

pub async fn index(Query(query): Query<FilterQuery>) -> laravel::Result<Page> {
    let filters = ReportFilters::from_query(&query)?;
    let list = filters.clone();

    Ok(report_page("analytics/Visitors", &filters).with(
        "visitors",
        inertia::defer(move || async move { visitors::list(&list).await })
            .group("visitors")
            .rescue(),
    ))
}

pub async fn show(visitor: AnalyticsVisitor) -> laravel::Result<Page> {
    let stats = visitors::stats(&visitor).await?;
    let (for_sessions, for_journey) = (visitor.clone(), visitor.clone());

    Ok(
        inertia::render("analytics/VisitorShow", inertia::props! { visitor, stats })
            .with(
                "sessions",
                inertia::defer(move || async move { visitors::sessions(&for_sessions).await })
                    .group("journey")
                    .rescue(),
            )
            .with(
                "journey",
                inertia::defer(move || async move { visitors::journey(&for_journey).await })
                    .group("journey")
                    .rescue(),
            ),
    )
}
