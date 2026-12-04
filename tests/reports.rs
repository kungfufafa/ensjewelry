mod support;

use app::analytics::reports::{FilterQuery, ReportFilters, behavior, conversions, stats, visitors};
use app::analytics::rollup;
use app::models::{AnalyticsEvent, AnalyticsSession, AnalyticsVisitor};
use laravel::db::{self, col};
use laravel::testing::prelude::*;
use laravel::time::civil;
use support::dataset::{self, VISITOR_A, VISITOR_B, VISITOR_C, report_now};

fn today() -> civil::Date {
    civil::date(2026, 12, 2)
}

/// Monday 30 November to today (Wednesday 2 December), compared with the three days before.
fn range(query: FilterQuery) -> ReportFilters {
    ReportFilters::resolve(
        &FilterQuery {
            period: Some("custom".to_owned()),
            from: Some(civil::date(2026, 11, 30)),
            to: Some(today()),
            ..query
        },
        today(),
    )
    .expect("valid filters")
}

fn filters() -> ReportFilters {
    range(FilterQuery::default())
}

fn raw(filters: &ReportFilters) -> ReportFilters {
    ReportFilters {
        rollups: false,
        ..filters.clone()
    }
}

async fn setup(app: &Application) -> laravel::Result<()> {
    app.travel_to(report_now());
    dataset::seed().await
}

#[laravel::test]
async fn kpis_count_the_range_and_compare_with_the_previous_window(app: Application) -> laravel::Result<()> {
    setup(&app).await?;

    let kpis = stats::kpis(&filters()).await?;

    assert_eq!(kpis.sessions.value, 4.0);
    assert_eq!(kpis.sessions.previous, Some(1.0));
    assert_eq!(kpis.sessions.delta, Some(3.0));
    assert_eq!(kpis.sessions.series, [1.0, 2.0, 1.0]);
    assert_eq!(kpis.pageviews.value, 5.0);
    assert_eq!(kpis.pageviews.series, [2.0, 2.0, 1.0]);
    assert_eq!(kpis.pageviews.delta, Some(4.0));
    // Visitor A on Monday (23:30 WIB) and again on Tuesday (00:30 WIB) counts once per day.
    assert_eq!(kpis.total_visitors.value, 4.0);
    assert_eq!(kpis.total_visitors.series, [1.0, 2.0, 1.0]);
    assert_eq!(kpis.unique_visitors.value, 3.0);
    assert_eq!(kpis.new_visitors.value, 3.0);
    assert_eq!(kpis.returning_visitors.value, 1.0);
    assert_eq!(kpis.returning_visitors.previous, Some(0.0));
    assert_eq!(kpis.returning_visitors.delta, None);
    assert_eq!(kpis.returning_visitors.series, [0.0, 1.0, 0.0]);
    // 120 s + 90 s + the engaged time of the two single-page sessions (5 s, 2 s), over 4 sessions.
    assert_eq!(kpis.avg_duration_ms.value, 54_250.0);
    assert_eq!(kpis.avg_duration_ms.previous, Some(3_000.0));
    assert_eq!(kpis.bounce_rate.value, 0.5);
    assert_eq!(kpis.bounce_rate.delta, Some(-0.5));
    assert_eq!(kpis.engagement_rate.value, 0.5);
    assert_eq!(kpis.conversions.value, 1.0);
    assert_eq!(kpis.conversions.series, [0.0, 1.0, 0.0]);
    assert_eq!(kpis.conversion_rate.value, 0.25);
    assert_eq!(kpis.anonymous_share, 0.25);

    let none = stats::kpis(&range(FilterQuery {
        compare: Some("none".to_owned()),
        ..FilterQuery::default()
    }))
    .await?;
    assert_eq!((none.sessions.previous, none.sessions.delta), (None, None));
    Ok(())
}

