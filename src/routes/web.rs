use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::head::{Head, Robots};
use laravel::prelude::*;

use crate::http::handlers::{
    about, account, account_passwords, analytics, article_categories, article_category_positions, article_images,
    article_previews, articles, guides, home, llms, news, news_categories, news_feed, privacy, ring_sizes, robots,
    season_schedules, seasons, sessions, sitemap, stores, user_passwords, users,
};
use crate::http::middleware::{ensure_permission, private_pages};
use crate::models::{Article, Permission};

pub fn routes(route: &mut Router) {
    route.get("/", home::show).with_head(
        Head::new()
            .exact_title("En's Collections: toko emas dan berlian di Cirebon dan Bandung")
            .description(
                "Cincin lamaran, cincin nikah, berlian bersertifikat GIA, custom D'Yours, dan emas En's Gold di Cirebon \
                 (Karanggetas, CSB Mall) dan Bandung (PVJ).",
            )
            .og_description(
                "Cincin lamaran, cincin nikah, dan perhiasan berlian di Cirebon (Karanggetas, CSB Mall) dan Bandung \
                 (Paris Van Java). Chat lewat WhatsApp.",
            ),
    );

    route.get("/store/{store}", stores::show);
    route.get(about::PATH, about::show);
    route.get(guides::INDEX_PATH, guides::index);
    route.get("/panduan/{guide}", guides::show);
    route.get(ring_sizes::PATH, ring_sizes::index);

    route.get(Article::INDEX_PATH, news::index);
    route.get(news::FEED_PATH, news_feed::show);
    route.get("/berita/kategori/{category}", news_categories::show);
    route.get("/berita/{article:slug}", news::show);

    route
        .get("/privasi", privacy::show)
        .with_head(Head::new().title("Kebijakan Privasi").description(
            "Cara En's Collections mengukur kunjungan situs secara anonim dan menghormati pilihan cookie Anda.",
        ));

    route.get("/robots.txt", robots::show);
    route.get("/sitemap.xml", sitemap::show);
    route.get("/llms.txt", llms::show);
    route.get("/llms-full.txt", llms::full);

    route
        .middleware(private_pages)
        .with_head(Head::new().robots([Robots::NoIndex, Robots::NoFollow]))
        .group(|route| {
            route.middleware(RedirectIfAuthenticated).group(|route| {
                route
                    .get("/login", sessions::create)
                    .with_head(Head::new().title("Masuk"));
                route.post("/login", sessions::store);
            });

            route.post("/logout", sessions::destroy).middleware(Authenticate);

            route
                .prefix("/analytics")
                .middleware(Authenticate)
                .middleware(ensure_permission(Permission::AnalyticsView))
                .with_head(Head::new().title_template("%s · Analitik En's Collections"))
                .group(|route| {
                    route
                        .get("/", analytics::overview::index)
                        .with_head(Head::new().title("Ringkasan"));
                    route
                        .get("/realtime", analytics::realtime::index)
                        .with_head(Head::new().title("Saat ini"));
                    route
                        .get("/acquisition", analytics::acquisition::index)
                        .with_head(Head::new().title("Akuisisi"));
                    route
                        .get("/behavior", analytics::behavior::index)
                        .with_head(Head::new().title("Perilaku"));
                    route
                        .get("/audience", analytics::audience::index)
                        .with_head(Head::new().title("Audiens"));
                    route
                        .get("/conversions", analytics::conversions::index)
                        .with_head(Head::new().title("Konversi"));
                    route
                        .get("/visitors", analytics::visitors::index)
                        .with_head(Head::new().title("Pengunjung"));
                    route
                        .get("/visitors/{analytics_visitor}", analytics::visitors::show)
                        .with_head(Head::new().title("Detail pengunjung"));
                    route
                        .get("/settings", analytics::settings::index)
                        .with_head(Head::new().title("Pengaturan"));
                    route
                        .get("/export", analytics::exports::show)
                        .middleware(ensure_permission(Permission::AnalyticsExport));
                });

            // Every signed-in user manages their own account, including roles with no dashboard access.
            route
                .prefix("/account")
                .middleware(Authenticate)
                .with_head(Head::new().title_template("%s · En's Collections"))
                .group(|route| {
                    route.get("/", account::show).with_head(Head::new().title("Akun"));
                    route.patch("/", account::update);
                    route.put("/password", account_passwords::update);
                });

            // Managing who can sign in is not part of the analytics reports, so it has its own top-level path.
            route
                .prefix("/users")
                .middleware(Authenticate)
                .middleware(ensure_permission(Permission::UsersManage))
                .with_head(Head::new().title_template("%s · En's Collections"))
                .group(|route| {
                    route.get("/", users::index).with_head(Head::new().title("Pengguna"));
                    route.post("/", users::store);
                    route.patch("/{user}", users::update);
                    route.delete("/{user}", users::destroy);
                    route.put("/{user}/password", user_passwords::update);
                });

            // Writing news: its own area, so an editor never needs the analytics reports.
            route
                .prefix("/articles")
                .middleware(Authenticate)
                .middleware(ensure_permission(Permission::NewsManage))
                .with_head(Head::new().title_template("%s · En's Collections"))
                .group(|route| {
                    route.get("/", articles::index).with_head(Head::new().title("Berita"));
                    route
                        .get("/create", articles::create)
                        .with_head(Head::new().title("Tulis berita"));
                    route.post("/", articles::store);
                    route.post("/images", article_images::store);
                    route
                        .get("/categories", article_categories::index)
                        .with_head(Head::new().title("Kategori berita"));
                    route.post("/categories", article_categories::store);
                    route.put("/categories/{news_category}", article_categories::update);
                    route.delete("/categories/{news_category}", article_categories::destroy);
                    route.put(
                        "/categories/{news_category}/position",
                        article_category_positions::update,
                    );
                    route
                        .get("/{article}/edit", articles::edit)
                        .with_head(Head::new().title("Ubah berita"));
                    route.put("/{article}", articles::update);
                    route.delete("/{article}", articles::destroy);
                });

            // The themes the home page wears and when: website content, so the people who write the news run it.
            route
                .prefix("/seasons")
                .middleware(Authenticate)
                .middleware(ensure_permission(Permission::SeasonsManage))
                .with_head(Head::new().title_template("%s · En's Collections"))
                .group(|route| {
                    route
                        .get("/", seasons::index)
                        .with_head(Head::new().title("Tema musiman"));
                    route.post("/", seasons::store);
                    route.put("/{season_theme}", seasons::update);
                    route.delete("/{season_theme}", seasons::destroy);
                    route.put("/{season_theme}/schedule", season_schedules::update);
                    route.delete("/{season_theme}/schedule", season_schedules::destroy);
                });

            route
                .get("/berita/pratinjau/{article}", article_previews::show)
                .middleware(Authenticate)
                .middleware(ensure_permission(Permission::NewsManage));

            // Old bookmarks of the user list keep working.
            route.permanent_redirect("/analytics/users", "/users");
        });

    route.fallback(async || laravel::abort(404));
}
