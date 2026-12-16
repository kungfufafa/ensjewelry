use laravel::head::{self, Head, Meta};
use laravel::inertia::{self, Page, props};

use crate::http::handlers::stores;
use crate::http::site_origin;

/// The policy's text is the page's own; the stores are for its footer's address and opening hours.
pub async fn show() -> Page {
    head::merge(Head::new().meta_tag(Meta::property("og:url", format!("{}/privasi", site_origin()))));

    inertia::render("Privacy", props! { stores => stores::cards() })
}
