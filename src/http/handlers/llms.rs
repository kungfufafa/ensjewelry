use laravel::prelude::*;

use crate::http::handlers::guides::GUIDES;
use crate::http::handlers::home::{DESCRIPTION, FAQS, REASONS};
use crate::http::handlers::stores::STORES;
use crate::http::site_origin;

/// A plain summary of the business for AI assistants (llmstxt.org), built from the same store and FAQ data
/// as the pages, so it never says more than the site does.
pub async fn show() -> Response {
    let origin = site_origin();
    let name = laravel::config().app.name.clone();

    let stores: Vec<_> = STORES.iter().map(|store| store.llms_entry(&origin)).collect();
    let reasons: Vec<_> = REASONS
        .iter()
        .map(|reason| format!("- {}: {}", reason.title, reason.body))
        .collect();
    let faqs: Vec<_> = FAQS
        .iter()
        .map(|faq| format!("- {} {}", faq.question, faq.answer))
        .collect();
    let guides: Vec<_> = GUIDES.iter().map(|guide| guide.llms_entry(&origin)).collect();

    let body = format!(
        "# {name}\n\
         \n\
         > {DESCRIPTION}\n\
         \n\
         Tiga store: dua di Cirebon dan satu di Bandung. Untuk tanya model, ukuran, atau harga, pelanggan chat \
         lewat WhatsApp store terdekat atau datang langsung ke store.\n\
         \n\
         ## 7 Alasan berbelanja di En's Collections\n\
         \n\
         {reasons}\n\
         \n\
         ## Store\n\
         \n\
         {stores}\n\
         \n\
         ## Pertanyaan yang sering ditanyakan\n\
         \n\
         {faqs}\n\
         \n\
         ## Panduan\n\
         \n\
         {guides}\n\
         \n\
         ## Halaman lain\n\
         \n\
         - [Beranda]({origin}/): koleksi, cincin nikah, En's Gold, layanan, dan ketiga store.\n\
         - [Tentang kami]({origin}/tentang-kami): sertifikat GIA, program custom D'Yours, layanan, En's Gold, dan ketiga store.\n\
         - [Kebijakan privasi]({origin}/privasi)\n",
        reasons = reasons.join("\n"),
        stores = stores.join("\n"),
        faqs = faqs.join("\n"),
        guides = guides.join("\n"),
    );

    body.with_header("content-type", "text/plain; charset=utf-8")
}
