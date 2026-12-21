use laravel::time::{Dates, ToSpan, civil};
use serde::{Deserialize, Serialize};

use super::Sql;
use crate::analytics::channel::CHANNELS;
use crate::analytics::local_time::local_today;
use crate::analytics::prune::retention_cutoff;
use crate::config::analytics::{Analytics, goal};

pub const DEFAULT_PERIOD: &str = "28d";
pub const PER_PAGE: [u64; 3] = [25, 50, 100];
const MAX_SPAN_YEARS: i64 = 3;
/// Hourly buckets beyond this many days would make the chart unreadable.
const MAX_HOURLY_DAYS: i64 = 31;

/// Global report filters as they arrive in the query string. Bad values fall back to their defaults.
#[laravel::query]
#[derive(Clone, Debug, Default, Serialize)]
pub struct FilterQuery {
    #[validate(one_of(["today", "yesterday", "7d", "28d", "30d", "90d", "12m", "mtd", "ytd", "custom"]))]
    pub period: Option<String>,
    pub from: Option<civil::Date>,
    pub to: Option<civil::Date>,
    #[validate(one_of(["previous", "year", "none"]))]
    pub compare: Option<String>,
    #[validate(one_of(["auto", "hour", "day", "week", "month"]))]
    pub granularity: Option<String>,
    #[validate(max_length(100))]
    pub channel: Option<String>,
    #[validate(max_length(200))]
    pub source: Option<String>,
    #[validate(max_length(200))]
    pub medium: Option<String>,
    #[validate(max_length(200))]
    pub campaign: Option<String>,
    #[validate(one_of(["desktop", "mobile", "tablet"]))]
    pub device: Option<String>,
    #[validate(max_length(100))]
    pub browser: Option<String>,
    #[validate(max_length(100))]
    pub os: Option<String>,
    #[validate(max_length(2))]
    pub country: Option<String>,
    #[validate(max_length(512))]
    pub landing: Option<String>,
    #[validate(one_of(["new", "returning"]))]
    pub visitor_type: Option<String>,
    #[validate(max_length(50))]
    pub goal: Option<String>,
    #[validate(max_length(100))]
    pub q: Option<String>,
    #[validate(max_length(30))]
    pub sort: Option<String>,
    #[validate(one_of(["asc", "desc"]))]
    pub dir: Option<String>,
    #[validate(min_value(1))]
    pub page: Option<u64>,
    pub per_page: Option<u64>,
    #[validate(one_of(["yes", "no"]))]
    pub converted: Option<String>,
}

/// Session-level segment filters; every report block applies them through the session row.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Segment {
    pub channel: Option<String>,
    pub source: Option<String>,
    pub medium: Option<String>,
    pub campaign: Option<String>,
    pub device: Option<String>,
    pub browser: Option<String>,
    pub os: Option<String>,
    pub country: Option<String>,
    pub landing: Option<String>,
    pub visitor_type: Option<String>,
    pub goal: Option<String>,
}

/// Normalized filters echoed to every report page as the `filters` prop.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReportFilters {
    pub period: String,
    pub from: civil::Date,
    pub to: civil::Date,
    pub compare: String,
    pub compare_from: Option<civil::Date>,
    pub compare_to: Option<civil::Date>,
    /// Resolved bucket size: `hour`, `day`, `week` or `month`.
    pub granularity: String,
    /// What was asked for: `auto` or a fixed bucket size.
    pub granularity_mode: String,
    #[serde(flatten)]
    pub segment: Segment,
    pub q: Option<String>,
    pub sort: String,
    pub dir: String,
    pub page: u64,
    pub per_page: u64,
    pub converted: Option<String>,
    /// The earliest date whose raw sessions and events are still kept; reports before it are incomplete.
    pub retained_from: Option<civil::Date>,
    /// Read rollups for past dates; off only to prove rollups match raw data.
    #[serde(skip, default = "enabled")]
    pub rollups: bool,
}

const fn enabled() -> bool {
    true
}

