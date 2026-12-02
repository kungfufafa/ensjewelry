use laravel::foundation::ApplicationBuilder;
use laravel::head::{Head, Icon, ImageType, OgImage, OgType, TwitterCard};
use laravel::{Application, inertia, model};

use crate::config::analytics::Analytics;
use crate::http::middleware::{HandleInertiaRequests, example_middleware, redirect_trailing_slash};
use crate::models::User;
use crate::routes;

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(laravel::db::migrations!("database/migrations"))
        .with_schema(laravel::db::schema!("database/schema"))
        .with_auth(|auth, _| {
            auth.session::<model::Users<User>>();
        })
        .with_routing(|routing, _| {
            routing
                .web(routes::web::routes)
                .api(routes::api::routes)
                .channels(routes::channels::routes)
                .health("/up");
        })
        .with_head(|head, config| {
            head.defaults(
                Head::new()
                    .og_type(OgType::Website)
                    .og_site_name(&config.app.name)
                    .og_locale("id_ID")
                    .canonical()
                    .og_image(
                        OgImage::new("/ens/share-card.jpg")
                            .alt("En's Collections, toko emas dan berlian di Cirebon dan Bandung")
                            .size(1200, 630)
                            .mime(ImageType::Jpeg),
                    )
                    .twitter_card(TwitterCard::SummaryLargeImage)
                    .theme_color("#ffffff")
                    .icon(Icon::new("/ens/favicon.png").mime(ImageType::Png))
                    .apple_touch_icon(Icon::new("/ens/apple-touch-icon.png").sizes("180x180")),
            );
        })
        .with_middleware(|middleware, config| {
            let proxies = &config.section::<Analytics>().trusted_proxies;
            if !proxies.is_empty()
                && let Err(error) = middleware.try_trust_proxies(proxies)
            {
                tracing::warn!(%error, "TRUSTED_PROXIES is invalid; trusting no proxies");
            }

            middleware.web(|web| {
                web.append(redirect_trailing_slash)
                    .append(inertia::middleware(HandleInertiaRequests))
                    .append(example_middleware);
            });
        })
}

pub fn create() -> Application {
    configure().create()
}