#[laravel::test]
async fn hourly_kpis_total_the_same_as_daily_kpis(app: Application) -> laravel::Result<()> {
    setup(&app).await?;

    let yesterday = |granularity: &str| {
        ReportFilters::resolve(
            &FilterQuery {
                period: Some("yesterday".to_owned()),
                granularity: Some(granularity.to_owned()),
                ..FilterQuery::default()
            },
            today(),
        )
    };
    let hourly = stats::kpis(&yesterday("hour")?).await?;
    let daily = stats::kpis(&yesterday("day")?).await?;

    assert_eq!(hourly.sessions.series.len(), 24);
    assert_eq!(daily.sessions.series.len(), 1);
    let totals = |kpis: &stats::Kpis| {
        [
            &kpis.total_visitors,
            &kpis.unique_visitors,
            &kpis.sessions,
            &kpis.pageviews,
            &kpis.conversions,
        ]
        .map(|kpi| (kpi.value, kpi.previous))
    };
    assert_eq!(totals(&hourly), totals(&daily));
    assert_eq!(hourly.sessions.value, 2.0);
    Ok(())
}

#[laravel::test]
async fn trends_bucket_by_hour_day_week_and_month(app: Application) -> laravel::Result<()> {
    setup(&app).await?;

    let daily = stats::trend(&filters()).await?;
    assert_eq!(daily.granularity, "day");
    let days: Vec<(&str, i64, i64, i64)> = daily
        .points
        .iter()
        .map(|point| (point.date.as_str(), point.sessions, point.pageviews, point.conversions))
        .collect();
    assert_eq!(
        days,
        [
            ("2026-11-30", 1, 2, 0),
            ("2026-12-01", 2, 2, 1),
            ("2026-12-02", 1, 1, 0)
        ]
    );
    let previous: Vec<(&str, i64)> = daily
        .comparison
        .iter()
        .map(|point| (point.date.as_str(), point.sessions))
        .collect();
    assert_eq!(previous, [("2026-11-27", 0), ("2026-11-28", 1), ("2026-11-29", 0)]);

    let hourly = stats::trend(&ReportFilters::resolve(
        &FilterQuery {
            period: Some("yesterday".to_owned()),
            ..FilterQuery::default()
        },
        today(),
    )?)
    .await?;
    assert_eq!(hourly.granularity, "hour");
    assert_eq!(hourly.points.len(), 24);
    let busy: Vec<(&str, i64, i64)> = hourly
        .points
        .iter()
        .filter(|point| point.sessions > 0)
        .map(|point| (point.date.as_str(), point.sessions, point.conversions))
        .collect();
    assert_eq!(busy, [("2026-12-01T00:00", 1, 1), ("2026-12-01T10:00", 1, 0)]);

    let month_range = |granularity: &str| FilterQuery {
        period: Some("custom".to_owned()),
        from: Some(civil::date(2026, 11, 1)),
        to: Some(today()),
        granularity: Some(granularity.to_owned()),
        ..FilterQuery::default()
    };
    let weekly = stats::trend(&ReportFilters::resolve(&month_range("week"), today())?).await?;
    let weeks: Vec<(&str, i64)> = weekly
        .points
        .iter()
        .map(|point| (point.date.as_str(), point.sessions))
        .collect();
    assert_eq!(
        weeks,
        [
            ("2026-10-26", 0),
            ("2026-11-02", 0),
            ("2026-11-09", 0),
            ("2026-11-16", 0),
            ("2026-11-23", 1),
            ("2026-11-30", 4)
        ]
    );
    let monthly = stats::trend(&ReportFilters::resolve(&month_range("month"), today())?).await?;
    let months: Vec<(&str, i64, i64)> = monthly
        .points
        .iter()
        .map(|point| (point.date.as_str(), point.sessions, point.pageviews))
        .collect();
    assert_eq!(months, [("2026-11-01", 2, 3), ("2026-12-01", 3, 3)]);
    Ok(())
}

