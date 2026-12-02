pub mod acquisition;
pub mod audience;
pub mod behavior;
pub mod conversions;
pub mod exports;
pub mod overview;
pub mod realtime;
pub mod settings;
pub mod user_passwords;
pub mod users;
pub mod visitors;

use std::future::Future;

use laravel::inertia::{self, Page, Prop, props};
use serde::Serialize;
use serde::de::DeserializeOwned;

use crate::analytics::reports::{self, ReportFilters, stats};

/// A report page with the props every report page shares: `filters` (always sent, also on partial
/// reloads) and `options` for the filter dropdowns.
pub(crate) fn report_page(component: &str, filters: &ReportFilters) -> Page {
    let options = filters.clone();

    inertia::render(
        component,
        props! {
            filters => inertia::always(filters.clone()),
            options => inertia::lazy(move || async move { stats::options(&options).await }),
        },
    )
}

/// A deferred report block, cached for past-only ranges and rescued so one failure doesn't empty its group.
pub(crate) fn block<T, F, Fut>(filters: &ReportFilters, name: &'static str, compute: F) -> Prop
where
    T: Serialize + DeserializeOwned + Send + Sync + 'static,
    F: FnOnce(ReportFilters) -> Fut + Send + 'static,
    Fut: Future<Output = laravel::Result<T>> + Send + 'static,
{
    let filters = filters.clone();

    inertia::defer(move || async move {
        let key = filters.clone();
        reports::cached(name, &key, move || compute(filters)).await
    })
    .rescue()
}
