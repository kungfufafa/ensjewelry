use laravel::head::schema::{Breadcrumbs, Thing};
use laravel::head::{self, Head, Meta, OgType};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::Serialize;
use serde_json::json;

use crate::http::handlers::{home, stores};
use crate::http::site_origin;

pub const INDEX_PATH: &str = "/panduan";

const INDEX_TITLE: &str = "Panduan membeli cincin dan perhiasan · En's Collections";

const INDEX_DESCRIPTION: &str = "Panduan singkat dari En's Collections untuk memilih cincin nikah, cincin lamaran \
                                 berlian, dan mengukur ukuran cincin sebelum membeli.";

/// A buyer's guide. The advice is general and true at any jeweller; the last section says only what the rest of
/// the site already states about En's Collections. No gold purity, price or buyback rule of the stores here.
#[derive(Serialize)]
pub struct Guide {
    pub slug: &'static str,
    /// The page's `<h1>` and the Article's headline.
    pub title: &'static str,
    #[serde(skip)]
    seo_title: &'static str,
    pub description: &'static str,
    /// When first published, as `YYYY-MM-DD`.
    #[serde(skip)]
    pub published: &'static str,
    /// When the text last changed, as `YYYY-MM-DD`.
    pub updated: &'static str,
    /// The guide's own photograph under `public/`, the one across the top of its page (`guidePhotos` in
    /// resources/js/lib/guides.ts). A guide still waiting for one shows a stand-in there, so its Article names no
    /// image.
    #[serde(skip)]
    photo: Option<&'static str>,
    pub sections: &'static [Section],
}

#[derive(Serialize)]
pub struct Section {
    pub heading: &'static str,
    pub paragraphs: &'static [&'static str],
    pub points: &'static [&'static str],
    /// Points are steps to follow in order.
    pub ordered: bool,
}

/// What the guide index, the about page and the "read more" list show of a guide.
#[derive(Serialize)]
pub struct GuideCard {
    slug: &'static str,
    title: &'static str,
    description: &'static str,
}

/// What the menu shows of a guide.
#[derive(Serialize)]
pub struct GuideLink {
    slug: &'static str,
    title: &'static str,
}

/// A title names its guide before the colon and lists what it covers after it; the menu has room for the name.
pub fn links() -> Vec<GuideLink> {
    GUIDES
        .iter()
        .map(|guide| GuideLink {
            slug: guide.slug,
            title: guide.title.split(':').next().unwrap_or(guide.title),
        })
        .collect()
}