#[laravel::test]
async fn the_heatmap_uses_local_weekday_and_hour(app: Application) -> laravel::Result<()> {
    setup(&app).await?;

    let heatmap = stats::heatmap(&filters()).await?;

    assert_eq!(heatmap.cells.len(), 168);
    let busy: Vec<(i64, i64, i64)> = heatmap
        .cells
        .iter()
        .filter(|cell| cell.sessions > 0)
        .map(|cell| (cell.dow, cell.hour, cell.sessions))
        .collect();
    assert_eq!(busy, [(1, 23, 1), (2, 0, 1), (2, 10, 1), (3, 9, 1)]);
    assert_eq!(heatmap.max, 1);
    Ok(())
}

#[laravel::test]
async fn channel_source_and_campaign_tables(app: Application) -> laravel::Result<()> {
    setup(&app).await?;
    let filters = filters();

    let channels = stats::breakdown(&filters, "channel").await?;
    let rows: Vec<(&str, &str, i64, i64)> = channels
        .iter()
        .map(|row| {
            (
                row.value.as_str(),
                row.label.as_str(),
                row.metrics.sessions,
                row.metrics.conversions,
            )
        })
        .collect();
    assert_eq!(
        rows,
        [
            ("direct", "Langsung", 1, 0),
            ("organic_search", "Pencarian organik", 1, 0),
            ("paid", "Iklan berbayar", 1, 1),
            ("social", "Media sosial", 1, 0),
        ]
    );
    assert_eq!(channels[2].metrics.share, 0.25);
    assert_eq!(channels[2].metrics.conversion_rate, 1.0);

    let sources = stats::sources(&filters).await?;
    let google: Vec<(&str, &str, i64)> = sources
        .iter()
        .filter(|row| row.source == "google")
        .map(|row| (row.source.as_str(), row.medium.as_str(), row.metrics.sessions))
        .collect();
    assert_eq!(google, [("google", "cpc", 1), ("google", "organic", 1)]);

    let campaigns = stats::campaigns(&filters).await?;
    assert_eq!(campaigns.len(), 1);
    assert_eq!(
        (
            campaigns[0].campaign.as_str(),
            campaigns[0].source.as_str(),
            campaigns[0].medium.as_str()
        ),
        ("desember", "google", "cpc")
    );
    assert_eq!(
        (campaigns[0].metrics.sessions, campaigns[0].metrics.conversions),
        (1, 1)
    );

    let devices = stats::breakdown(&filters, "device").await?;
    let devices: Vec<(&str, &str, i64)> = devices
        .iter()
        .map(|row| (row.value.as_str(), row.label.as_str(), row.metrics.sessions))
        .collect();
    assert_eq!(devices, [("mobile", "Seluler", 3), ("desktop", "Desktop", 1)]);
    Ok(())
}

