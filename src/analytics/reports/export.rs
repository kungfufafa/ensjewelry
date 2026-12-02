//! Report exports as CSV (UTF-8 with BOM, RFC 4180) or XLSX.

use laravel::time::{Timestamp, civil};
use rust_xlsxwriter::{ExcelDateTime, Format, Workbook};

use super::filters::buckets;
use super::stats::{self, Metrics};
use super::{ReportFilters, Sql, behavior, ratio, visitors};
use crate::analytics::rollup::DailyStat;
use crate::config::analytics::Analytics;

pub const REPORTS: &[&str] = &[
    "overview",
    "channels",
    "sources",
    "campaigns",
    "pages",
    "events",
    "visitors",
    "sessions",
];
pub const FORMATS: &[&str] = &["csv", "xlsx"];
const ROW_LIMIT: i64 = 100_000;

#[derive(Clone, Debug, PartialEq)]
pub enum Cell {
    Text(String),
    Int(i64),
    Float(f64),
    Date(civil::Date),
    /// A local wall-clock time in the reporting timezone.
    DateTime(civil::DateTime),
}

impl From<String> for Cell {
    fn from(value: String) -> Self {
        Self::Text(value)
    }
}

impl From<&str> for Cell {
    fn from(value: &str) -> Self {
        Self::Text(value.to_owned())
    }
}

impl From<i64> for Cell {
    fn from(value: i64) -> Self {
        Self::Int(value)
    }
}

impl From<f64> for Cell {
    fn from(value: f64) -> Self {
        Self::Float(value)
    }
}

impl From<bool> for Cell {
    fn from(value: bool) -> Self {
        Self::Text(if value { "Ya" } else { "Tidak" }.to_owned())
    }
}

impl Cell {
    fn text(&self) -> String {
        match self {
            Self::Text(text) => text.clone(),
            Self::Int(value) => value.to_string(),
            Self::Float(value) => {
                let rounded = (value * 10_000.0).round() / 10_000.0;
                rounded.to_string()
            }
            Self::Date(date) => date.to_string(),
            Self::DateTime(datetime) => datetime.strftime("%Y-%m-%d %H:%M:%S").to_string(),
        }
    }

