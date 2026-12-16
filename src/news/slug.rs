//! The last part of a post's or a category's address: lowercase words joined by hyphens, as
//! `/berita/promo-akhir-tahun`.

use laravel::prelude::*;
use laravel::validation::{Field, RuleError, ValidationRule};

pub struct SlugFormat;

impl ValidationRule for SlugFormat {
    async fn validate(&self, field: &Field<'_>) -> Result<(), RuleError> {
        match field.value.and_then(|value| value.as_str()) {
            Some(slug) if is_slug(slug) => Ok(()),
            _ => Err(field.reject("Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung.")),
        }
    }
}

pub fn is_slug(slug: &str) -> bool {
    !slug.is_empty()
        && slug.split('-').all(|part| {
            !part.is_empty()
                && part
                    .chars()
                    .all(|character| character.is_ascii_lowercase() || character.is_ascii_digit())
        })
}

/// A slug from a title or name, cut at a word so a numbered copy (`-2`, `-3`...) still fits in `max`, or
/// `fallback` when nothing usable is left.
pub fn from_text(text: &str, max: usize, fallback: &str) -> String {
    let mut base = text.ascii().slug();
    if base.len() > max - 4 {
        let cut = base[..max - 4].rfind('-').unwrap_or(max - 4);
        base.truncate(cut);
    }
    if is_slug(&base) { base } else { fallback.to_owned() }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slugs_are_lowercase_words_joined_by_single_hyphens() {
        assert!(is_slug("promo-akhir-tahun-2026"));
        assert!(!is_slug("Promo"));
        assert!(!is_slug("promo--akhir"));
        assert!(!is_slug("-promo"));
        assert!(!is_slug("promo_akhir"));
        assert!(!is_slug(""));
    }

    #[test]
    fn slugs_from_text_leave_room_for_a_number() {
        assert_eq!(from_text("Kabar Toko", 80, "kategori"), "kabar-toko");
        assert_eq!(from_text("!!!", 80, "kategori"), "kategori");
        assert_eq!(from_text("satu dua tiga empat", 14, "x"), "satu-dua");
    }
}
