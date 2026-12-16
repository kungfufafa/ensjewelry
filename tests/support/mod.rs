#![allow(dead_code)]

pub mod dataset;

use laravel::testing::prelude::*;
use laravel::testing::{TestRequest, TestResponse};
use laravel::time::Timestamp;
use laravel::url;
use serde_json::Value;

pub const IPHONE: &str = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 \
                          (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

/// 10:00 WIB on Tuesday 1 December 2026.
pub fn morning() -> Timestamp {
    "2026-12-01T03:00:00Z".parse().expect("valid timestamp")
}

/// The organization as pages other than the home page name it in their JSON-LD.
pub fn organization() -> String {
    let origin = url::to("/");

    format!(
        r#"{{"@type":"Organization","@id":"{origin}/#organization","name":"En's Collections","url":"{origin}/","logo":"{origin}/ens/logo-alt.png"}}"#
    )
}

/// A tracker beacon from a page of the site itself, which browsers always send with an `Origin`.
pub fn hit(app: &Application, body: Value) -> TestRequest {
    beacon(app, body).header("origin", laravel::config().app.url.clone())
}

/// A beacon as `navigator.sendBeacon` sends it (a JSON string with a text/plain content type),
/// with no `Origin` unless the test adds one.
pub fn beacon(app: &Application, body: Value) -> TestRequest {
    app.post("/api/collect")
        .header("content-type", "text/plain;charset=UTF-8")
        .header("user-agent", IPHONE)
        .body(body.to_string())
}

pub fn pageview(consent: &str, pageview_id: &str) -> Value {
    json!({
        "t": "pageview",
        "c": consent,
        "p": "/",
        "u": "https://enscollections.test/",
        "ti": "En's Collections",
        "pv": pageview_id,
        "sw": 390,
        "lg": "id-ID",
        "tz": "Asia/Jakarta",
    })
}

/// The `Set-Cookie` header for `ens_vid`, if the response sent one.
pub fn visitor_set_cookie(response: &TestResponse) -> Option<String> {
    response
        .headers()
        .get_all("set-cookie")
        .iter()
        .filter_map(|value| value.to_str().ok())
        .find(|value| value.starts_with("ens_vid="))
        .map(str::to_owned)
}