    /// Tracked text comes from the public collect endpoint, so a leading formula trigger is
    /// quoted to stop spreadsheet apps from evaluating it (CSV injection).
    fn csv_text(&self) -> String {
        match self {
            Self::Text(text) if text.starts_with(['=', '+', '-', '@', '\t', '\r']) => format!("'{text}"),
            _ => self.text(),
        }
    }
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Table {
    pub headers: Vec<&'static str>,
    pub rows: Vec<Vec<Cell>>,
}

pub fn to_csv(table: &Table) -> laravel::Result<Vec<u8>> {
    let mut writer = csv::WriterBuilder::new().from_writer(b"\xEF\xBB\xBF".to_vec());
    writer.write_record(&table.headers)?;
    for row in &table.rows {
        writer.write_record(row.iter().map(Cell::csv_text))?;
    }

    writer
        .into_inner()
        .map_err(|error| laravel::Error::msg(error.to_string()))
}

fn excel_date(date: civil::Date) -> laravel::Result<ExcelDateTime> {
    Ok(ExcelDateTime::from_ymd(
        u16::try_from(date.year())?,
        u8::try_from(date.month())?,
        u8::try_from(date.day())?,
    )?)
}

/// Bold, frozen header with an autofilter; numbers stay numbers and dates are real Excel dates.
pub fn to_xlsx(table: &Table, sheet: &str) -> laravel::Result<Vec<u8>> {
    let mut workbook = Workbook::new();
    let worksheet = workbook.add_worksheet();
    worksheet.set_name(sheet)?;
    let header = Format::new().set_bold();
    let date = Format::new().set_num_format("yyyy-mm-dd");
    let datetime = Format::new().set_num_format("yyyy-mm-dd hh:mm:ss");
    let decimal = Format::new().set_num_format("0.0000");
    let mut widths: Vec<usize> = table.headers.iter().map(|header| header.chars().count()).collect();

    for (col, title) in table.headers.iter().enumerate() {
        worksheet.write_string_with_format(0, u16::try_from(col)?, *title, &header)?;
    }
    for (index, row) in table.rows.iter().enumerate() {
        let line = u32::try_from(index + 1)?;
        for (col, cell) in row.iter().enumerate() {
            let column = u16::try_from(col)?;
            match cell {
                Cell::Text(text) => worksheet.write_string(line, column, text)?,
                Cell::Int(value) => worksheet.write_number(line, column, *value as f64)?,
                Cell::Float(value) => worksheet.write_number_with_format(line, column, *value, &decimal)?,
                Cell::Date(value) => worksheet.write_date_with_format(line, column, excel_date(*value)?, &date)?,
                Cell::DateTime(value) => {
                    let at = excel_date(value.date())?.and_hms(
                        u16::try_from(value.hour())?,
                        u8::try_from(value.minute())?,
                        f64::from(value.second()),
                    )?;
                    worksheet.write_datetime_with_format(line, column, at, &datetime)?
                }
            };
            if let Some(width) = widths.get_mut(col) {
                *width = (*width).max(cell.text().chars().count());
            }
        }
    }

    let last_col = u16::try_from(table.headers.len().saturating_sub(1))?;
    worksheet.set_freeze_panes(1, 0)?;
    worksheet.autofilter(0, 0, u32::try_from(table.rows.len())?, last_col)?;
    for (col, width) in widths.into_iter().enumerate() {
        worksheet.set_column_width(u16::try_from(col)?, (width.clamp(8, 60) + 2) as f64)?;
    }

    Ok(workbook.save_to_buffer()?)
}

pub fn filename(report: &str, filters: &ReportFilters, format: &str) -> String {
    format!("ens-analytics-{report}-{}-{}.{format}", filters.from, filters.to)
}

fn local(at: Timestamp, timezone: &str) -> laravel::Result<Cell> {
    Ok(Cell::DateTime(at.in_tz(timezone)?.datetime()))
}

fn seconds(ms: f64) -> Cell {
    Cell::Float(ms / 1000.0)
}

const METRIC_HEADERS: [&str; 10] = [
    "Pengunjung",
    "Sesi",
    "Tampilan halaman",
    "Rasio interaksi",
    "Rasio pentalan",
    "Durasi rata-rata (detik)",
    "Konversi",
    "Sesi berkonversi",
    "Tingkat konversi",
    "Porsi",
];

fn metric_cells(metrics: &Metrics) -> Vec<Cell> {
    vec![
        metrics.visitors.into(),
        metrics.sessions.into(),
        metrics.pageviews.into(),
        metrics.engagement_rate.into(),
        metrics.bounce_rate.into(),
        seconds(metrics.avg_duration_ms),
        metrics.conversions.into(),
        metrics.converted_sessions.into(),
        metrics.conversion_rate.into(),
        metrics.share.into(),
    ]
}

fn headers(leading: &[&'static str], trailing: &[&'static str]) -> Vec<&'static str> {
    leading.iter().chain(trailing).copied().collect()
}

async fn overview(filters: &ReportFilters) -> laravel::Result<Table> {
    let daily = filters.with_range(filters.from, filters.to);
    let daily = super::ReportFilters {
        granularity: "day".to_owned(),
        ..daily
    };
    let groups = stats::grouped(&daily, &[], true, Some("total")).await?;

    let rows = buckets(daily.from, daily.to, "day")
        .into_iter()
        .map(|date| {
            let stat = groups
                .iter()
                .find(|group| group.keys[0] == date)
                .map(|group| group.stat.clone())
                .unwrap_or_default();
            let date = date.parse::<civil::Date>().map(Cell::Date).unwrap_or(Cell::Text(date));
            daily_cells(date, &stat)
        })
        .collect();

    Ok(Table {
        headers: vec![
            "Tanggal",
            "Total pengunjung",
            "Pengunjung baru",
            "Sesi",
            "Tampilan halaman",
            "Sesi berinteraksi",
            "Sesi pentalan",
            "Durasi rata-rata (detik)",
            "Rasio interaksi",
            "Rasio pentalan",
            "Konversi",
            "Sesi berkonversi",
            "Tingkat konversi",
        ],
        rows,
    })
}

