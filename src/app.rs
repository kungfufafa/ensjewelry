use laravel::foundation::ApplicationBuilder;
use laravel::head::{Feed, Head, Icon, ImagePreview, ImageType, Link, OgImage, OgType, Robots, TwitterCard};
use laravel::http::middleware::TokenMismatch;
use laravel::prelude::*;
use laravel::{Application, inertia, model};

use crate::config::analytics::Analytics;
use crate::http::handlers::news::{FEED_PATH, FEED_TITLE};
use crate::http::middleware::{
    HandleInertiaRequests, redirect_to_canonical_host, redirect_trailing_slash, security_headers,
};
use crate::models::User;
use crate::routes;

laravel::db::migrations!(fn migrations = "database/migrations");

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(migrations())
        .with_schema(laravel::db::schema!("database/schema"))
        .with_auth(|auth, _| {
            auth.session::<model::Users<User>>();
        })
        .with_routing(|routing, _| {
            routing
                .web(routes::web::routes)
                .api(routes::api::routes)
                .channels(routes::channels::routes)
                // The built-in health route skips global middleware; keep /up outside the web group.
                .routes(|route| {
                    route.get("/up", async || "OK");
                });
        })
        .with_head(|head, config| {
            let origin = config.app.url.trim_end_matches('/');

            head.defaults(
                Head::new()
                    .og_type(OgType::Website)
                    .og_site_name(&config.app.name)
                    .og_locale("id_ID")
                    .canonical()
                    .robots([Robots::MaxImagePreview(ImagePreview::Large)])
                    .og_image(
                        OgImage::new(format!("{origin}/ens/share-card.jpg"))
                            .alt("En's Collections, toko emas dan berlian di Cirebon dan Bandung")
                            .size(1200, 630)
                            .mime(ImageType::Jpeg),
                    )
                    .twitter_card(TwitterCard::SummaryLargeImage)
                    .feed(Feed::rss(format!("{origin}{FEED_PATH}")).title(FEED_TITLE))
                    .link(
                        Link::new("alternate", format!("{origin}/llms.txt"))
                            .attr("type", "text/plain")
                            .attr("title", format!("{} (llms.txt)", config.app.name)),
                    )
                    .theme_color("#ffffff")
                    .icon(Icon::new("/ens/favicon.png").mime(ImageType::Png))
                    .apple_touch_icon(Icon::new("/ens/apple-touch-icon.png").sizes("180x180")),
            );

            head.errors(Head::new().robots([Robots::NoIndex, Robots::Follow]));
            for (status, title) in [
                (403, "Akses ditolak"),
                (404, "Halaman tidak ditemukan"),
                (429, "Terlalu banyak permintaan"),
                (500, "Terjadi kesalahan"),
                (503, "Sedang dalam perbaikan"),
            ] {
                head.error(status, Head::new().title(title));
            }
        })
        .with_errors(|errors, _| {
            // A form left open past the session lifetime fails CSRF; send the visitor back to it instead
            // of a dead end. Non-Inertia clients still receive the original CSRF response.
            errors.respond(|response, error, request| {
                if error.is::<TokenMismatch>() && request.header("X-Inertia").is_some() {
                    return Redirect::back()
                        .status(303)
                        .with("status", "Sesi berakhir. Coba lagi.")
                        .into_response();
                }

                response
            });
        })
        .with_middleware(|middleware, config| {
            let proxies = &config.section::<Analytics>().trusted_proxies;
            if !proxies.is_empty()
                && let Err(error) = middleware.try_trust_proxies(proxies)
            {
                tracing::warn!(%error, "TRUSTED_PROXIES is invalid; trusting no proxies");
            }

            middleware.append(security_headers);
            middleware.web(|web| {
                web.append(redirect_to_canonical_host)
                    .append(redirect_trailing_slash)
                    .append(inertia::middleware(HandleInertiaRequests));
            });
        })
}

pub fn create() -> Application {
    configure().create()
}