pub const GUIDES: [Guide; 3] = [
    Guide {
        slug: "cara-memilih-cincin-nikah",
        title: "Cara memilih cincin nikah: bahan, model, dan ukuran",
        seo_title: "Cara memilih cincin nikah: bahan, model, dan ukuran · En's Collections",
        description: "Panduan memilih cincin nikah: membandingkan emas, silver, dan palladium, memilih model dan \
                      lebar cincin, mengukur jari, dan apa yang perlu ditanyakan sebelum membeli.",
        published: "2026-12-12",
        updated: "2026-12-14",
        photo: Some("/ens/photos/hero.webp"),
        sections: &[
            Section {
                heading: "Mulai dari anggaran dan jadwal",
                paragraphs: &[
                    "Sepakati anggaran berdua sebelum melihat model, supaya pilihan tidak melebar ke mana-mana. \
                     Cincin nikah dipakai setiap hari selama bertahun-tahun, jadi kenyamanan dan daya tahan sama \
                     pentingnya dengan tampilan.",
                    "Mulailah mencari beberapa bulan sebelum hari pernikahan. Grafir nama, penyesuaian ukuran, \
                     atau pesanan khusus butuh waktu, dan setiap toko punya lama pengerjaan sendiri.",
                ],
                points: &[],
                ordered: false,
            },
            Section {
                heading: "Pilih bahan cincin",
                paragraphs: &[
                    "Bahan menentukan warna, berat, perawatan, dan harga cincin. Tiga bahan yang paling sering \
                     dipilih untuk cincin nikah:",
                ],
                points: &[
                    "Emas: kadarnya dihitung per 24 bagian, jadi emas 24 karat hampir murni tetapi lunak. Emas \
                     dengan kadar lebih rendah dicampur logam lain sehingga lebih kuat untuk dipakai setiap hari. \
                     Emas putih adalah emas campuran yang biasanya dilapisi rodium agar tampak putih, dan lapisan \
                     itu bisa menipis seiring waktu.",
                    "Silver: lebih terjangkau dan ringan, tetapi lebih lunak dan bisa kusam, jadi perlu \
                     dibersihkan lebih sering.",
                    "Palladium: logam putih dari keluarga platinum. Warnanya putih alami tanpa lapisan, sehingga \
                     tidak berubah warna saat tergores.",
                ],
                ordered: false,
            },
            Section {
                heading: "Cincin untuk pengantin pria",
                paragraphs: &[
                    "Banyak pasangan Muslim memilih silver atau palladium untuk cincin pria, karena banyak ulama \
                     berpendapat laki-laki tidak memakai perhiasan emas. Sepasang cincin tetap bisa terlihat \
                     serasi walau bahannya berbeda, misalnya emas putih untuk wanita dan palladium untuk pria \
                     dengan model yang sama.",
                ],
                points: &[],
                ordered: false,
            },
            Section {
                heading: "Pilih model dan lebar",
                paragraphs: &[],
                points: &[
                    "Cincin polos paling tahan dipakai bekerja. Mata berlian yang menonjol lebih mudah tersangkut, \
                     jadi pertimbangkan pekerjaan dan kegiatan sehari-hari.",
                    "Cincin yang lebar terasa lebih sempit di jari daripada cincin tipis dengan ukuran yang sama. \
                     Coba langsung di toko sebelum memutuskan ukuran.",
                    "Bagian dalam yang melengkung (comfort fit) terasa lebih nyaman untuk dipakai terus-menerus.",
                    "Pasangan tidak harus memakai model yang persis sama. Detail yang serasi, seperti garis atau \
                     tekstur yang sama, sudah cukup.",
                ],
                ordered: false,
            },
            Section {
                heading: "Ukur jari dengan benar",
                paragraphs: &[
                    "Ukur jari di sore hari saat suhu badan normal, karena jari sedikit membesar saat cuaca panas \
                     dan mengecil saat dingin. Cincin harus bisa melewati buku jari tanpa dipaksa. Cara lengkapnya \
                     ada di panduan mengukur ukuran cincin.",
                ],
                points: &[],
                ordered: false,
            },
            Section {
                heading: "Grafir nama atau tanggal",
                paragraphs: &[
                    "Grafir di bagian dalam cincin biasanya berisi nama pasangan atau tanggal pernikahan. Tulisan \
                     pendek lebih mudah dibaca, dan cincin yang lebih lebar memberi ruang untuk huruf yang lebih \
                     besar. Periksa ejaan nama dan tanggal sekali lagi sebelum grafir dibuat.",
                ],
                points: &[],
                ordered: false,
            },
            Section {
                heading: "Yang perlu ditanyakan sebelum membeli",
                paragraphs: &["Tanyakan hal-hal ini ke toko mana pun, dan simpan notanya:"],
                points: &[
                    "Kadar dan berat emas, serta apakah keduanya tertulis di nota.",
                    "Keterangan atau sertifikat untuk berlian yang dipakai.",
                    "Biaya resize dan perawatan setelah membeli.",
                    "Cara dan potongan saat cincin dijual kembali.",
                    "Berapa lama pembuatan atau grafir selesai.",
                ],
                ordered: false,
            },
            Section {
                heading: "Cincin nikah di En's Collections",
                paragraphs: &[
                    "Cincin nikah En's Collections tersedia dalam emas dan silver dengan mata berlian alami, atau \
                     palladium tanpa berlian. Grafir nama dan box eksklusif gratis untuk setiap cincin nikah, \
                     ditambah service seumur hidup (resize dan cuci gratis selamanya) dengan purna jual yang jelas.",
                    "Ingin model yang lebih personal? Melalui program custom D'Yours (Design Your Own Style), Anda \
                     dapat memilih desain sesuai selera dan berkonsultasi langsung dengan jewellery consultant kami \
                     mengenai model serta budget yang diinginkan lewat WhatsApp atau di store Cirebon dan Bandung.",
                ],
                points: &[],
                ordered: false,
            },
        ],
    },
    Guide {
        slug: "cara-mengukur-ukuran-cincin",
        title: "Cara mengukur ukuran cincin di rumah",
        seo_title: "Cara mengukur ukuran cincin di rumah · En's Collections",
        description: "Cara mengukur ukuran jari dengan kertas atau cincin yang sudah pas, cara menghitung keliling \
                      dari diameter, dan tips agar cincin lamaran atau cincin nikah tidak kesempitan.",
        published: "2026-12-12",
        updated: "2026-12-12",
        photo: Some("/ens/photos/wedding-bands.webp"),
        sections: &[
            Section {
                heading: "Kapan sebaiknya mengukur",
                paragraphs: &[
                    "Ukur jari di sore atau malam hari, saat badan tidak kepanasan atau kedinginan. Jari sedikit \
                     membesar setelah olahraga atau di cuaca panas, dan mengecil saat dingin. Ukur dua atau tiga \
                     kali di waktu berbeda, lalu pakai angka yang paling sering muncul.",
                ],
                points: &[],
                ordered: false,
            },
            Section {
                heading: "Cara 1: dengan kertas atau tali",
                paragraphs: &[],
                points: &[
                    "Potong kertas selebar sekitar 5 mm. Kertas lebih baik daripada tali karena tidak melar.",
                    "Lilitkan di pangkal jari yang akan memakai cincin, cukup rapat tetapi tidak menekan.",
                    "Tandai titik pertemuan ujung kertas dengan pulpen.",
                    "Buka kertasnya dan ukur panjangnya dengan penggaris dalam milimeter. Angka ini adalah keliling \
                     jari.",
                    "Pastikan lingkaran dengan keliling itu bisa melewati buku jari. Kalau buku jari lebih besar, \
                     ukur juga keliling buku jari dan pakai angka yang lebih besar.",
                ],
                ordered: true,
            },
            Section {
                heading: "Cara 2: dengan cincin yang sudah pas",
                paragraphs: &[
                    "Pinjam cincin yang sudah pas di jari yang sama. Letakkan di atas penggaris dan ukur diameter \
                     bagian dalamnya, dari tepi dalam ke tepi dalam, dalam milimeter.",
                    "Keliling sama dengan diameter dikali 3,14. Contohnya, cincin dengan diameter dalam 17 mm \
                     punya keliling sekitar 53,4 mm.",
                ],
                points: &[],
                ordered: false,
            },
            Section {
                heading: "Nomor ukuran berbeda-beda",
                paragraphs: &[
                    "Toko perhiasan memakai sistem nomor yang tidak selalu sama. Ukuran Eropa kira-kira sama \
                     dengan keliling dalam milimeter, sedangkan ukuran Amerika memakai angka yang jauh lebih kecil. \
                     Karena itu, saat bertanya ke toko, sebutkan keliling atau diameter dalam milimeter, bukan \
                     hanya nomornya.",
                ],
                points: &[],
                ordered: false,
            },
            Section {
                heading: "Tips agar cincin pas",
                paragraphs: &[],
                points: &[
                    "Cincin yang lebar terasa lebih sempit, jadi untuk cincin lebar pilih ukuran sedikit lebih \
                     besar.",
                    "Jari kanan dan kiri sering berbeda ukuran. Ukur jari yang benar-benar akan dipakai.",
                    "Untuk lamaran kejutan, pinjam diam-diam cincin yang biasa ia pakai di jari manis, atau minta \
                     bantuan sahabat atau keluarganya.",
                    "Kalau ragu di antara dua ukuran, pilih yang sedikit lebih besar. Cincin yang sedikit longgar \
                     lebih mudah disesuaikan daripada cincin yang tidak bisa masuk.",
                ],
                ordered: false,
            },
            Section {
                heading: "Ukuran di En's Collections",
                paragraphs: &[
                    "Resize gratis untuk semua perhiasan En's Collections, jadi cincin yang kurang pas bisa \
                     disesuaikan setelah dibeli. Sebutkan ukuran jari saat bertanya lewat WhatsApp, atau datang \
                     langsung ke store untuk mencoba cincinnya.",
                ],
                points: &[],
                ordered: false,
            },
        ],
    },
    Guide {
        slug: "memilih-cincin-lamaran-berlian",
        title: "Cara memilih cincin lamaran berlian: 4C dan tips sebelum membeli",
        seo_title: "Cara memilih cincin lamaran berlian: 4C dan tips · En's Collections",
        description: "Panduan memilih cincin lamaran berlian: arti cut, color, clarity, dan carat, memilih bentuk \
                      dan model, menebak ukuran jari, dan apa yang perlu ditanyakan ke toko.",
        published: "2026-12-12",
        updated: "2026-12-14",
        photo: Some("/ens/photos/diamonds.webp"),
        sections: &[
            Section {
                heading: "Mulai dari seleranya",
                paragraphs: &[
                    "Perhatikan perhiasan yang biasa ia pakai: emas kuning atau putih, model sederhana atau penuh \
                     detail, kecil atau mencolok. Cincin lamaran yang cocok dengan gayanya akan lebih sering \
                     dipakai. Tentukan anggaran sejak awal, lalu cari kombinasi terbaik di dalam anggaran itu.",
                ],
                points: &[],
                ordered: false,
            },
            Section {
                heading: "Kenali 4C berlian",
                paragraphs: &["Kualitas berlian biasanya dinilai dengan empat ukuran yang disebut 4C:"],
                points: &[
                    "Cut (potongan): seberapa baik berlian dipotong dan dipoles. Potongan menentukan kilau, jadi \
                     banyak orang mendahulukannya dibanding ukuran.",
                    "Color (warna): dinilai dari D yang tidak berwarna sampai Z yang kekuningan. Makin mendekati D, \
                     makin jarang dan makin mahal.",
                    "Clarity (kejernihan): seberapa sedikit noda atau inklusi di dalam berlian, dari FL (tanpa \
                     cacat) sampai I. Banyak inklusi kecil tidak terlihat tanpa kaca pembesar.",
                    "Carat (berat): 1 karat berlian sama dengan 0,2 gram. Karat berlian berbeda dengan karat emas, \
                     yang menunjukkan kadar emas.",
                ],
                ordered: false,
            },
            Section {
                heading: "Bentuk dan model cincin",
                paragraphs: &[],
                points: &[
                    "Bentuk bulat (round brilliant) memberi kilau paling banyak dan paling sering dipilih.",
                    "Solitaire, satu berlian di tengah, tampak klasik dan mudah dipadukan dengan cincin nikah \
                     nanti.",
                    "Model halo, berlian kecil yang mengelilingi berlian utama, membuat berlian tengah tampak \
                     lebih besar.",
                    "Pavé, berlian kecil di sepanjang lingkar cincin, menambah kilau tanpa satu berlian besar.",
                ],
                ordered: false,
            },
            Section {
                heading: "Pilih logam yang serasi",
                paragraphs: &[
                    "Berlian di atas logam putih, seperti emas putih, cenderung tampak lebih putih, sedangkan emas \
                     kuning memberi kesan hangat. Pilih warna logam yang sama dengan perhiasan yang paling sering \
                     ia pakai, dan pikirkan juga cincin nikah yang nanti dipakai berdampingan.",
                ],
                points: &[],
                ordered: false,
            },
            Section {
                heading: "Ukuran untuk lamaran kejutan",
                paragraphs: &[
                    "Kalau lamarannya rahasia, ukur diameter dalam cincin yang biasa ia pakai, atau minta bantuan \
                     orang terdekatnya. Kalau ragu, pilih ukuran yang sedikit lebih besar supaya cincin tetap bisa \
                     dipakai saat lamaran, lalu disesuaikan setelahnya. Cara lengkapnya ada di panduan mengukur \
                     ukuran cincin.",
                ],
                points: &[],
                ordered: false,
            },
            Section {
                heading: "Yang perlu ditanyakan sebelum membeli",
                paragraphs: &["Tanyakan hal-hal ini ke toko mana pun, dan simpan notanya:"],
                points: &[
                    "Keterangan 4C dan apakah berlian dilengkapi sertifikat dari lembaga gemologi.",
                    "Kadar dan berat logam cincin, serta apakah keduanya tertulis di nota.",
                    "Biaya resize kalau ukurannya belum pas.",
                    "Cara dan potongan saat perhiasan dijual kembali.",
                ],
                ordered: false,
            },
            Section {
                heading: "Cincin lamaran di En's Collections",
                paragraphs: &[
                    "En's Collections menghadirkan cincin lamaran dan perhiasan berlian alami berkualitas tinggi di \
                     tiga store, dua di Cirebon dan satu di Bandung. Tersedia pilihan sertifikat GIA sebagai jaminan \
                     kualitas berlian, service seumur hidup (resize dan cuci gratis selamanya), serta purna jual yang \
                     jelas.",
                    "Melalui program custom D'Yours (Design Your Own Style), Anda juga dapat berkonsultasi dengan \
                     jewellery consultant kami mengenai model dan budget lewat WhatsApp atau langsung di diamond \
                     jewellery showroom kami.",
                ],
                points: &[],
                ordered: false,
            },
        ],
    },
];