fn daily_cells(date: Cell, stat: &DailyStat) -> Vec<Cell> {
    vec![
        date,
        stat.visitors.into(),
        stat.new_visitors.into(),
        stat.sessions.into(),
        stat.pageviews.into(),
        stat.engaged_sessions.into(),
        stat.bounces.into(),
        seconds(ratio(stat.duration_ms, stat.sessions)),
        ratio(stat.engaged_sessions, stat.sessions).into(),
        ratio(stat.bounces, stat.sessions).into(),
        stat.conversions.into(),
        stat.converted_sessions.into(),
        ratio(stat.converted_sessions, stat.sessions).into(),
    ]
}

async fn channels(filters: &ReportFilters) -> laravel::Result<Table> {
    let rows = stats::breakdown(filters, "channel")
        .await?
        .into_iter()
        .map(|row| {
            let mut cells: Vec<Cell> = vec![row.label.into(), row.value.into()];
            cells.extend(metric_cells(&row.metrics));
            cells
        })
        .collect();

    Ok(Table {
        headers: headers(&["Kanal", "Kunci kanal"], &METRIC_HEADERS),
        rows,
    })
}

async fn sources(filters: &ReportFilters) -> laravel::Result<Table> {
    let rows = stats::sources(filters)
        .await?
        .into_iter()
        .map(|row| {
            let mut cells: Vec<Cell> = vec![row.source.into(), row.medium.into()];
            cells.extend(metric_cells(&row.metrics));
            cells
        })
        .collect();

    Ok(Table {
        headers: headers(&["Sumber", "Medium"], &METRIC_HEADERS),
        rows,
    })
}

async fn campaigns(filters: &ReportFilters) -> laravel::Result<Table> {
    let rows = stats::campaigns(filters)
        .await?
        .into_iter()
        .map(|row| {
            let mut cells: Vec<Cell> = vec![
                row.campaign.into(),
                row.source.into(),
                row.medium.into(),
                row.term.into(),
                row.content.into(),
            ];
            cells.extend(metric_cells(&row.metrics));
            cells
        })
        .collect();

    Ok(Table {
        headers: headers(
            &["Kampanye", "Sumber", "Medium", "Kata kunci", "Konten"],
            &METRIC_HEADERS,
        ),
        rows,
    })
}

async fn pages(filters: &ReportFilters) -> laravel::Result<Table> {
    let rows = behavior::pages(filters)
        .await?
        .into_iter()
        .map(|row| {
            vec![
                row.path.into(),
                row.title.into(),
                row.views.into(),
                row.unique_visitors.into(),
                seconds(row.avg_engaged_ms),
                row.entries.into(),
                row.exits.into(),
                row.exit_rate.into(),
                row.avg_scroll.into(),
            ]
        })
        .collect();

    Ok(Table {
        headers: vec![
            "Halaman",
            "Judul",
            "Tampilan",
            "Pengunjung unik",
            "Waktu aktif rata-rata (detik)",
            "Masuk",
            "Keluar",
            "Tingkat keluar",
            "Gulir rata-rata (%)",
        ],
        rows,
    })
}

#[derive(laravel::db::FromRow)]
struct EventExportRow {
    id: i64,
    occurred_at: Timestamp,
    local_date: String,
    kind: String,
    name: String,
    path: String,
    label: String,
    section: String,
    target: String,
    goal: String,
    session_id: String,
    visitor_id: String,
}

async fn events(filters: &ReportFilters, timezone: &str) -> laravel::Result<Table> {
    let mut sql = Sql::new(
        "SELECT e.id, e.occurred_at, e.local_date, e.kind, e.name, e.path, e.label, e.section, e.target, e.goal,
                e.session_id, e.visitor_id
         FROM analytics_events e JOIN analytics_sessions s ON s.id = e.session_id",
    );
    stats::push_event_scope(&mut sql, filters);
    sql.push(" ORDER BY e.occurred_at, e.id LIMIT ").bind(ROW_LIMIT);

    let mut rows = Vec::new();
    for row in sql.fetch::<EventExportRow>().await? {
        rows.push(vec![
            row.id.into(),
            local(row.occurred_at, timezone)?,
            row.local_date
                .parse::<civil::Date>()
                .map(Cell::Date)
                .unwrap_or(Cell::Text(row.local_date)),
            row.kind.into(),
            row.name.into(),
            row.path.into(),
            row.label.into(),
            row.section.into(),
            row.target.into(),
            row.goal.into(),
            row.session_id.into(),
            row.visitor_id.into(),
        ]);
    }

    Ok(Table {
        headers: vec![
            "ID",
            "Waktu",
            "Tanggal",
            "Jenis",
            "Nama",
            "Halaman",
            "Label",
            "Bagian",
            "Target",
            "Sasaran",
            "ID sesi",
            "ID pengunjung",
        ],
        rows,
    })
}

