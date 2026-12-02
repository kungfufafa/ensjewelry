use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::head::{Head, Robots};
use laravel::prelude::*;

use crate::http::handlers::{analytics, sessions};
use crate::http::middleware::{ensure_permission, private_pages};
use crate::models::Permission;

pub fn routes(route: &mut Router) {
    route.inertia("/", "Home").with_head(
        Head::new()
            .exact_title("En's Collections: toko emas dan berlian di Cirebon dan Bandung")
            .description(
                "Cincin lamaran, cincin nikah, perhiasan berlian, dan emas En's Gold di tiga showroom: \
                 Karanggetas dan CSB Mall di Cirebon, Paris Van Java di Bandung.",
            )
            .og_description("Cincin lamaran, cincin nikah, dan perhiasan berlian di tiga showroom En's Collections."),
    );

    route
        .inertia("/privasi", "Privacy")
        .with_head(Head::new().title("Kebijakan Privasi").description(
            "Cara En's Collections mengukur kunjungan situs secara anonim dan menghormati pilihan cookie Anda.",
        ));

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
                        .with_head(Head::new().title("Real-time"));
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

                    route
                        .middleware(ensure_permission(Permission::UsersManage))
                        .group(|route| {
                            route
                                .get("/users", analytics::users::index)
                                .with_head(Head::new().title("Pengguna"));
                            route.post("/users", analytics::users::store);
                            route.patch("/users/{user}", analytics::users::update);
                            route.delete("/users/{user}", analytics::users::destroy);
                            route.put("/users/{user}/password", analytics::user_passwords::update);
                        });
                });
        });

    route.fallback(async || laravel::abort(404));
}
