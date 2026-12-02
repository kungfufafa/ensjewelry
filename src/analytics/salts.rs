use hmac::{Hmac, KeyInit, Mac};
use laravel::db::{self, col, values};
use sha2::Sha256;

/// The random salt for a local date, created on first use. Salts are deleted after a day,
/// so anonymous ids can't be recomputed or linked across days.
pub async fn salt_for(day: &str) -> laravel::Result<String> {
    if let Some(salt) = existing(day).await? {
        return Ok(salt);
    }

    db::table("analytics_salts")
        .insert_or_ignore([values! { day: day, salt: laravel::str::random(64), created_at: laravel::now() }])
        .await?;

    existing(day)
        .await?
        .ok_or_else(|| laravel::Error::msg("analytics salt could not be stored"))
}

/// `a_` + the first 24 hex chars of HMAC-SHA256(salt, ip|user_agent|host).
pub fn anonymous_id(salt: &str, ip: &str, user_agent: &str, host: &str) -> String {
    let mut mac = Hmac::<Sha256>::new_from_slice(salt.as_bytes()).expect("HMAC accepts keys of any length");
    mac.update(format!("{ip}|{user_agent}|{host}").as_bytes());
    let digest = hex::encode(mac.finalize().into_bytes());

    format!("a_{}", &digest[..24])
}

pub async fn existing(day: &str) -> laravel::Result<Option<String>> {
    db::table("analytics_salts")
        .filter(col("day").eq(day))
        .value::<String>("salt")
        .await
}
