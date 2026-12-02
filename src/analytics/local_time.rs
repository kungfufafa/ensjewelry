use laravel::time::{Timestamp, civil};

/// Local reporting columns stored next to every UTC timestamp.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct LocalTime {
    /// `YYYY-MM-DD` in the reporting timezone.
    pub date: String,
    /// 0-23.
    pub hour: i64,
    /// 1-7, Monday = 1.
    pub dow: i64,
}

pub fn local_time(at: Timestamp, timezone: &str) -> laravel::Result<LocalTime> {
    let zoned = at.in_tz(timezone)?;

    Ok(LocalTime {
        date: zoned.date().to_string(),
        hour: i64::from(zoned.hour()),
        dow: i64::from(zoned.weekday().to_monday_one_offset()),
    })
}

/// Today's date in the reporting timezone, following the app clock.
pub fn local_today(timezone: &str) -> laravel::Result<civil::Date> {
    Ok(laravel::now().in_tz(timezone)?.date())
}

/// `[start, end)` UTC instants covering the inclusive local date range.
pub fn local_range(from: civil::Date, to: civil::Date, timezone: &str) -> laravel::Result<(Timestamp, Timestamp)> {
    let start = from.in_tz(timezone)?.timestamp();
    let end = to.tomorrow()?.in_tz(timezone)?.timestamp();

    Ok((start, end))
}

/// Every date from `from` to `to`, inclusive.
pub fn dates_between(from: civil::Date, to: civil::Date) -> Vec<civil::Date> {
    let mut dates = Vec::new();
    let mut date = from;

    while date <= to {
        dates.push(date);
        let Ok(next) = date.tomorrow() else { break };
        date = next;
    }

    dates
}