impl Guide {
    pub fn path(&self) -> String {
        format!("{INDEX_PATH}/{}", self.slug)
    }

    pub fn card(&self) -> GuideCard {
        GuideCard {
            slug: self.slug,
            title: self.title,
            description: self.description,
        }
    }

    /// One Markdown list item for llms.txt.
    pub fn llms_entry(&self, origin: &str) -> String {
        format!(
            "- [{}]({origin}{}) (diperbarui {}): {}",
            self.title,
            self.path(),
            self.updated,
            self.description
        )
    }

    fn word_count(&self) -> usize {
        self.sections
            .iter()
            .map(|section| {
                section.heading.split_whitespace().count()
                    + section
                        .paragraphs
                        .iter()
                        .chain(section.points.iter())
                        .map(|text| text.split_whitespace().count())
                        .sum::<usize>()
            })
            .sum()
    }

    fn head(&self, origin: &str) -> Head {
        let name = laravel::config().app.name.clone();
        let page = format!("{origin}{}", self.path());
        let organization = home::organization(origin);
        let mut article = Thing::new("Article")
            .set("@id", format!("{page}#article"))
            .set("headline", self.title)
            .set("description", self.description)
            .set("url", &page)
            .set("mainEntityOfPage", &page)
            .set("inLanguage", "id")
            .set("articleSection", "Panduan")
            .set("wordCount", self.word_count())
            .set("datePublished", self.published)
            .set("dateModified", self.updated)
            .set("author", organization.clone())
            .set("publisher", organization)
            .set("isPartOf", json!({ "@id": format!("{origin}/#website") }));
        if let Some(photo) = self.photo {
            article = article.set("image", json!([format!("{origin}{photo}")]));
        }

        let mut head = Head::new()
            .exact_title(self.seo_title)
            .description(self.description)
            .canonical_url(&page)
            .meta_tag(Meta::property("og:url", &page))
            .og_type(OgType::Article)
            .meta_tag(Meta::property("article:published_time", self.published))
            .meta_tag(Meta::property("article:modified_time", self.updated))
            .meta_tag(Meta::property("article:section", "Panduan"))
            .schema(article)
            .schema(
                Breadcrumbs::new()
                    .item(&name, format!("{origin}/"))
                    .item("Panduan", format!("{origin}{INDEX_PATH}"))
                    .item(self.title, &page),
            );

        if let Some(steps_section) = self.sections.iter().find(|section| section.ordered) {
            let steps: Vec<_> = steps_section
                .points
                .iter()
                .enumerate()
                .map(|(index, step)| json!({ "@type": "HowToStep", "position": index + 1, "text": step }))
                .collect();
            let mut howto = Thing::new("HowTo")
                .set("@id", format!("{page}#howto"))
                .set("name", self.title)
                .set("description", self.description)
                .set("inLanguage", "id")
                .set("step", steps);
            if let Some(photo) = self.photo {
                howto = howto.set("image", format!("{origin}{photo}"));
            }
            head = head.schema(howto);
        }

        head
    }
}