/// A rollup row set that can answer a segment: no filter, or one filter on a rollup dimension.
pub(crate) enum RollupFit {
    Unfiltered,
    One { dimension: &'static str, value: String },
}

impl Segment {
    /// (rollup dimension, session column, value) for each filter.
    fn filters(&self) -> [(&'static str, &'static str, Option<&String>); 10] {
        [
            ("channel", "s.channel", self.channel.as_ref()),
            ("source", "s.source", self.source.as_ref()),
            ("medium", "s.medium", self.medium.as_ref()),
            ("campaign", "s.campaign", self.campaign.as_ref()),
            ("device", "s.device", self.device.as_ref()),
            ("browser", "s.browser", self.browser.as_ref()),
            ("os", "s.os", self.os.as_ref()),
            ("country", "s.country", self.country.as_ref()),
            ("entry_path", "s.entry_path", self.landing.as_ref()),
            ("returning", "", self.visitor_type.as_ref()),
        ]
    }

    pub fn is_empty(&self) -> bool {
        self.goal.is_none() && self.filters().iter().all(|(_, _, value)| value.is_none())
    }

    pub(crate) fn rollup_fit(&self) -> Option<RollupFit> {
        if self.goal.is_some() {
            return None;
        }
        let active: Vec<_> = self
            .filters()
            .into_iter()
            .filter(|(_, _, value)| value.is_some())
            .collect();

        match active.as_slice() {
            [] => Some(RollupFit::Unfiltered),
            [(dimension, _, Some(value))] => Some(RollupFit::One {
                dimension,
                value: String::clone(value),
            }),
            _ => None,
        }
    }

    /// Appends ` AND ...` conditions on the session alias `s`.
    pub(crate) fn push_sql(&self, sql: &mut Sql) {
        for (dimension, column, value) in self.filters() {
            let Some(value) = value else { continue };
            if dimension == "returning" {
                sql.push(if value == "returning" {
                    " AND s.is_returning = 1"
                } else {
                    " AND s.is_returning = 0"
                });
            } else {
                sql.push(" AND ").push(column).push(" = ").bind(value.clone());
            }
        }
        if let Some(goal) = &self.goal {
            sql.push(" AND s.id IN (SELECT g.session_id FROM analytics_events g WHERE g.goal = ")
                .bind(goal.clone())
                .push(")");
        }
    }

    fn from_query(query: &FilterQuery) -> Self {
        fn clean(value: &Option<String>) -> Option<&str> {
            value.as_deref().map(str::trim).filter(|value| !value.is_empty())
        }
        let lower = |value: &Option<String>| clean(value).map(str::to_lowercase);

        Self {
            channel: lower(&query.channel).filter(|channel| CHANNELS.iter().any(|(key, _)| key == channel)),
            source: lower(&query.source),
            medium: lower(&query.medium),
            campaign: lower(&query.campaign),
            device: lower(&query.device),
            browser: clean(&query.browser).map(str::to_owned),
            os: clean(&query.os).map(str::to_owned),
            country: clean(&query.country).map(str::to_uppercase),
            landing: clean(&query.landing).map(str::to_owned),
            visitor_type: lower(&query.visitor_type),
            goal: lower(&query.goal).filter(|key| goal(key).is_some()),
        }
    }
}

impl ReportFilters {
    /// Resolves the query against today's date in the reporting timezone.
    pub fn from_query(query: &FilterQuery) -> laravel::Result<Self> {
        let config = Analytics::current();

        Ok(Self {
            retained_from: Some(retention_cutoff(&config)?),
            ..Self::resolve(query, local_today(&config.timezone)?)?
        })
    }

    pub fn resolve(query: &FilterQuery, today: civil::Date) -> laravel::Result<Self> {
        let requested = query.period.as_deref().unwrap_or(DEFAULT_PERIOD);
        let (period, (from, to)) = match period_range(requested, today, query.from, query.to)? {
            Some(range) => (requested, range),
            None => (
                DEFAULT_PERIOD,
                period_range(DEFAULT_PERIOD, today, None, None)?.expect("default period"),
            ),
        };

        let compare = query.compare.as_deref().unwrap_or("previous");
        let (compare_from, compare_to) = match compare_range(compare, from, to)? {
            Some((from, to)) => (Some(from), Some(to)),
            None => (None, None),
        };
        let chosen = query.granularity.as_deref().unwrap_or("auto");
        let granularity = granularity(chosen, from, to);
        // A choice the range can't honour (hourly over a long period) falls back to automatic.
        let granularity_mode = if chosen == granularity { chosen } else { "auto" };
        let q = query
            .q
            .as_deref()
            .map(str::trim)
            .filter(|q| !q.is_empty())
            .map(str::to_owned);

        Ok(Self {
            period: period.to_owned(),
            from,
            to,
            compare: compare.to_owned(),
            compare_from,
            compare_to,
            granularity: granularity.to_owned(),
            granularity_mode: granularity_mode.to_owned(),
            segment: Segment::from_query(query),
            q,
            sort: query.sort.clone().unwrap_or_else(|| "lastSeenAt".to_owned()),
            dir: query.dir.clone().unwrap_or_else(|| "desc".to_owned()),
            page: query.page.unwrap_or(1).max(1),
            per_page: query.per_page.filter(|n| PER_PAGE.contains(n)).unwrap_or(PER_PAGE[0]),
            converted: query.converted.clone(),
            retained_from: None,
            rollups: true,
        })
    }