#[laravel::test]
async fn pages_entries_exits_and_the_funnel(app: Application) -> laravel::Result<()> {
    setup(&app).await?;
    let filters = filters();

    let pages = behavior::pages(&filters).await?;
    let pages: Vec<(&str, i64, i64, i64, i64)> = pages
        .iter()
        .map(|page| {
            (
                page.path.as_str(),
                page.views,
                page.unique_visitors,
                page.entries,
                page.exits,
            )
        })
        .collect();
    assert_eq!(pages, [("/", 3, 3, 3, 2), ("/koleksi", 2, 1, 1, 2)]);

    let entries = stats::breakdown(&filters, "entry_path").await?;
    let entries: Vec<(&str, i64)> = entries
        .iter()
        .map(|row| (row.value.as_str(), row.metrics.sessions))
        .collect();
    assert_eq!(entries, [("/", 3), ("/koleksi", 1)]);
    let exits = stats::breakdown(&filters, "exit_path").await?;
    let exits: Vec<(&str, i64)> = exits
        .iter()
        .map(|row| (row.value.as_str(), row.metrics.sessions))
        .collect();
    assert_eq!(exits, [("/", 2), ("/koleksi", 2)]);

    let funnel = conversions::funnel(&filters).await?;
    let steps: Vec<(&str, i64, i64)> = funnel
        .iter()
        .map(|step| (step.key.as_str(), step.sessions, step.drop_off))
        .collect();
    assert_eq!(
        steps,
        [("visit", 4, 0), ("collection", 2, 2), ("cta", 1, 1), ("whatsapp", 1, 0)]
    );
    assert_eq!(funnel[2].rate_from_start, 0.25);
    assert_eq!(funnel[2].rate_from_previous, 0.5);

    let goals = conversions::goals(&filters).await?;
    let whatsapp = goals.iter().find(|goal| goal.key == "whatsapp").expect("whatsapp goal");
    assert_eq!((whatsapp.conversions, whatsapp.converted_sessions), (1, 1));
    assert_eq!(whatsapp.conversion_rate, 0.25);
    assert_eq!(whatsapp.previous_conversions, Some(0));
    assert_eq!(whatsapp.delta, None);

    let interactions = behavior::interactions(&filters).await?;
    let clicks: Vec<(&str, &str, i64)> = interactions
        .iter()
        .map(|row| (row.name.as_str(), row.goal.as_str(), row.clicks))
        .collect();
    assert_eq!(clicks, [("cta_click", "", 1), ("whatsapp_click", "whatsapp", 1)]);
    Ok(())
}

#[laravel::test]
async fn segment_filters_narrow_every_block(app: Application) -> laravel::Result<()> {
    setup(&app).await?;

    let paid = range(FilterQuery {
        channel: Some("Paid".to_owned()),
        ..FilterQuery::default()
    });
    let kpis = stats::kpis(&paid).await?;
    assert_eq!(
        (kpis.sessions.value, kpis.pageviews.value, kpis.conversions.value),
        (1.0, 1.0, 1.0)
    );

    let desktop_new = range(FilterQuery {
        device: Some("desktop".to_owned()),
        visitor_type: Some("new".to_owned()),
        ..FilterQuery::default()
    });
    assert_eq!(stats::kpis(&desktop_new).await?.sessions.value, 1.0);

    let converted = range(FilterQuery {
        goal: Some("whatsapp".to_owned()),
        ..FilterQuery::default()
    });
    let kpis = stats::kpis(&converted).await?;
    assert_eq!((kpis.sessions.value, kpis.unique_visitors.value), (1.0, 1.0));
    let pages = behavior::pages(&converted).await?;
    assert_eq!(pages.len(), 1);
    assert_eq!(pages[0].path, "/koleksi");
    Ok(())
}

#[laravel::test]
async fn rollups_answer_past_days_exactly_like_raw_rows(app: Application) -> laravel::Result<()> {
    setup(&app).await?;
    rollup::rollup(civil::date(2026, 11, 27), civil::date(2026, 12, 1)).await?;

    for filters in [
        filters(),
        range(FilterQuery {
            channel: Some("paid".to_owned()),
            ..FilterQuery::default()
        }),
        range(FilterQuery {
            visitor_type: Some("returning".to_owned()),
            ..FilterQuery::default()
        }),
        range(FilterQuery {
            device: Some("mobile".to_owned()),
            country: Some("id".to_owned()),
            ..FilterQuery::default()
        }),
    ] {
        assert_eq!(stats::kpis(&filters).await?, stats::kpis(&raw(&filters)).await?);
        assert_eq!(stats::trend(&filters).await?, stats::trend(&raw(&filters)).await?);
        for dimension in ["channel", "source", "device", "entry_path", "returning"] {
            assert_eq!(
                stats::breakdown(&filters, dimension).await?,
                stats::breakdown(&raw(&filters), dimension).await?,
                "{dimension}"
            );
        }
        assert_eq!(
            stats::new_vs_returning(&filters).await?,
            stats::new_vs_returning(&raw(&filters)).await?
        );
    }

    // Past days are now read from the rollups: dropping their raw events doesn't move pageviews.
    db::table("analytics_events")
        .filter(col("local_date").lt("2026-12-02"))
        .delete()
        .await?;
    let filters = filters();
    assert_eq!(stats::kpis(&filters).await?.pageviews.value, 5.0);
    assert_eq!(stats::kpis(&raw(&filters)).await?.pageviews.value, 1.0);
    Ok(())
}

