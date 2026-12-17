use std::collections::HashSet;
use std::io::Cursor;
use std::time::SystemTime;

use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::{DynamicImage, ImageDecoder, ImageEncoder, ImageError, ImageReader, Limits, RgbImage};
use laravel::http::UploadedFile;
use laravel::storage;
use laravel::stream::TryStreamExt;
use laravel::time::ToSpan;
use laravel::validation::InvalidInput;
use serde::Serialize;

use crate::models::Article;

/// Covers are cropped to 16:9, the ratio Google lists for article images and close to what chat apps show.
pub const COVER_WIDTH: u32 = 1600;
pub const COVER_HEIGHT: u32 = 900;
const COVER_SMALL_WIDTH: u32 = 800;
const COVER_SMALL_HEIGHT: u32 = 450;
/// Wide enough for the reading column on a Retina screen.
const BODY_MAX_WIDTH: u32 = 1600;
const JPEG_QUALITY: u8 = 82;
const MAX_SIDE: u32 = 12_000;
/// About what a 50 MP phone camera writes. Decoded, such a photo takes 150 MB; a 108 or 200 MP one would take
/// several hundred, so it is turned away before decoding.
const MAX_PIXELS: u64 = 52_000_000;
/// The profiles cameras, phones and screens write are a few kilobytes. A larger one would weigh more than the
/// small cover it is saved into.
const COLOR_PROFILE_MAX_BYTES: usize = 64 * 1024;

const DISK: &str = "public";
const DIRECTORY: &str = "news";
/// How long a photo no post shows stays stored. A photo added to the text is uploaded before the post is
/// saved, and an editor may keep a post open for days, so a new photo is never taken for an unused one.
const UNUSED_GRACE_DAYS: i64 = 7;

/// A photo placed in a post's body.
#[derive(Serialize)]
pub struct BodyImage {
    pub url: String,
    pub width: u32,
    pub height: u32,
}

/// Stores a cover at two widths and returns the path of the large one. Every upload is decoded and re-encoded
/// as JPEG, so what a phone camera writes into the file (GPS position included) never reaches the site. Only its
/// color profile is carried over, which names a color space and nothing about the photo.
pub async fn store_cover(file: &UploadedFile, field: &str) -> laravel::Result<String> {
    let bytes = file.bytes().await?;
    let encoded = laravel::task::spawn_blocking(move || -> Result<(Vec<u8>, Vec<u8>), Rejected> {
        let (photo, profile) = decode(&bytes)?;
        let large = photo.resize_to_fill(COVER_WIDTH, COVER_HEIGHT, FilterType::Lanczos3);
        let small = large.resize_exact(COVER_SMALL_WIDTH, COVER_SMALL_HEIGHT, FilterType::Lanczos3);

        Ok((jpeg(&large, profile.as_deref())?, jpeg(&small, profile.as_deref())?))
    })
    .await?;
    let (large, small) = encoded.map_err(|rejected| rejected.error(field))?;

    let path = format!("{DIRECTORY}/{}.jpg", laravel::str::random(32).to_lowercase());
    let disk = storage::disk(DISK)?;
    disk.put(&path, large).await?;
    disk.put(&small_cover_path(&path), small).await?;

    Ok(path)
}

/// Stores a photo for the body, no wider than the reading column needs.
pub async fn store_body_image(file: &UploadedFile, field: &str) -> laravel::Result<BodyImage> {
    let bytes = file.bytes().await?;
    let encoded = laravel::task::spawn_blocking(move || -> Result<(Vec<u8>, u32, u32), Rejected> {
        let (mut photo, profile) = decode(&bytes)?;
        if photo.width() > BODY_MAX_WIDTH {
            photo = photo.resize(BODY_MAX_WIDTH, u32::MAX, FilterType::Lanczos3);
        }

        Ok((jpeg(&photo, profile.as_deref())?, photo.width(), photo.height()))
    })
    .await?;
    let (bytes, width, height) = encoded.map_err(|rejected| rejected.error(field))?;

    let path = format!("{DIRECTORY}/body/{}.jpg", laravel::str::random(32).to_lowercase());
    let disk = storage::disk(DISK)?;
    disk.put(&path, bytes).await?;
    let url = site_path(disk.url(&path).await?);

    Ok(BodyImage { url, width, height })
}

pub async fn delete_cover(path: &str) -> laravel::Result<()> {
    let disk = storage::disk(DISK)?;
    disk.delete(path).await?;
    disk.delete(&small_cover_path(path)).await?;

    Ok(())
}