    /// The same filters over another date window (for comparisons).
    pub fn with_range(&self, from: civil::Date, to: civil::Date) -> Self {
        Self {
            from,
            to,
            ..self.clone()
        }
    }

    pub fn comparison(&self) -> Option<Self> {
        Some(self.with_range(self.compare_from?, self.compare_to?))
    }

    pub fn days(&self) -> i64 {
        self.from.diff_in_days(&self.to) + 1
    }
}

/// Inclusive local date range for a period; `None` when a custom range is missing or reversed.
pub fn period_range(
    period: &str,
    today: civil::Date,
    from: Option<civil::Date>,
    to: Option<civil::Date>,
) -> laravel::Result<Option<(civil::Date, civil::Date)>> {
    let last = |days: i64| -> laravel::Result<_> { Ok(Some((today.checked_sub((days - 1).days())?, today))) };

    match period {
        "today" => Ok(Some((today, today))),
        "yesterday" => {
            let yesterday = today.yesterday()?;
            Ok(Some((yesterday, yesterday)))
        }
        "7d" => last(7),
        "28d" => last(28),
        "30d" => last(30),
        "90d" => last(90),
        "12m" => Ok(Some((today.checked_sub(1.year())?.tomorrow()?, today))),
        "mtd" => Ok(Some((today.first_of_month(), today))),
        "ytd" => Ok(Some((civil::date(today.year(), 1, 1), today))),
        "custom" => {
            let (Some(from), Some(to)) = (from, to) else {
                return Ok(None);
            };
            if to < from {
                return Ok(None);
            }
            let to = to.min(today);
            let earliest = to.checked_sub(MAX_SPAN_YEARS.years())?.tomorrow()?;

            Ok(Some((from.clamp(earliest, to), to)))
        }
        _ => Ok(None),
    }
}

/// `previous`: the same number of days right before; `year`: the same dates one year earlier.
pub fn compare_range(
    compare: &str,
    from: civil::Date,
    to: civil::Date,
) -> laravel::Result<Option<(civil::Date, civil::Date)>> {
    match compare {
        "previous" => {
            let length = from.diff_in_days(&to);
            let previous_to = from.yesterday()?;
            Ok(Some((previous_to.checked_sub(length.days())?, previous_to)))
        }
        "year" => Ok(Some((from.checked_sub(1.year())?, to.checked_sub(1.year())?))),
        _ => Ok(None),
    }
}

/// `auto`: hourly up to 2 days, daily up to 92 days, weekly up to a year, monthly beyond.
pub fn granularity(mode: &str, from: civil::Date, to: civil::Date) -> &'static str {
    let days = from.diff_in_days(&to) + 1;

    match mode {
        "hour" if days <= MAX_HOURLY_DAYS => "hour",
        "day" => "day",
        "week" => "week",
        "month" => "month",
        _ if days <= 2 => "hour",
        _ if days <= 92 => "day",
        _ if days <= 366 => "week",
        _ => "month",
    }
}

/// The Monday on or before `date`.
pub fn week_start(date: civil::Date) -> civil::Date {
    let offset = i64::from(date.weekday().to_monday_zero_offset());

    date.checked_sub(offset.days()).unwrap_or(date)
}

/// The bucket a local date falls in, keyed by the bucket's first day.
pub fn bucket_of(date: civil::Date, granularity: &str) -> String {
    match granularity {
        "week" => week_start(date).to_string(),
        "month" => date.first_of_month().to_string(),
        _ => date.to_string(),
    }
}

pub fn hour_bucket(date: &str, hour: i64) -> String {
    format!("{date}T{hour:02}:00")
}

