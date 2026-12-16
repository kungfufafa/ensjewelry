use laravel::prelude::*;

use crate::http::handlers::guides::GUIDES;
use crate::http::handlers::home::{DESCRIPTION, FAQS, REASONS};
use crate::http::handlers::stores::STORES;
use crate::http::site_origin;
use crate::models::Article;

const LATEST_NEWS: u64 = 10;

/// A plain summary of the business for AI assistants (llmstxt.org), built from the same store and FAQ data
/// as the pages, so it never says more than the site does.
pub async fn show() -> laravel::Result<Response> {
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
    let news: Vec<_> = Article::query()
        .filter(Article::live())
        .order_by(Article::published_at.desc())
        .limit(LATEST_NEWS)
        .get()
        .await?
        .iter()
        .map(|article| format!("- [{}]({origin}{}): {}", article.title, article.path(), article.excerpt))
        .collect();
    let news = if news.is_empty() {
        String::new()
    } else {
        format!("## Berita terbaru\n\n{}\n\n", news.join("\n"))
    };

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
         {news}\
         ## Halaman lain\n\
         \n\
         - [Beranda]({origin}/): koleksi, cincin nikah, En's Gold, layanan, dan ketiga store.\n\
         - [Berita]({origin}/berita): promo, acara, dan kabar terbaru dari ketiga store.\n\
         - [Cek ukuran cincin]({origin}/ukuran-cincin): ukur cincin yang sudah pas di layar HP atau ukur keliling jari, dengan tabel ukuran dalam milimeter.\n\
         - [Tentang kami]({origin}/tentang-kami): sertifikat GIA, program custom D'Yours, layanan, En's Gold, dan ketiga store.\n\
         - [Kebijakan privasi]({origin}/privasi)\n",
        reasons = reasons.join("\n"),
        stores = stores.join("\n"),
        faqs = faqs.join("\n"),
        guides = guides.join("\n"),
    );

    Ok(body.with_header("content-type", "text/plain; charset=utf-8"))
}