pub async fn index() -> Page {
    head::merge(index_head(&site_origin()));

    let guides: Vec<_> = GUIDES.iter().map(Guide::card).collect();

    inertia::render("Guides", props! { guides, stores => stores::cards() })
}

pub async fn show(Params(slug): Params<String>) -> laravel::Result<Page> {
    let Some(guide) = GUIDES.iter().find(|guide| guide.slug == slug) else {
        return Err(laravel::abort(404));
    };

    head::merge(guide.head(&site_origin()));

    let others: Vec<_> = GUIDES
        .iter()
        .filter(|other| other.slug != guide.slug)
        .map(Guide::card)
        .collect();

    Ok(inertia::render(
        "Guide",
        props! { guide, others, stores => stores::cards() },
    ))
}

fn index_head(origin: &str) -> Head {
    let name = laravel::config().app.name.clone();
    let page = format!("{origin}{INDEX_PATH}");
    let items: Vec<_> = GUIDES
        .iter()
        .enumerate()
        .map(|(index, guide)| {
            json!({
                "@type": "ListItem",
                "position": index + 1,
                "url": format!("{origin}{}", guide.path()),
                "name": guide.title,
            })
        })
        .collect();

    Head::new()
        .exact_title(INDEX_TITLE)
        .description(INDEX_DESCRIPTION)
        .canonical_url(&page)
        .meta_tag(Meta::property("og:url", &page))
        .schema(
            Thing::new("CollectionPage")
                .set("@id", &page)
                .set("url", &page)
                .set("name", "Panduan membeli cincin dan perhiasan")
                .set("description", INDEX_DESCRIPTION)
                .set("inLanguage", "id")
                .set("isPartOf", json!({ "@id": format!("{origin}/#website") }))
                .set(
                    "mainEntity",
                    json!({
                        "@type": "ItemList",
                        "numberOfItems": items.len(),
                        "itemListElement": items,
                    }),
                ),
        )
        .schema(
            Breadcrumbs::new()
                .item(&name, format!("{origin}/"))
                .item("Panduan", &page),
        )
}