async fn visitor_table(filters: &ReportFilters, timezone: &str) -> laravel::Result<Table> {
    let mut rows = Vec::new();
    for row in visitors::all(filters).await? {
        rows.push(vec![
            row.id.into(),
            row.is_anonymous.into(),
            local(row.first_seen_at, timezone)?,
            local(row.last_seen_at, timezone)?,
            row.sessions.into(),
            row.pageviews.into(),
            seconds(row.engaged_ms as f64),
            row.conversions.into(),
            row.first_channel.into(),
            row.first_source.into(),
            row.first_campaign.into(),
            row.first_landing_path.into(),
            row.device.into(),
            row.browser.into(),
            row.os.into(),
            row.country.into(),
            row.region.into(),
            row.city.into(),
        ]);
    }

    Ok(Table {
        headers: vec![
            "ID pengunjung",
            "Anonim",
            "Pertama terlihat",
            "Terakhir terlihat",
            "Sesi",
            "Tampilan halaman",
            "Waktu aktif (detik)",
            "Konversi",
            "Kanal pertama",
            "Sumber pertama",
            "Kampanye pertama",
            "Halaman masuk pertama",
            "Perangkat",
            "Browser",
            "OS",
            "Negara",
            "Wilayah",
            "Kota",
        ],
        rows,
    })
}

#[derive(laravel::db::FromRow)]
struct SessionExportRow {
    id: String,
    visitor_id: String,
    started_at: Timestamp,
    local_date: String,
    duration_ms: i64,
    pageviews: i64,
    interactions: i64,
    engaged_ms: i64,
    is_engaged: bool,
    is_bounce: bool,
    conversions: i64,
    is_returning: bool,
    channel: String,
    source: String,
    medium: String,
    campaign: String,
    entry_path: String,
    exit_path: String,
    device: String,
    browser: String,
    os: String,
    country: String,
    region: String,
    city: String,
}

async fn sessions(filters: &ReportFilters, timezone: &str) -> laravel::Result<Table> {
    let mut sql = Sql::new(
        "SELECT s.id, s.visitor_id, s.started_at, s.local_date, s.duration_ms, s.pageviews, s.interactions,
                s.engaged_ms, s.is_engaged, s.is_bounce, s.conversions, s.is_returning, s.channel, s.source,
                s.medium, s.campaign, s.entry_path, s.exit_path, s.device, s.browser, s.os, s.country, s.region,
                s.city
         FROM analytics_sessions s",
    );
    stats::push_session_scope(&mut sql, filters);
    sql.push(" ORDER BY s.started_at, s.id LIMIT ").bind(ROW_LIMIT);

    let mut rows = Vec::new();
    for row in sql.fetch::<SessionExportRow>().await? {
        rows.push(vec![
            row.id.into(),
            row.visitor_id.into(),
            local(row.started_at, timezone)?,
            row.local_date
                .parse::<civil::Date>()
                .map(Cell::Date)
                .unwrap_or(Cell::Text(row.local_date)),
            seconds(row.duration_ms as f64),
            row.pageviews.into(),
            row.interactions.into(),
            seconds(row.engaged_ms as f64),
            row.is_engaged.into(),
            row.is_bounce.into(),
            row.conversions.into(),
            row.is_returning.into(),
            row.channel.into(),
            row.source.into(),
            row.medium.into(),
            row.campaign.into(),
            row.entry_path.into(),
            row.exit_path.into(),
            row.device.into(),
            row.browser.into(),
            row.os.into(),
            row.country.into(),
            row.region.into(),
            row.city.into(),
        ]);
    }

    Ok(Table {
        headers: vec![
            "ID sesi",
            "ID pengunjung",
            "Mulai",
            "Tanggal",
            "Durasi (detik)",
            "Tampilan halaman",
            "Interaksi",
            "Waktu aktif (detik)",
            "Berinteraksi",
            "Pentalan",
            "Konversi",
            "Pengunjung kembali",
            "Kanal",
            "Sumber",
            "Medium",
            "Kampanye",
            "Halaman masuk",
            "Halaman keluar",
            "Perangkat",
            "Browser",
            "OS",
            "Negara",
            "Wilayah",
            "Kota",
        ],
        rows,
    })
}

