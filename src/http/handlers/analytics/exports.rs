use laravel::auth::Auth;
use laravel::http::Download;
use laravel::prelude::*;
use laravel::task;

use crate::analytics::reports::export::{self, FORMATS, REPORTS};
use crate::analytics::reports::{FilterQuery, ReportFilters};
use crate::models::{Permission, User};

#[laravel::query]
pub struct ExportQuery {
    #[default = "overview".to_owned()]
    #[validate(one_of([
        "overview",
        "channels",
        "sources",
        "campaigns",
        "pages",
        "events",
        "visitors",
        "sessions"
    ]))]
    pub report: String,
    #[default = "csv".to_owned()]
    #[validate(one_of(["csv", "xlsx"]))]
    pub format: String,
}

/// `GET /analytics/export?report=..&format=csv|xlsx` plus the global filters.
pub async fn show(
    auth: Auth<User>,
    Query(export): Query<ExportQuery>,
    Query(query): Query<FilterQuery>,
) -> laravel::Result<Response> {
    let user = auth.user().await?;
    laravel::abort_unless(
        user.is_some_and(|user| user.can_access(Permission::AnalyticsExport)),
        403,
    )?;
    laravel::abort_unless(
        REPORTS.contains(&export.report.as_str()) && FORMATS.contains(&export.format.as_str()),
        404,
    )?;

    let filters = ReportFilters::from_query(&query)?;
    let table = export::table(&export.report, &filters).await?;
    let name = export::filename(&export.report, &filters, &export.format);
    let (body, content_type) = if export.format == "xlsx" {
        let report = export.report.clone();
        let bytes = task::spawn_blocking(move || export::to_xlsx(&table, &report)).await??;
        (
            bytes,
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
    } else {
        (export::to_csv(&table)?, "text/csv; charset=utf-8")
    };

    Ok(Download::new(name, body)
        .content_type(content_type)
        .into_response()
        .with_header("cache-control", "no-store"))
}
