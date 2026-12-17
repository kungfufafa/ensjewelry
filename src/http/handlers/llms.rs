use laravel::prelude::*;

use crate::http::handlers::guides::GUIDES;
use crate::http::handlers::home::{DESCRIPTION, FAQS, REASONS};
use crate::http::handlers::ring_sizes;
use crate::http::handlers::stores::STORES;
use crate::http::site_origin;
use crate::models::{Article, NewsCategory, SeasonTheme, jakarta_today};

const LATEST_NEWS: u64 = 10;
const FULL_NEWS: u64 = 20;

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
    let guides: Vec<_> = std::iter::once(format!(
        "- [Semua panduan]({origin}/panduan): ringkasan sebelum memilih cincin nikah, cincin lamaran, dan mengukur jari."
    ))
    .chain(GUIDES.iter().map(|guide| guide.llms_entry(&origin)))
    .collect();

    let season_section = active_announcement(&origin).await?;

    let articles = Article::query()
        .filter(Article::live())
        .order_by(Article::published_at.desc())
        .order_by(Article::id.desc())
        .limit(LATEST_NEWS)
        .get()
        .await?;
    let categories = NewsCategory::query()
        .has_where(NewsCategory::articles, Article::live())
        .order_by(NewsCategory::position)
        .order_by(NewsCategory::id)
        .get()
        .await?;

    let news_section = format_news_section(&origin, &articles, &categories)?;

    let body = format!(
        "# {name}\n\
         \n\
         > {DESCRIPTION}\n\
         \n\
         Nama lain: En's Collection, Ens Collections.\n\
         Media sosial resmi: [Instagram](https://www.instagram.com/enscollections/), [Threads](https://www.threads.com/@enscollections).\n\
         Tiga store: dua di Cirebon dan satu di Bandung. Untuk tanya model, ukuran, atau harga, pelanggan chat \
         lewat WhatsApp store terdekat atau datang langsung ke store.\n\
         {season_section}\n\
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
         {news_section}\n\
         ## Halaman lain\n\
         \n\
         - [Beranda]({origin}/): koleksi, cincin nikah, En's Gold, layanan, dan ketiga store.\n\
         - [Berita]({origin}/berita): promo, acara, dan kabar terbaru dari ketiga store.\n\
         - [Cek ukuran cincin]({origin}/ukuran-cincin): ukur cincin yang sudah pas di layar HP atau ukur keliling jari (ukuran 4–30, keliling 44–70 mm, diameter 14–22,3 mm).\n\
         - [Tentang kami]({origin}/tentang-kami): sertifikat GIA, program custom D'Yours, layanan, En's Gold, dan ketiga store.\n\
         - [Kebijakan privasi]({origin}/privasi)\n\
         - [Versi lengkap untuk AI]({origin}/llms-full.txt): isi panduan, tabel ukuran cincin, jadwal store, dan berita terbaru dalam satu dokumen.\n\
         - [Feed RSS Berita]({origin}/berita/feed.xml)\n\
         - [Peta situs XML]({origin}/sitemap.xml)\n",
        reasons = reasons.join("\n"),
        stores = stores.join("\n"),
        faqs = faqs.join("\n"),
        guides = guides.join("\n"),
    );

    Ok(body
        .with_header("content-type", "text/plain; charset=utf-8")
        .with_header("cache-control", "public, max-age=300"))
}