/// Every bucket key covering the inclusive range, in order.
pub fn buckets(from: civil::Date, to: civil::Date, granularity: &str) -> Vec<String> {
    let mut keys: Vec<String> = Vec::new();

    for date in crate::analytics::local_time::dates_between(from, to) {
        if granularity == "hour" {
            let date = date.to_string();
            keys.extend((0..24).map(|hour| hour_bucket(&date, hour)));
            continue;
        }
        let key = bucket_of(date, granularity);
        if keys.last() != Some(&key) {
            keys.push(key);
        }
    }

    keys
}

#[cfg(test)]
mod tests {
    use super::*;

    fn date(text: &str) -> civil::Date {
        text.parse().unwrap()
    }

    fn resolve(query: FilterQuery, today: &str) -> ReportFilters {
        ReportFilters::resolve(&query, date(today)).unwrap()
    }

    fn period(period: &str) -> FilterQuery {
        FilterQuery {
            period: Some(period.to_owned()),
            ..FilterQuery::default()
        }
    }

    #[test]
    fn the_default_is_the_last_28_days_compared_with_the_28_before() {
        let filters = resolve(FilterQuery::default(), "2026-12-02");

        assert_eq!(
            (filters.period.as_str(), filters.from, filters.to),
            ("28d", date("2026-11-05"), date("2026-12-02"))
        );
        assert_eq!(filters.compare_from, Some(date("2026-10-08")));
        assert_eq!(filters.compare_to, Some(date("2026-11-04")));
        assert_eq!(filters.granularity, "day");
        assert_eq!((filters.page, filters.per_page), (1, 25));
    }

    #[test]
    fn fixed_periods_resolve_relative_to_today() {
        let cases = [
            ("today", "2026-12-02", "2026-12-02"),
            ("yesterday", "2026-12-01", "2026-12-01"),
            ("7d", "2026-11-26", "2026-12-02"),
            ("30d", "2026-11-03", "2026-12-02"),
            ("90d", "2026-09-04", "2026-12-02"),
            ("12m", "2025-12-03", "2026-12-02"),
            ("mtd", "2026-12-01", "2026-12-02"),
            ("ytd", "2026-01-01", "2026-12-02"),
        ];

        for (name, from, to) in cases {
            let filters = resolve(period(name), "2026-12-02");
            assert_eq!((filters.from, filters.to), (date(from), date(to)), "{name}");
        }
    }

    #[test]
    fn month_and_year_to_date_on_the_first_day_cover_one_day() {
        let filters = resolve(period("mtd"), "2026-03-01");
        assert_eq!((filters.from, filters.to), (date("2026-03-01"), date("2026-03-01")));
        assert_eq!(
            (filters.compare_from, filters.compare_to),
            (Some(date("2026-02-28")), Some(date("2026-02-28")))
        );
        assert_eq!(filters.granularity, "hour");

        let filters = resolve(period("ytd"), "2026-01-01");
        assert_eq!((filters.from, filters.to), (date("2026-01-01"), date("2026-01-01")));
    }

    #[test]
    fn an_unusable_granularity_is_echoed_as_auto() {
        let query = |period: &str, granularity: &str| FilterQuery {
            period: Some(period.to_owned()),
            granularity: Some(granularity.to_owned()),
            ..FilterQuery::default()
        };

        let long = resolve(query("90d", "hour"), "2026-12-02");
        assert_eq!(
            (long.granularity.as_str(), long.granularity_mode.as_str()),
            ("day", "auto")
        );
        let short = resolve(query("7d", "hour"), "2026-12-02");
        assert_eq!(
            (short.granularity.as_str(), short.granularity_mode.as_str()),
            ("hour", "hour")
        );
        let unknown = resolve(query("7d", "yearly"), "2026-12-02");
        assert_eq!(unknown.granularity_mode, "auto");
    }

    #[test]
    fn year_comparison_shifts_dates_and_clamps_leap_days() {
        let query = FilterQuery {
            period: Some("custom".to_owned()),
            from: Some(date("2028-02-28")),
            to: Some(date("2028-02-29")),
            compare: Some("year".to_owned()),
            ..FilterQuery::default()
        };
        let filters = resolve(query, "2028-03-10");

        assert_eq!((filters.from, filters.to), (date("2028-02-28"), date("2028-02-29")));
        assert_eq!(filters.compare_from, Some(date("2027-02-28")));
        assert_eq!(filters.compare_to, Some(date("2027-02-28")));
    }

