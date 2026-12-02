use laravel::inertia::{self, Page, props};

use crate::analytics::reports::realtime;

/// Live data stays a lazy (not deferred) prop so `usePoll` can reload it with `only: ['realtime']`.
pub async fn index() -> Page {
    inertia::render(
        "analytics/Realtime",
        props! {
            realtime => inertia::lazy(|| async { realtime::realtime().await }),
        },
    )
}