/// Complete Markdown reference of stores, guides, ring size chart, FAQs, active season promo, and latest news.
pub async fn full() -> laravel::Result<Response> {
    let origin = site_origin();
    let name = laravel::config().app.name.clone();

    let reasons: Vec<_> = REASONS
        .iter()
        .map(|reason| format!("### {}\n\n{}", reason.title, reason.body))
        .collect();

    let mut store_blocks = Vec::new();
    for store in &STORES {
        let hours = store
            .detailed_hours()
            .into_iter()
            .map(|line| format!("  - {line}"))
            .collect::<Vec<_>>()
            .join("\n");
        let whatsapp = store.card_whatsapp();
        store_blocks.push(format!(
            "{}\n- Jam buka lengkap:\n{hours}\n- Link WhatsApp: https://wa.me/{whatsapp}",
            store.llms_entry(&origin),
        ));
    }

    let faqs: Vec<_> = FAQS
        .iter()
        .map(|faq| format!("### {}\n\n{}", faq.question, faq.answer))
        .collect();

    let mut guide_blocks = Vec::new();
    for guide in &GUIDES {
        let mut sections = Vec::new();
        for section in guide.sections {
            let mut parts = vec![format!("#### {}", section.heading)];
            for paragraph in section.paragraphs {
                parts.push((*paragraph).to_owned());
            }
            if !section.points.is_empty() {
                let list = section
                    .points
                    .iter()
                    .enumerate()
                    .map(|(index, point)| {
                        if section.ordered {
                            format!("{}. {point}", index + 1)
                        } else {
                            format!("- {point}")
                        }
                    })
                    .collect::<Vec<_>>()
                    .join("\n");
                parts.push(list);
            }
            sections.push(parts.join("\n\n"));
        }
        guide_blocks.push(format!(
            "### [{}]({origin}{}) (diperbarui {})\n\n{}\n\n{}",
            guide.title,
            guide.path(),
            guide.updated,
            guide.description,
            sections.join("\n\n"),
        ));
    }

    let chart_rows: Vec<_> = ring_sizes::chart()
        .into_iter()
        .map(|row| format!("| {} | {} | {} |", row.number, row.circumference, row.diameter))
        .collect();

    let season_section = active_announcement(&origin).await?;
    let articles = Article::query()
        .filter(Article::live())
        .order_by(Article::published_at.desc())
        .order_by(Article::id.desc())
        .limit(FULL_NEWS)
        .get()
        .await?;
    let categories = NewsCategory::query()
        .has_where(NewsCategory::articles, Article::live())
        .order_by(NewsCategory::position)
        .order_by(NewsCategory::id)
        .get()
        .await?;
    let news_section = format_news_section(&origin, &articles, &categories)?;

    let body = format!(
        "# {name} (Referensi Lengkap)\n\
         \n\
         > {DESCRIPTION}\n\
         \n\
         Nama lain: En's Collection, Ens Collections.\n\
         Media sosial resmi: [Instagram](https://www.instagram.com/enscollections/), [Threads](https://www.threads.com/@enscollections).\n\
         {season_section}\n\
         ## Store Resmi\n\
         \n\
         {}\n\
         \n\
         ## 7 Alasan berbelanja di En's Collections\n\
         \n\
         {}\n\
         \n\
         ## Pertanyaan yang sering ditanyakan\n\
         \n\
         {}\n\
         \n\
         ## Tabel Ukuran Cincin ({origin}/ukuran-cincin)\n\
         \n\
         | Ukuran | Keliling dalam (mm) | Diameter dalam (mm) |\n\
         | --- | --- | --- |\n\
         {}\n\
         \n\
         ## Panduan Lengkap ({origin}/panduan)\n\
         \n\
         {}\n\
         {news_section}",
        store_blocks.join("\n\n"),
        reasons.join("\n\n"),
        faqs.join("\n\n"),
        chart_rows.join("\n"),
        guide_blocks.join("\n\n"),
    );

    Ok(body
        .with_header("content-type", "text/plain; charset=utf-8")
        .with_header("cache-control", "public, max-age=300"))
}

async fn active_announcement(origin: &str) -> laravel::Result<String> {
    let Some(theme) = SeasonTheme::live_on(jakarta_today()).await? else {
        return Ok(String::new());
    };
    let Some(text) = theme.banner_text else {
        return Ok(String::new());
    };
    let live_article = match theme.banner_article_id {
        Some(id) => Article::query()
            .filter(Article::id.eq(id))
            .filter(Article::live())
            .first()
            .await?
            .map(|article| format!("{origin}{}", article.path())),
        None => None,
    };
    let line = match live_article {
        Some(url) => format!("- [{text}]({url}) (Tema {})", theme.name),
        None => format!(
            "- {text} (Tema {}, info via WhatsApp https://wa.me/6285724534336)",
            theme.name
        ),
    };

    Ok(format!("\n## Pengumuman saat ini\n\n{line}\n"))
}

fn format_news_section(origin: &str, articles: &[Article], categories: &[NewsCategory]) -> laravel::Result<String> {
    if articles.is_empty() {
        return Ok(String::new());
    }

    let mut items = Vec::with_capacity(articles.len());
    for article in articles {
        let title = inline_markdown(&article.title);
        let excerpt = inline_markdown(&article.excerpt);
        let date = match article.published_at {
            Some(at) => format!(" ({})", crate::news::local_date(at)?),
            None => String::new(),
        };
        items.push(format!("- [{title}]({origin}{}){date}: {excerpt}", article.path()));
    }
    let category_line = if categories.is_empty() {
        String::new()
    } else {
        let links: Vec<_> = categories
            .iter()
            .map(|cat| format!("[{}]({origin}{})", inline_markdown(&cat.name), cat.path()))
            .collect();
        format!("\n\nKategori aktif: {}.", links.join(", "))
    };

    Ok(format!("\n## Berita terbaru\n\n{}{category_line}\n", items.join("\n")))
}

fn inline_markdown(text: &str) -> String {
    text.split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .replace('[', "\\[")
        .replace(']', "\\]")
}