    #[test]
    fn previous_comparison_crosses_a_leap_february() {
        let query = FilterQuery {
            period: Some("custom".to_owned()),
            from: Some(date("2028-03-01")),
            to: Some(date("2028-03-02")),
            ..FilterQuery::default()
        };
        let filters = resolve(query, "2028-03-10");

        assert_eq!(filters.compare_from, Some(date("2028-02-28")));
        assert_eq!(filters.compare_to, Some(date("2028-02-29")));
    }

    #[test]
    fn custom_ranges_are_validated_and_clamped() {
        let custom = |from: &str, to: &str| FilterQuery {
            period: Some("custom".to_owned()),
            from: Some(date(from)),
            to: Some(date(to)),
            ..FilterQuery::default()
        };

        let reversed = resolve(custom("2026-11-10", "2026-11-01"), "2026-12-02");
        assert_eq!(reversed.period, "28d");

        let future = resolve(custom("2026-11-20", "2027-01-31"), "2026-12-02");
        assert_eq!((future.from, future.to), (date("2026-11-20"), date("2026-12-02")));

        let long = resolve(custom("2020-01-01", "2026-12-02"), "2026-12-02");
        assert_eq!(long.from, date("2023-12-03"));
        assert_eq!(long.granularity, "month");

        let missing = resolve(period("custom"), "2026-12-02");
        assert_eq!(missing.period, "28d");
    }

    #[test]
    fn comparison_can_be_turned_off() {
        let query = FilterQuery {
            compare: Some("none".to_owned()),
            ..FilterQuery::default()
        };
        let filters = resolve(query, "2026-12-02");

        assert_eq!((filters.compare_from, filters.compare_to), (None, None));
    }

    #[test]
    fn auto_granularity_follows_the_span() {
        assert_eq!(granularity("auto", date("2026-12-01"), date("2026-12-02")), "hour");
        assert_eq!(granularity("auto", date("2026-12-01"), date("2026-12-03")), "day");
        assert_eq!(granularity("auto", date("2026-09-01"), date("2026-12-01")), "day");
        assert_eq!(granularity("auto", date("2026-09-01"), date("2026-12-02")), "week");
        assert_eq!(granularity("auto", date("2025-12-01"), date("2026-12-01")), "week");
        assert_eq!(granularity("auto", date("2025-01-01"), date("2026-12-01")), "month");
        assert_eq!(granularity("hour", date("2026-01-01"), date("2026-12-01")), "week");
        assert_eq!(granularity("month", date("2026-12-01"), date("2026-12-02")), "month");
    }

    #[test]
    fn weeks_start_on_monday() {
        assert_eq!(week_start(date("2026-12-02")), date("2026-11-30"));
        assert_eq!(week_start(date("2026-11-30")), date("2026-11-30"));
        assert_eq!(week_start(date("2026-12-06")), date("2026-11-30"));
        assert_eq!(week_start(date("2027-01-01")), date("2026-12-28"));

        assert_eq!(
            buckets(date("2026-11-26"), date("2026-12-08"), "week"),
            ["2026-11-23", "2026-11-30", "2026-12-07"]
        );
        assert_eq!(
            buckets(date("2026-11-26"), date("2027-01-02"), "month"),
            ["2026-11-01", "2026-12-01", "2027-01-01"]
        );
        let hours = buckets(date("2026-12-01"), date("2026-12-02"), "hour");
        assert_eq!(
            (hours.len(), hours[0].as_str(), hours[47].as_str()),
            (48, "2026-12-01T00:00", "2026-12-02T23:00")
        );
    }

    #[test]
    fn segment_values_are_normalized() {
        let query = FilterQuery {
            channel: Some(" Paid ".to_owned()),
            country: Some("id".to_owned()),
            goal: Some("unknown".to_owned()),
            source: Some("".to_owned()),
            ..FilterQuery::default()
        };
        let segment = resolve(query, "2026-12-02").segment;

        assert_eq!(segment.channel.as_deref(), Some("paid"));
        assert_eq!(segment.country.as_deref(), Some("ID"));
        assert_eq!(segment.goal, None);
        assert_eq!(segment.source, None);
        assert!(
            segment.rollup_fit().is_none(),
            "two filters can't be answered by one rollup dimension"
        );

        let paid = resolve(
            FilterQuery {
                channel: Some("paid".to_owned()),
                ..FilterQuery::default()
            },
            "2026-12-02",
        )
        .segment;
        assert!(matches!(
            paid.rollup_fit(),
            Some(RollupFit::One { dimension: "channel", value }) if value == "paid"
        ));
    }
}