/// Deletes the stored photos that no post shows any more, such as one taken out of the text, one uploaded to a
/// post that was never saved, or the photos of a deleted post, once they are older than the grace period.
/// Returns how many files it deleted.
pub async fn prune_unused() -> laravel::Result<usize> {
    let mut used = HashSet::new();
    for article in Article::query().get().await? {
        if let Some(cover) = &article.cover_image {
            used.insert(small_cover_path(cover));
            used.insert(cover.clone());
        }
        used.extend(body_paths(&article.body));
    }

    let cutoff = SystemTime::try_from((laravel::now() - UNUSED_GRACE_DAYS.days()).timestamp())?;
    let disk = storage::disk(DISK)?;
    let files: Vec<String> = disk.all_files(DIRECTORY).try_collect().await?;
    let mut deleted = 0;
    for path in files.iter().filter(|path| !used.contains(*path)) {
        // A disk that can't tell a file's age keeps it.
        if disk
            .last_modified(path)
            .await?
            .is_some_and(|modified| modified < cutoff)
        {
            disk.delete(path).await?;
            deleted += 1;
        }
    }

    Ok(deleted)
}

/// The stored paths of the photos in a post's body, such as `news/body/abc.jpg` for
/// `/storage/news/body/abc.jpg`, whether the body holds the path or a full URL.
fn body_paths(html: &str) -> Vec<String> {
    let prefix = format!("{DIRECTORY}/body/");
    html.match_indices(&prefix)
        .map(|(start, _)| {
            let rest = &html[start..];
            let end = rest
                .find(|c: char| !(c.is_ascii_alphanumeric() || matches!(c, '/' | '.' | '-' | '_')))
                .unwrap_or(rest.len());
            rest[..end].to_owned()
        })
        .collect()
}

/// Keeps uploaded image URLs root-relative on local storage so neither request `Host` nor proxy scheme leaks into
/// SSR head tags or triggers CSP `img-src 'self'` blocks.
fn site_path(url: String) -> String {
    url.strip_prefix(&laravel::url::to("/"))
        .map_or(url.clone(), str::to_owned)
}

/// The public URLs of a cover's large and small copies.
pub async fn cover_urls(path: &str) -> laravel::Result<(String, String)> {
    let disk = storage::disk(DISK)?;

    Ok((
        site_path(disk.url(path).await?),
        site_path(disk.url(&small_cover_path(path)).await?),
    ))
}

pub fn small_cover_path(path: &str) -> String {
    let stem = path.strip_suffix(".jpg").unwrap_or(path);

    format!("{stem}-sm.jpg")
}

/// Why an upload can't be stored, as the editor is told.
#[derive(Debug, PartialEq, Eq)]
enum Rejected {
    Unreadable,
    TooLarge,
}

impl From<ImageError> for Rejected {
    fn from(error: ImageError) -> Self {
        match error {
            ImageError::Limits(_) => Self::TooLarge,
            _ => Self::Unreadable,
        }
    }
}

impl Rejected {
    fn error(self, field: &str) -> laravel::Error {
        let message = match self {
            Self::Unreadable => "Foto tidak bisa dibaca. Coba simpan ulang sebagai JPG atau PNG.",
            Self::TooLarge => {
                "Resolusi foto terlalu besar. Perkecil dulu, misalnya sisi terpanjang 4000 piksel, lalu unggah lagi."
            }
        };
        let mut errors = InvalidInput::new();
        errors.add(field.to_owned(), message);

        errors.into()
    }
}

/// The pixels the upload describes, turned upright as the camera meant them, and the color profile to save with
/// them.
fn decode(bytes: &[u8]) -> Result<(DynamicImage, Option<Vec<u8>>), Rejected> {
    let mut limits = Limits::default();
    limits.max_image_width = Some(MAX_SIDE);
    limits.max_image_height = Some(MAX_SIDE);

    let mut reader = ImageReader::new(Cursor::new(bytes))
        .with_guessed_format()
        .map_err(|_| Rejected::Unreadable)?;
    reader.limits(limits);
    let mut decoder = reader.into_decoder()?;
    let (width, height) = decoder.dimensions();
    if u64::from(width) * u64::from(height) > MAX_PIXELS {
        return Err(Rejected::TooLarge);
    }
    let orientation = decoder.orientation()?;
    let profile = rgb_profile(&mut decoder);
    let mut photo = DynamicImage::from_decoder(decoder)?;
    photo.apply_orientation(orientation);

    Ok((photo, profile))
}

/// The upload's ICC profile. A phone's photo is in Display P3, and without the profile a browser reads the same
/// numbers as sRGB and shows duller colors. A CMYK or gray profile is left out: the pixels are saved as RGB, so
/// it would describe them wrongly.
fn rgb_profile(decoder: &mut impl ImageDecoder) -> Option<Vec<u8>> {
    let profile = decoder.icc_profile().ok()??;
    let rgb = profile.get(16..20) == Some(b"RGB ".as_slice());

    (rgb && profile.len() <= COLOR_PROFILE_MAX_BYTES).then_some(profile)
}