#[laravel::test]
async fn days_without_rollups_fall_back_to_raw_rows(app: Application) -> laravel::Result<()> {
    setup(&app).await?;
    rollup::rollup(civil::date(2026, 11, 30), civil::date(2026, 11, 30)).await?;

    let filters = filters();
    assert_eq!(stats::kpis(&filters).await?, stats::kpis(&raw(&filters)).await?);
    assert_eq!(stats::kpis(&filters).await?.sessions.value, 4.0);
    Ok(())
}

#[laravel::test]
async fn the_visitor_list_searches_sorts_filters_and_pages(app: Application) -> laravel::Result<()> {
    setup(&app).await?;
    let ids = |page: &laravel::pagination::Paginator<visitors::VisitorRow>| -> Vec<String> {
        page.items().iter().map(|row| row.id.clone()).collect()
    };

    let page = visitors::list(&filters()).await?;
    assert_eq!(ids(&page), [VISITOR_C, VISITOR_B, VISITOR_A]);
    assert_eq!(page.total(), 3);

    let search = |q: &str| {
        range(FilterQuery {
            q: Some(q.to_owned()),
            ..FilterQuery::default()
        })
    };
    assert_eq!(ids(&visitors::list(&search("BAND")).await?), [VISITOR_B]);
    assert_eq!(ids(&visitors::list(&search("aaaaaaaa")).await?), [VISITOR_A]);
    assert_eq!(ids(&visitors::list(&search("0000-4000")).await?), Vec::<String>::new());

    let by_sessions = range(FilterQuery {
        sort: Some("sessions".to_owned()),
        dir: Some("desc".to_owned()),
        ..FilterQuery::default()
    });
    assert_eq!(ids(&visitors::list(&by_sessions).await?)[0], VISITOR_A);

    let converted = |value: &str| {
        range(FilterQuery {
            converted: Some(value.to_owned()),
            ..FilterQuery::default()
        })
    };
    assert_eq!(ids(&visitors::list(&converted("yes")).await?), [VISITOR_A]);
    assert_eq!(ids(&visitors::list(&converted("no")).await?), [VISITOR_C, VISITOR_B]);

    let desktop = range(FilterQuery {
        device: Some("desktop".to_owned()),
        ..FilterQuery::default()
    });
    assert_eq!(ids(&visitors::list(&desktop).await?), [VISITOR_B]);

    for _ in 0..25 {
        let visitor = AnalyticsVisitor::factory().create().await?;
        AnalyticsSession::factory().create().visitor_id(&visitor.id).await?;
    }
    let second = range(FilterQuery {
        page: Some(2),
        ..FilterQuery::default()
    });
    let page = visitors::list(&second).await?;
    assert_eq!(page.total(), 28);
    assert_eq!(page.items().len(), 3);
    assert_eq!(ids(&page).last().map(String::as_str), Some(VISITOR_A));
    Ok(())
}

#[laravel::test]
async fn visitor_stats_span_the_whole_history(app: Application) -> laravel::Result<()> {
    setup(&app).await?;
    let visitor = AnalyticsVisitor::factory().create().await?;
    for (started, duration, pageviews, engaged) in [
        ("2026-11-25T03:00:00Z", 30_000, 1, 0),
        ("2026-11-30T03:00:00Z", 10_000, 1, 40_000),
        ("2026-12-02T03:00:00Z", 50_000, 3, 80_000),
    ] {
        AnalyticsSession::factory()
            .started_at(dataset::at(started), duration)
            .create()
            .visitor_id(&visitor.id)
            .pageviews(pageviews)
            .engaged_ms(engaged)
            .await?;
    }

    let stats = visitors::stats(&visitor).await?;
    assert_eq!(stats.active_weeks, 2);
    assert_eq!(stats.frequency, 1.5);
    assert_eq!(stats.avg_session_duration_ms, 40_000.0);

    let newcomer = AnalyticsVisitor::factory().create().await?;
    let stats = visitors::stats(&newcomer).await?;
    assert_eq!(stats.active_weeks, 0);
    assert_eq!(stats.frequency, 0.0);
    assert_eq!(stats.avg_session_duration_ms, 0.0);
    Ok(())
}

