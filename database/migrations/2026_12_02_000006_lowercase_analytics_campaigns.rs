use laravel::db::AnyTransaction;

/// Campaign, term and content were stored with their original case while filters compare
/// lowercase values, so mixed-case campaigns could never be filtered or drilled into.
pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.query("UPDATE analytics_sessions SET campaign = lower(campaign), term = lower(term), content = lower(content)")
        .statement()
        .await?;
    tx.query("UPDATE analytics_visitors SET first_campaign = lower(first_campaign)")
        .statement()
        .await?;

    // Case variants of one campaign collapse into a single rollup row; their metrics add up.
    tx.query(
        "INSERT INTO analytics_daily_stats (local_date, dimension, value, visitors, new_visitors, sessions,
             pageviews, engaged_sessions, bounces, duration_ms, engaged_ms, conversions, converted_sessions, updated_at)
         SELECT local_date, 'campaign_lowercased', lower(value), SUM(visitors), SUM(new_visitors), SUM(sessions),
             SUM(pageviews), SUM(engaged_sessions), SUM(bounces), SUM(duration_ms), SUM(engaged_ms),
             SUM(conversions), SUM(converted_sessions), MAX(updated_at)
         FROM analytics_daily_stats
         WHERE dimension = 'campaign'
         GROUP BY local_date, lower(value)",
    )
    .statement()
    .await?;
    tx.query("DELETE FROM analytics_daily_stats WHERE dimension = 'campaign'")
        .statement()
        .await?;
    tx.query("UPDATE analytics_daily_stats SET dimension = 'campaign' WHERE dimension = 'campaign_lowercased'")
        .statement()
        .await?;

    Ok(())
}