/// JPEG has no transparency, so a transparent PNG is laid on white rather than on black.
fn jpeg(photo: &DynamicImage, profile: Option<&[u8]>) -> Result<Vec<u8>, Rejected> {
    let rgba = photo.to_rgba8();
    let flat = RgbImage::from_fn(rgba.width(), rgba.height(), |x, y| {
        let [r, g, b, a] = rgba.get_pixel(x, y).0;
        let over_white = |channel: u8| {
            let alpha = u16::from(a);
            ((u16::from(channel) * alpha + 255 * (255 - alpha)) / 255) as u8
        };

        image::Rgb([over_white(r), over_white(g), over_white(b)])
    });

    let mut bytes = Vec::new();
    let mut encoder = JpegEncoder::new_with_quality(&mut bytes, JPEG_QUALITY);
    if let Some(profile) = profile {
        encoder
            .set_icc_profile(profile.to_vec())
            .map_err(|_| Rejected::Unreadable)?;
    }
    encoder.encode_image(&flat)?;

    Ok(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_small_cover_sits_next_to_the_large_one() {
        assert_eq!(small_cover_path("news/abc.jpg"), "news/abc-sm.jpg");
    }

    #[test]
    fn body_photos_are_found_by_path_or_full_url() {
        let body = r#"<p>Halo</p><img src="/storage/news/body/abc123.jpg" alt=""><img src="https://enscollections.com/storage/news/body/def456.jpg"><p>news/body/ di teks</p>"#;

        assert_eq!(
            body_paths(body),
            ["news/body/abc123.jpg", "news/body/def456.jpg", "news/body/"]
        );
    }

    #[test]
    fn transparent_pixels_turn_white() {
        let photo = DynamicImage::ImageRgba8(image::RgbaImage::from_pixel(4, 4, image::Rgba([0, 0, 0, 0])));
        let encoded = jpeg(&photo, None).expect("encodes");
        let decoded = image::load_from_memory(&encoded).expect("decodes").to_rgb8();

        assert!(decoded.get_pixel(1, 1).0.iter().all(|channel| *channel > 245));
    }

    #[test]
    fn files_that_are_not_images_are_unreadable() {
        assert_eq!(decode(b"not an image").err(), Some(Rejected::Unreadable));
    }

    fn png(width: u32, height: u32) -> Vec<u8> {
        let mut bytes = Vec::new();
        image::GrayImage::new(width, height)
            .write_to(&mut Cursor::new(&mut bytes), image::ImageFormat::Png)
            .expect("encodes");
        bytes
    }

    /// Only a BMP's headers, which are all the size checks read: a large photo without its pixels.
    fn bmp_header(width: i32, height: i32) -> Vec<u8> {
        let mut bytes = b"BM".to_vec();
        for word in [54_u32, 0, 54, 40] {
            bytes.extend(word.to_le_bytes());
        }
        bytes.extend(width.to_le_bytes());
        bytes.extend(height.to_le_bytes());
        bytes.extend(1_u16.to_le_bytes());
        bytes.extend(24_u16.to_le_bytes());
        bytes.extend([0_u8; 24]);
        bytes
    }

    #[test]
    fn photos_past_the_size_limits_are_too_large() {
        assert_eq!(decode(&png(MAX_SIDE + 1, 1)).err(), Some(Rejected::TooLarge));
        // 7300 × 7300 is 53 MP: each side fits, the whole does not.
        assert_eq!(decode(&bmp_header(7300, 7300)).err(), Some(Rejected::TooLarge));
    }

    /// A stand-in for an ICC profile: only its header's color space field, at bytes 16 to 20, is read here.
    fn profile(color_space: &[u8; 4], len: usize) -> Vec<u8> {
        let mut profile = vec![0; len];
        profile[16..20].copy_from_slice(color_space);
        profile
    }

    fn upload_with(profile: &[u8]) -> Vec<u8> {
        let photo = DynamicImage::ImageRgb8(RgbImage::from_pixel(4, 4, image::Rgb([200, 150, 60])));

        jpeg(&photo, Some(profile)).expect("encodes")
    }

    #[test]
    fn an_rgb_color_profile_is_saved_with_the_photo() {
        let display_p3 = profile(b"RGB ", 536);
        let (photo, carried) = decode(&upload_with(&display_p3)).expect("decodes");
        assert_eq!(carried.as_deref(), Some(display_p3.as_slice()));

        let (_, saved) = decode(&jpeg(&photo, carried.as_deref()).expect("encodes")).expect("decodes");
        assert_eq!(saved, Some(display_p3));
    }

    #[test]
    fn profiles_that_do_not_fit_the_saved_pixels_are_left_out() {
        let (_, cmyk) = decode(&upload_with(&profile(b"CMYK", 536))).expect("decodes");
        assert_eq!(cmyk, None);

        let (_, oversized) = decode(&upload_with(&profile(b"RGB ", COLOR_PROFILE_MAX_BYTES + 1))).expect("decodes");
        assert_eq!(oversized, None);
    }
}
