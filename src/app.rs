use laravel::foundation::ApplicationBuilder;
use laravel::head::{Head, Icon, ImageType, OgImage, OgType, TwitterCard};
use laravel::{Application, inertia, model};

use crate::config::analytics::Analytics;
use crate::http::middleware::{HandleInertiaRequests, example_middleware};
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
                    .og_image(OgImage::new("/ens/share.jpg").alt("Halaman depan En's Collections"))
                    .twitter_card(TwitterCard::SummaryLargeImage)
                    .theme_color("#ffffff")
                    .icon(Icon::new("/ens/favicon.png").mime(ImageType::Png)),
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
                web.append(inertia::middleware(HandleInertiaRequests))
                    .append(example_middleware);
            });
        })
}

pub fn create() -> Application {
    configure().create()
}
