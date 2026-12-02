use laravel::inertia::Page;
use laravel::prelude::*;

use super::{block, report_page};
use crate::analytics::reports::{FilterQuery, ReportFilters, behavior, stats};

const TOP_ROWS: usize = 100;

pub async fn index(Query(query): Query<FilterQuery>) -> laravel::Result<Page> {
    let filters = ReportFilters::from_query(&query)?;

    Ok(report_page("analytics/Behavior", &filters)
        .with(
            "pages",
            block(&filters, "behavior.pages", |f| async move {
                let mut rows = behavior::pages(&f).await?;
                rows.truncate(TOP_ROWS);
                Ok(rows)
            })
            .group("pages"),
        )
        .with(
            "entryPages",
            block(&filters, "behavior.entry_pages", |f| async move {
                let mut rows = stats::breakdown(&f, "entry_path").await?;
                rows.truncate(TOP_ROWS);
                Ok(rows)
            })
            .group("entries"),
        )
        .with(
            "exitPages",
            block(&filters, "behavior.exit_pages", |f| async move {
                let mut rows = stats::breakdown(&f, "exit_path").await?;
                rows.truncate(TOP_ROWS);
                Ok(rows)
            })
            .group("entries"),
        )
        .with(
            "interactions",
            block(&filters, "behavior.interactions", |f| async move {
                let mut rows = behavior::interactions(&f).await?;
                rows.truncate(TOP_ROWS);
                Ok(rows)
            })
            .group("interactions"),
        )
        .with(
            "sections",
            block(&filters, "behavior.sections", |f| async move {
                behavior::sections(&f).await
            })
            .group("interactions"),
        )
        .with(
            "flows",
            block(&filters, "behavior.flows", |f| async move { behavior::flows(&f).await }).group("flows"),
        ))
}
