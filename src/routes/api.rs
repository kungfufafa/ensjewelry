use laravel::http::middleware::{LimitBody, Throttle};
use laravel::prelude::*;
use serde_json::json;

use crate::http::handlers::collect;

pub fn routes(route: &mut Router) {
    route.get("/version", async || Json(json!({ "laravel": laravel::VERSION })));

    route
        .post("/collect", collect::store)
        .middleware(LimitBody::bytes(8 * 1024))
        .middleware(Throttle::per_minute(240).bucket("collect"));
}