/// The table for one of [`REPORTS`].
pub async fn table(report: &str, filters: &ReportFilters) -> laravel::Result<Table> {
    let timezone = Analytics::current().timezone;

    match report {
        "overview" => overview(filters).await,
        "channels" => channels(filters).await,
        "sources" => sources(filters).await,
        "campaigns" => campaigns(filters).await,
        "pages" => pages(filters).await,
        "events" => events(filters, &timezone).await,
        "visitors" => visitor_table(filters, &timezone).await,
        "sessions" => sessions(filters, &timezone).await,
        _ => Err(laravel::Error::msg(format!("unknown report `{report}`"))),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample() -> Table {
        Table {
            headers: vec!["Halaman", "Tampilan", "Rasio", "Tanggal", "Waktu"],
            rows: vec![
                vec![
                    "/koleksi, \"cincin\"".into(),
                    3_i64.into(),
                    0.123_456.into(),
                    Cell::Date(civil::date(2026, 12, 1)),
                    Cell::DateTime(civil::date(2026, 12, 1).at(23, 30, 5, 0)),
                ],
                vec![
                    "/".into(),
                    10_i64.into(),
                    1.0.into(),
                    Cell::Text(String::new()),
                    true.into(),
                ],
            ],
        }
    }

    #[test]
    fn csv_has_a_bom_header_and_rfc4180_quoting() {
        let csv = String::from_utf8(to_csv(&sample()).unwrap()).unwrap();

        assert!(csv.starts_with('\u{feff}'));
        let lines: Vec<&str> = csv.trim_start_matches('\u{feff}').lines().collect();
        assert_eq!(lines[0], "Halaman,Tampilan,Rasio,Tanggal,Waktu");
        assert_eq!(
            lines[1],
            "\"/koleksi, \"\"cincin\"\"\",3,0.1235,2026-12-01,2026-12-01 23:30:05"
        );
        assert_eq!(lines[2], "/,10,1,,Ya");
    }

    #[test]
    fn csv_neutralizes_formula_text_but_not_negative_numbers() {
        let table = Table {
            headers: vec!["Label", "Nilai"],
            rows: vec![
                vec!["=1+1".into(), (-5_i64).into()],
                vec!["@SUM(A1)".into(), (-0.5).into()],
                vec!["+62 812".into(), 1_i64.into()],
                vec!["-x".into(), 1_i64.into()],
                vec!["\tcmd".into(), 1_i64.into()],
            ],
        };
        let csv = String::from_utf8(to_csv(&table).unwrap()).unwrap();
        let lines: Vec<&str> = csv.trim_start_matches('\u{feff}').lines().collect();

        assert_eq!(lines[1], "'=1+1,-5");
        assert_eq!(lines[2], "'@SUM(A1),-0.5");
        assert_eq!(lines[3], "'+62 812,1");
        assert_eq!(lines[4], "'-x,1");
        assert_eq!(lines[5], "'\tcmd,1");
    }

    #[test]
    fn xlsx_is_a_zip_workbook_with_the_sheet() {
        let bytes = to_xlsx(&sample(), "pages").unwrap();

        assert!(bytes.starts_with(b"PK\x03\x04"));
        let text = String::from_utf8_lossy(&bytes);
        assert!(text.contains("xl/worksheets/sheet1.xml"));
    }

    #[test]
    fn empty_tables_still_export() {
        let table = Table {
            headers: vec!["Tanggal"],
            rows: Vec::new(),
        };

        assert_eq!(String::from_utf8(to_csv(&table).unwrap()).unwrap(), "\u{feff}Tanggal\n");
        assert!(to_xlsx(&table, "x").unwrap().starts_with(b"PK"));
    }
}
