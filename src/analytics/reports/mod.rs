//! Read side of the analytics: report blocks computed from rollups (past local dates) and raw tables (today).

pub mod behavior;
pub mod conversions;
pub mod export;
pub mod filters;
pub mod realtime;
pub mod stats;
pub mod visitors;

use std::future::Future;

use laravel::cache;
use laravel::db::sqlx::AssertSqlSafe;
use laravel::db::{self, AnyRow, FromRow, Value};
use laravel::time::ToSpan;
use serde::Serialize;
use serde::de::DeserializeOwned;
use sha2::{Digest, Sha256};

pub use filters::{FilterQuery, ReportFilters, Segment};

use crate::analytics::local_time::local_today;
use crate::config::analytics::Analytics;

/// SQL text with positional `?` bindings, so user input is always bound and never interpolated.
#[derive(Clone, Debug, Default)]
pub(crate) struct Sql {
    text: String,
    binds: Vec<Value<'static>>,
}

impl Sql {
    pub(crate) fn new(text: impl Into<String>) -> Self {
        Self {
            text: text.into(),
            binds: Vec::new(),
        }
    }

    /// Appends trusted SQL text (never user input).
    pub(crate) fn push(&mut self, text: &str) -> &mut Self {
        self.text.push_str(text);
        self
    }

    /// Appends a `?` placeholder bound to `value`.
    pub(crate) fn bind(&mut self, value: impl Into<Value<'static>>) -> &mut Self {
        self.text.push('?');
        self.binds.push(value.into());
        self
    }

    /// Appends `(?, ?, ..)` for a non-empty list.
    pub(crate) fn bind_list<T: Into<Value<'static>> + Clone>(&mut self, values: &[T]) -> &mut Self {
        self.text.push('(');
        for (index, value) in values.iter().enumerate() {
            if index > 0 {
                self.text.push_str(", ");
            }
            self.bind(value.clone());
        }
        self.text.push(')');
        self
    }

    fn query(&self) -> laravel::Result<db::AnyQuery<'static>> {
        let mut query = db::default_connection()?.query(AssertSqlSafe(self.text.clone()));
        for value in &self.binds {
            query = query.bind(value.clone());
        }
        Ok(query)
    }

    pub(crate) async fn fetch<T: FromRow>(&self) -> laravel::Result<Vec<T>> {
        self.query()?.select_as::<T>().await
    }

    pub(crate) async fn fetch_one<T: FromRow>(&self) -> laravel::Result<Option<T>> {
        self.query()?.select_one_as::<T>().await
    }

    pub(crate) async fn rows(&self) -> laravel::Result<Vec<AnyRow>> {
        self.query()?.select().await
    }
}

/// `part / whole`, or 0 when there is nothing to divide by.
pub(crate) fn ratio(part: i64, whole: i64) -> f64 {
    if whole == 0 { 0.0 } else { part as f64 / whole as f64 }
}

/// Relative change from `previous` to `current`; `None` when there is no previous value to compare with.
pub(crate) fn delta(current: f64, previous: f64) -> Option<f64> {
    (previous != 0.0).then(|| (current - previous) / previous)
}

/// Caches a report block for five minutes when its windows lie entirely before today (today's data still moves).
pub async fn cached<T, F, Fut>(block: &str, filters: &ReportFilters, compute: F) -> laravel::Result<T>
where
    T: Serialize + DeserializeOwned,
    F: FnOnce() -> Fut,
    Fut: Future<Output = laravel::Result<T>>,
{
    let today = local_today(&Analytics::current().timezone)?;
    if filters.to >= today || filters.compare_to.is_some_and(|to| to >= today) {
        return compute().await;
    }

    let digest = Sha256::digest(serde_json::to_vec(filters)?);
    let key = format!("analytics:report:{block}:{}", &hex::encode(digest)[..32]);

    cache::remember(&key, 5.minutes(), compute).await
}