#[laravel::test]
async fn navigation_flows_skip_repeated_views_of_the_same_page(app: Application) -> laravel::Result<()> {
    setup(&app).await?;
    // A reload of /koleksi in S1 and of / in S3: a page followed by itself is not a transition.
    for (session, visitor, path) in [("s1", VISITOR_A, "/koleksi"), ("s3", VISITOR_B, "/")] {
        AnalyticsEvent::factory()
            .occurred_at(dataset::at("2026-12-01T03:00:10Z"))
            .create()
            .session_id(session)
            .visitor_id(visitor)
            .path(path)
            .sequence(if session == "s1" { 3 } else { 2 })
            .await?;
    }

    let flows = behavior::flows(&filters()).await?;
    let flows: Vec<(&str, &str, i64)> = flows
        .iter()
        .map(|flow| (flow.from_path.as_str(), flow.to_path.as_str(), flow.transitions))
        .collect();
    assert_eq!(flows, [("/", "/koleksi", 1)]);
    Ok(())
}

#[laravel::test]
async fn the_journey_orders_days_sessions_and_events(app: Application) -> laravel::Result<()> {
    setup(&app).await?;
    let visitor = AnalyticsVisitor::find_or_fail(VISITOR_A.to_owned()).await?;

    let journey = visitors::journey(&visitor).await?;

    let days: Vec<&str> = journey.iter().map(|day| day.date.as_str()).collect();
    assert_eq!(days, ["2026-12-01", "2026-11-30"]);
    let monday = &journey[1].sessions[0];
    let paths: Vec<&str> = monday.events.iter().map(|event| event.path.as_str()).collect();
    assert_eq!(paths, ["/", "/koleksi"]);
    let tuesday: Vec<&str> = journey[0].sessions[0]
        .events
        .iter()
        .map(|event| event.kind.as_str())
        .collect();
    assert_eq!(tuesday, ["pageview", "section", "click"]);
    assert!(journey[0].sessions[0].converted);

    let stats = visitors::stats(&visitor).await?;
    assert_eq!(stats.active_weeks, 1);
    assert_eq!(stats.frequency, 2.0);
    assert_eq!(stats.avg_session_duration_ms, 105_000.0);

    let visitor_c = AnalyticsVisitor::find_or_fail(VISITOR_C.to_owned()).await?;
    assert_eq!(visitors::journey(&visitor_c).await?[0].date, "2026-12-02");
    Ok(())
}

#[laravel::test]
async fn mixed_case_campaigns_can_be_filtered_by_their_own_value(app: Application) -> laravel::Result<()> {
    app.travel_to(report_now());
    let mut hit = support::pageview("granted", "abcd1234efgh5678");
    hit["u"] = json!("https://enscollections.test/?utm_source=Newsletter&utm_medium=Email&utm_campaign=Promo_Desember");
    support::hit(&app, hit).await.assert_no_content();

    let campaigns = stats::campaigns(&filters()).await?;
    assert_eq!(campaigns.len(), 1);
    assert_eq!(campaigns[0].campaign, "promo_desember");

    let segment = range(FilterQuery {
        campaign: Some("Promo_Desember".to_owned()),
        ..FilterQuery::default()
    });
    assert_eq!(stats::kpis(&segment).await?.sessions.value, 1.0);
    assert_eq!(stats::kpis(&raw(&segment)).await?.sessions.value, 1.0);
    Ok(())
}
