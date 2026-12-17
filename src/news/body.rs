use std::collections::{HashMap, HashSet};
use std::sync::LazyLock;

use ammonia::Builder;

/// What the editor's toolbar can produce. Headings start at `h2` because the post title is the page's `h1`.
static SANITIZER: LazyLock<Builder<'static>> = LazyLock::new(|| {
    let mut builder = Builder::empty();
    builder
        .tags(HashSet::from([
            "p",
            "br",
            "h2",
            "h3",
            "strong",
            "em",
            "u",
            "s",
            "a",
            "ul",
            "ol",
            "li",
            "blockquote",
            "hr",
            "img",
        ]))
        .tag_attributes(HashMap::from([
            ("a", HashSet::from(["href"])),
            ("img", HashSet::from(["src", "alt", "width", "height"])),
            ("ol", HashSet::from(["start"])),
        ]))
        .url_schemes(HashSet::from(["http", "https", "mailto", "tel"]))
        .attribute_filter(|element, attribute, value| match (element, attribute) {
            ("img", "src") => value.starts_with("/storage/news/").then(|| value.into()),
            _ => Some(value.into()),
        })
        .set_tag_attribute_value("img", "loading", "lazy")
        .set_tag_attribute_value("img", "decoding", "async");
    builder
});

const WORDS_PER_MINUTE: usize = 200;

/// How the editor writes an empty line, once cleaned.
const EMPTY_PARAGRAPHS: [&str; 2] = ["<p></p>", "<p><br></p>"];

/// The post body as it may be stored and shown: only the editor's tags survive, scripts, styles and event
/// handlers are dropped, and links get `rel="noopener noreferrer"`.
pub fn clean(html: &str) -> String {
    let mut html = SANITIZER.clean(html).to_string();
    // The editor keeps an empty line after a photo that ends the text, so the cursor can get past it. On the page
    // it is only a gap under the photo.
    while let Some(rest) = EMPTY_PARAGRAPHS
        .iter()
        .find_map(|empty| html.trim_end().strip_suffix(empty))
    {
        html = rest.to_owned();
    }

    html
}

/// The body without its markup, for counting words. Spaces before opening tags stop adjacent blocks from fusing
/// into one word.
pub fn text(html: &str) -> String {
    let spaced = html.replace('<', " <");
    Builder::empty().clean(&spaced).to_string()
}

/// Whether a cleaned body shows nothing: no words and no uploaded photo. A post of photos alone has something to show.
pub fn is_blank(html: &str) -> bool {
    text(html).trim().is_empty() && !html.contains(r#"src="/storage/news/"#)
}

pub fn word_count(html: &str) -> usize {
    text(html).split_whitespace().count()
}

/// Whole minutes to read the body, at least one.
pub fn reading_minutes(html: &str) -> usize {
    word_count(html).div_ceil(WORDS_PER_MINUTE).max(1)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scripts_handlers_and_unknown_tags_are_dropped() {
        let html = clean(
            r#"<h1>Judul</h1><p onclick="x()">Halo <script>alert(1)</script><a href="javascript:alert(1)">tautan</a></p><iframe src="https://evil.test"></iframe>"#,
        );

        assert_eq!(html, r#"Judul<p>Halo <a rel="noopener noreferrer">tautan</a></p>"#);
    }

    #[test]
    fn the_editors_markup_survives() {
        let html = clean(
            r#"<h2>Promo</h2><p><strong>Tebal</strong> <em>miring</em> <a href="https://wa.me/62">WhatsApp</a></p><ul><li>Satu</li></ul><img src="/storage/news/a.jpg" alt="Cincin" width="1600" height="900">"#,
        );

        assert!(html.contains("<h2>Promo</h2>"));
        assert!(html.contains(r#"<a href="https://wa.me/62" rel="noopener noreferrer">WhatsApp</a>"#));
        assert!(html.contains("<ul><li>Satu</li></ul>"));
        assert!(html.contains(r#"src="/storage/news/a.jpg""#));
        assert!(html.contains(r#"loading="lazy""#));
    }

    #[test]
    fn empty_lines_at_the_end_are_dropped() {
        let html = clean(
            r#"<p>Halo</p><img src="/storage/news/body/a.jpg" alt=""><p></p><p><br class="ProseMirror-trailingBreak"></p>"#,
        );

        // The photo's added attributes come in any order, so only its start and the end of the body are checked.
        assert!(
            html.starts_with(r#"<p>Halo</p><img src="/storage/news/body/a.jpg""#),
            "{html}"
        );
        assert!(
            html.ends_with('>') && !html.contains("<p></p>") && !html.contains("<br>"),
            "{html}"
        );
        assert_eq!(clean("<p></p><p>Halo</p>"), "<p></p><p>Halo</p>");
    }

    #[test]
    fn a_body_of_photos_alone_is_not_blank() {
        assert!(is_blank(&clean("<p></p><p><br></p>")));
        assert!(is_blank(&clean(r#"<img src="javascript:alert(1)" alt="">"#)));
        assert!(is_blank(&clean(r#"<img src="https://evil.example/photo.jpg" alt="">"#)));
        assert!(!is_blank(&clean(r#"<img src="/storage/news/body/a.jpg" alt="">"#)));
        assert!(!is_blank(&clean("<p>Halo</p>")));
    }

    #[test]
    fn reading_time_rounds_up_to_whole_minutes() {
        assert_eq!(word_count("<p>Satu</p><p>Dua</p>"), 2);
        assert_eq!(reading_minutes("<p>Satu dua tiga</p>"), 1);
        assert_eq!(reading_minutes(&format!("<p>{}</p>", "kata ".repeat(401))), 3);
    }
}
