use laravel::head::Head;
use laravel::prelude::*;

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

    route.fallback(async || laravel::abort(404));
}
