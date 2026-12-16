//! News posts written in the dashboard: what their HTML may contain, how their photos are stored, and the
//! dates visitors read on them.

pub mod body;
pub mod images;
pub mod slug;

use laravel::time::{Timestamp, civil};

/// The three stores are in WIB, so a post published at 01.00 WIB is dated that day, not the day before in UTC.
pub const TIMEZONE: &str = "Asia/Jakarta";

const MONTHS: [&str; 12] = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
];

pub fn local_date(at: Timestamp) -> laravel::Result<civil::Date> {
    Ok(at.in_tz(TIMEZONE)?.date())
}

/// "15 Desember 2026, 09.30 WIB".
pub fn long_date_time(at: Timestamp) -> laravel::Result<String> {
    let local = at.in_tz(TIMEZONE)?;
    let month = MONTHS[usize::try_from(local.month() - 1).unwrap_or_default()];

    Ok(format!(
        "{} {month} {}, {:02}.{:02} WIB",
        local.day(),
        local.year(),
        local.hour(),
        local.minute(),
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dates_follow_wib_not_utc() {
        let at: Timestamp = "2026-12-14T18:30:00Z".parse().expect("valid timestamp");

        assert_eq!(local_date(at).expect("date").to_string(), "2026-12-15");
        assert_eq!(long_date_time(at).expect("date"), "15 Desember 2026, 01.30 WIB");
    }
}
