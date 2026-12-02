use app::analytics::channel::{self, Utm, classify, parse_landing, parse_referrer};
use app::analytics::local_time::local_time;
use app::analytics::user_agent::{is_bot, parse};

fn own() -> Vec<String> {
    vec!["enscollections.test".to_owned()]
}

fn utm(source: &str, medium: &str) -> Utm {
    Utm {
        source: source.to_owned(),
        medium: medium.to_owned(),
        ..Utm::default()
    }
}

fn channel_of(utm: &Utm, click_id: &str, referrer: &str) -> String {
    classify(utm, click_id, referrer, &own()).channel
}

#[test]
fn click_ids_and_paid_mediums_are_paid() {
    assert_eq!(channel_of(&Utm::default(), "gclid", ""), "paid");
    let paid = classify(&Utm::default(), "gclid", "", &own());
    assert_eq!((paid.source.as_str(), paid.medium.as_str()), ("google", "cpc"));
    for medium in ["cpc", "ppc", "paid_social", "display", "ads"] {
        assert_eq!(channel_of(&utm("meta", medium), "", ""), "paid", "{medium}");
    }
}

#[test]
fn email_mediums_are_email() {
    for medium in ["email", "E-mail", "newsletter"] {
        assert_eq!(channel_of(&utm("mailchimp", medium), "", ""), "email");
    }
}

#[test]
fn social_mediums_and_sources_are_social() {
    assert_eq!(channel_of(&utm("partner", "social"), "", ""), "social");
    assert_eq!(channel_of(&utm("instagram", ""), "", ""), "social");
    assert_eq!(channel_of(&utm("IG", "bio"), "", ""), "social");
}

#[test]
fn any_other_utm_source_is_a_campaign() {
    let acquisition = classify(&utm(" Brosur ", "print"), "", "www.google.com", &own());
    assert_eq!(acquisition.channel, "campaign");
    assert_eq!(
        (acquisition.source.as_str(), acquisition.medium.as_str()),
        ("brosur", "print")
    );
}

#[test]
fn search_engine_referrers_are_organic_search() {
    for host in [
        "www.google.com",
        "google.co.id",
        "bing.com",
        "search.yahoo.com",
        "duckduckgo.com",
        "yandex.ru",
    ] {
        let acquisition = classify(&Utm::default(), "", host, &own());
        assert_eq!(acquisition.channel, "organic_search", "{host}");
        assert_eq!(acquisition.medium, "organic");
    }
    assert_eq!(
        classify(&Utm::default(), "", "www.google.com", &own()).source,
        "google.com"
    );
}

#[test]
fn social_referrers_are_social() {
    for host in [
        "l.facebook.com",
        "instagram.com",
        "t.co",
        "id.pinterest.com",
        "wa.me",
        "m.youtube.com",
    ] {
        assert_eq!(channel_of(&Utm::default(), "", host), "social", "{host}");
    }
}

#[test]
fn other_referrers_are_referrals_and_nothing_is_direct() {
    let referral = classify(&Utm::default(), "", "www.bridestory.com", &own());
    assert_eq!(
        (referral.channel.as_str(), referral.source.as_str()),
        ("referral", "bridestory.com")
    );
    let direct = classify(&Utm::default(), "", "", &own());
    assert_eq!(
        (direct.channel.as_str(), direct.source.as_str(), direct.medium.as_str()),
        ("direct", "(direct)", "(none)")
    );
}

#[test]
fn own_host_referrers_are_internal() {
    assert_eq!(channel_of(&Utm::default(), "", "www.enscollections.test"), "direct");
    assert_eq!(parse_referrer("https://enscollections.test/koleksi", &own()).host, "");
    let external = parse_referrer("https://www.Bridestory.com/vendor/ens?ref=1", &own());
    assert_eq!(
        (external.host.as_str(), external.path.as_str()),
        ("bridestory.com", "/vendor/ens")
    );
}

#[test]
fn landing_urls_keep_only_attribution_parameters() {
    let landing = parse_landing("https://enscollections.test/?utm_source=ig&utm_campaign=promo&gclid=abc&email=x@y.z");
    assert_eq!(landing.utm.source, "ig");
    assert_eq!(landing.utm.campaign, "promo");
    assert_eq!(landing.click_id, "gclid");
}

#[test]
fn channels_have_indonesian_labels() {
    assert_eq!(channel::label("organic_search"), "Pencarian organik");
    assert_eq!(channel::label("direct"), "Langsung");
    assert_eq!(channel::CHANNELS.len(), 7);
}

#[test]
fn iphone_is_mobile_ios_safari() {
    let agent = parse(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
        Some(390),
    );
    assert_eq!(
        (agent.device.as_str(), agent.os.as_str(), agent.browser.as_str()),
        ("mobile", "iOS", "Safari")
    );
    assert_eq!(agent.browser_version, "17");
}

#[test]
fn android_phones_are_mobile_and_android_tablets_are_tablets() {
    let phone = parse(
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36",
        None,
    );
    assert_eq!(
        (phone.device.as_str(), phone.os.as_str(), phone.browser.as_str()),
        ("mobile", "Android", "Chrome")
    );
    assert_eq!(phone.browser_version, "124");

    let tablet = parse(
        "Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        None,
    );
    assert_eq!((tablet.device.as_str(), tablet.os.as_str()), ("tablet", "Android"));
}

#[test]
fn ipads_are_tablets() {
    let agent = parse(
        "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
        None,
    );
    assert_eq!((agent.device.as_str(), agent.os.as_str()), ("tablet", "iOS"));
}

#[test]
fn desktop_browsers_are_desktop() {
    let windows = parse(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Some(1920),
    );
    assert_eq!(
        (windows.device.as_str(), windows.os.as_str(), windows.browser.as_str()),
        ("desktop", "Windows", "Chrome")
    );
    assert_eq!(windows.os_version, "10");

    let mac = parse(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
        None,
    );
    assert_eq!(
        (mac.device.as_str(), mac.os.as_str(), mac.browser.as_str()),
        ("desktop", "macOS", "Safari")
    );
}

#[test]
fn bots_are_detected() {
    assert!(is_bot(
        "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
    ));
    assert!(is_bot("facebookexternalhit/1.1"));
    assert!(is_bot("WhatsApp/2.23.20.0"));
    assert!(is_bot("curl/8.4.0"));
    assert!(is_bot("Mozilla/5.0 HeadlessChrome/124.0"));
    assert!(is_bot(""));
    assert!(!is_bot(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148"
    ));
}

#[test]
fn local_time_crosses_midnight_in_jakarta() -> laravel::Result<()> {
    let late = local_time("2026-12-01T16:30:00Z".parse()?, "Asia/Jakarta")?;
    assert_eq!((late.date.as_str(), late.hour, late.dow), ("2026-12-01", 23, 2));
    let early = local_time("2026-12-01T17:30:00Z".parse()?, "Asia/Jakarta")?;
    assert_eq!((early.date.as_str(), early.hour, early.dow), ("2026-12-02", 0, 3));
    Ok(())
}
