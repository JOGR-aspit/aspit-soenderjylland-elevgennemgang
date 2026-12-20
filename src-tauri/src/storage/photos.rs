//! Picture files the user picks for a staff member's photo
//! (features/staff.md). Only the core reads them, and only the photo made
//! from them is kept: a square from the middle of the picture, turned
//! upright, at most `PHOTO_SIDE` pixels wide, as a JPEG. Nothing about the
//! file, its path or its content reaches the log.

use std::fs;
use std::io::Cursor;
use std::path::Path;

use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::{DynamicImage, ImageDecoder, ImageFormat, ImageReader, Limits, Rgb, RgbImage};

use crate::domain::staff::{MAX_PICTURE_MEGABYTES, PHOTO_SIDE};

/// The picture cannot be made into a photo: it is not a JPEG or PNG the
/// core can read, it is too large, or the file cannot be read.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct UnusablePicture;

/// A picture this wide or high is refused before it is decoded, so a small
/// file cannot claim a huge picture.
const MAX_PICTURE_SIDE: u32 = 12_000;

/// The most memory the decoder may use: a phone photo needs about 50 MB.
const MAX_DECODER_BYTES: u64 = 512 * 1024 * 1024;

const JPEG_QUALITY: u8 = 85;

/// The photo made from the picture at `path`, as JPEG bytes.
pub fn read_photo(path: &Path) -> Result<Vec<u8>, UnusablePicture> {
    let bytes = read_picture(path)?;
    let picture = decode(bytes).map_err(|reason| {
        log::warn!("a picture could not be used: {reason}");
        UnusablePicture
    })?;
    encode(&upright_square(picture)).map_err(|error| {
        log::warn!("a photo could not be encoded: {error}");
        UnusablePicture
    })
}

fn read_picture(path: &Path) -> Result<Vec<u8>, UnusablePicture> {
    let unreadable = |error: std::io::Error| {
        log::warn!("a picture file could not be read: {:?}", error.kind());
        UnusablePicture
    };
    let size = fs::metadata(path).map_err(unreadable)?.len();
    if size > MAX_PICTURE_MEGABYTES * 1024 * 1024 {
        log::warn!("a picture file was larger than {MAX_PICTURE_MEGABYTES} MB");
        return Err(UnusablePicture);
    }
    fs::read(path).map_err(unreadable)
}

/// The picture, turned upright if it carries an orientation mark. Only
/// JPEG and PNG are decoded, within limits.
fn decode(bytes: Vec<u8>) -> Result<DynamicImage, &'static str> {
    let mut reader = ImageReader::new(Cursor::new(bytes))
        .with_guessed_format()
        .map_err(|_| "it could not be read")?;
    if !matches!(reader.format(), Some(ImageFormat::Jpeg | ImageFormat::Png)) {
        return Err("it is not a JPEG or PNG");
    }
    let mut limits = Limits::default();
    limits.max_image_width = Some(MAX_PICTURE_SIDE);
    limits.max_image_height = Some(MAX_PICTURE_SIDE);
    limits.max_alloc = Some(MAX_DECODER_BYTES);
    reader.limits(limits);
    let mut decoder = reader
        .into_decoder()
        .map_err(|_| "it could not be decoded")?;
    let orientation = decoder
        .orientation()
        .map_err(|_| "its orientation could not be read")?;
    let mut picture = DynamicImage::from_decoder(decoder).map_err(|_| "it could not be decoded")?;
    picture.apply_orientation(orientation);
    Ok(picture)
}

/// The largest square from the middle of `picture`, shrunk to at most
/// `PHOTO_SIDE` pixels, with transparent parts made white.
fn upright_square(picture: DynamicImage) -> RgbImage {
    let side = picture.width().min(picture.height());
    let square = picture.crop_imm(
        (picture.width() - side) / 2,
        (picture.height() - side) / 2,
        side,
        side,
    );
    let shrunk = if side > PHOTO_SIDE {
        square.resize_exact(PHOTO_SIDE, PHOTO_SIDE, FilterType::Lanczos3)
    } else {
        square
    };
    let rgba = shrunk.into_rgba8();
    RgbImage::from_fn(rgba.width(), rgba.height(), |x, y| {
        let [red, green, blue, alpha] = rgba.get_pixel(x, y).0;
        Rgb([red, green, blue].map(|channel| on_white(channel, alpha)))
    })
}

/// A colour channel at `alpha` over white.
fn on_white(channel: u8, alpha: u8) -> u8 {
    let blended = (u16::from(channel) * u16::from(alpha) + 255 * (255 - u16::from(alpha))) / 255;
    u8::try_from(blended).unwrap_or(u8::MAX)
}

fn encode(photo: &RgbImage) -> image::ImageResult<Vec<u8>> {
    let mut bytes = Vec::new();
    JpegEncoder::new_with_quality(&mut bytes, JPEG_QUALITY).encode_image(photo)?;
    Ok(bytes)
}

#[cfg(test)]
pub mod test_pictures {
    //! Pictures for the tests, written as the user's files would be.

    use std::path::{Path, PathBuf};

    use image::codecs::jpeg::JpegEncoder;
    use image::{ImageFormat, Rgba, RgbaImage};

    pub const RED: Rgba<u8> = Rgba([220, 30, 30, 255]);
    pub const BLUE: Rgba<u8> = Rgba([30, 30, 220, 255]);
    pub const CLEAR: Rgba<u8> = Rgba([0, 0, 0, 0]);

    /// A `width` × `height` picture whose pixels `colour` gives.
    pub fn picture(width: u32, height: u32, colour: impl Fn(u32, u32) -> Rgba<u8>) -> RgbaImage {
        RgbaImage::from_fn(width, height, colour)
    }

    pub fn png(dir: &Path, name: &str, picture: &RgbaImage) -> PathBuf {
        let path = dir.join(name);
        picture.save_with_format(&path, ImageFormat::Png).unwrap();
        path
    }

    /// A JPEG of `picture`, with an EXIF orientation mark if given, as a
    /// phone writes one (6: turn 90° clockwise to show it upright).
    pub fn jpeg(dir: &Path, name: &str, picture: &RgbaImage, orientation: Option<u16>) -> PathBuf {
        let rgb = image::DynamicImage::ImageRgba8(picture.clone()).into_rgb8();
        let mut bytes = Vec::new();
        JpegEncoder::new_with_quality(&mut bytes, 95)
            .encode_image(&rgb)
            .unwrap();
        if let Some(orientation) = orientation {
            // An APP1 segment right after the start of image: "Exif", then
            // a big-endian TIFF header with one IFD entry, the orientation.
            let mut exif = b"Exif\0\0MM\0\x2a\0\0\0\x08\0\x01\x01\x12\0\x03\0\0\0\x01".to_vec();
            exif.extend_from_slice(&orientation.to_be_bytes());
            exif.extend_from_slice(&[0, 0, 0, 0, 0, 0]);
            let length = u16::try_from(exif.len() + 2).unwrap().to_be_bytes();
            let segment = [&[0xFF, 0xE1], &length[..], &exif].concat();
            bytes.splice(2..2, segment);
        }
        let path = dir.join(name);
        std::fs::write(&path, bytes).unwrap();
        path
    }
}

#[cfg(test)]
mod tests {
    use super::test_pictures::{BLUE, CLEAR, RED, jpeg, picture, png};
    use super::*;

    fn photo_at(path: &Path) -> RgbImage {
        let bytes = read_photo(path).unwrap();
        assert_eq!(&bytes[..3], [0xFF, 0xD8, 0xFF], "a JPEG");
        image::load_from_memory_with_format(&bytes, ImageFormat::Jpeg)
            .unwrap()
            .into_rgb8()
    }

    fn is_red(pixel: Rgb<u8>) -> bool {
        let [red, green, blue] = pixel.0;
        red > 150 && green < 100 && blue < 100
    }

    fn is_blue(pixel: Rgb<u8>) -> bool {
        let [red, green, blue] = pixel.0;
        blue > 150 && red < 100 && green < 100
    }

    fn is_white(pixel: Rgb<u8>) -> bool {
        pixel.0.iter().all(|&channel| channel > 240)
    }

    #[test]
    fn keeps_the_largest_square_from_the_middle_shrunk_to_128_px() {
        let dir = tempfile::tempdir().unwrap();
        // Blue at both ends, red in the middle 400 px.
        let wide = picture(
            800,
            400,
            |x, _| if (200..600).contains(&x) { RED } else { BLUE },
        );

        let photo = photo_at(&png(dir.path(), "bred.png", &wide));

        assert_eq!(photo.dimensions(), (128, 128));
        for (x, y) in [(2, 2), (125, 2), (2, 125), (125, 125), (64, 64)] {
            assert!(
                is_red(*photo.get_pixel(x, y)),
                "({x}, {y}) is from the middle"
            );
        }
    }

    #[test]
    fn a_small_picture_is_not_made_larger() {
        let dir = tempfile::tempdir().unwrap();
        let small = picture(40, 90, |_, _| RED);

        let photo = photo_at(&png(dir.path(), "lille.png", &small));

        assert_eq!(photo.dimensions(), (40, 40));
    }

    #[test]
    fn a_phone_photo_is_turned_upright_before_it_is_cropped() {
        let dir = tempfile::tempdir().unwrap();
        // Stored on its side: red on top, blue below. Turned 90° clockwise,
        // red is on the right and blue on the left.
        let sideways = picture(600, 200, |_, y| if y < 100 { RED } else { BLUE });

        let photo = photo_at(&jpeg(dir.path(), "telefon.jpg", &sideways, Some(6)));

        assert_eq!(photo.dimensions(), (128, 128));
        assert!(is_blue(*photo.get_pixel(10, 64)), "blue on the left");
        assert!(is_red(*photo.get_pixel(117, 64)), "red on the right");
    }

    #[test]
    fn a_jpeg_without_an_orientation_mark_stays_as_it_is() {
        let dir = tempfile::tempdir().unwrap();
        let landscape = picture(600, 200, |_, y| if y < 100 { RED } else { BLUE });

        let photo = photo_at(&jpeg(dir.path(), "foto.jpg", &landscape, None));

        assert!(is_red(*photo.get_pixel(64, 10)), "red on top");
        assert!(is_blue(*photo.get_pixel(64, 117)), "blue below");
    }

    #[test]
    fn transparent_parts_become_white() {
        let dir = tempfile::tempdir().unwrap();
        let half_clear = picture(200, 200, |x, _| if x < 100 { CLEAR } else { RED });

        let photo = photo_at(&png(dir.path(), "gennemsigtig.png", &half_clear));

        assert!(is_white(*photo.get_pixel(10, 64)));
        assert!(is_red(*photo.get_pixel(117, 64)));
    }

    #[test]
    fn refuses_a_file_that_is_not_a_jpeg_or_png() {
        let dir = tempfile::tempdir().unwrap();
        let text = dir.path().join("billede.jpg");
        fs::write(&text, "not a picture").unwrap();
        let gif = dir.path().join("billede.gif");
        fs::write(&gif, b"GIF89a\x01\0\x01\0\x80\0\0\0\0\0\xff\xff\xff!\xf9\x04\x01\0\0\0\0,\0\0\0\0\x01\0\x01\0\0\x02\x02D\x01\0;").unwrap();
        let broken = dir.path().join("i-stykker.png");
        fs::write(&broken, b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR").unwrap();

        for path in [&text, &gif, &broken] {
            assert_eq!(read_photo(path), Err(UnusablePicture), "{}", path.display());
        }
        assert_eq!(
            read_photo(&dir.path().join("findes-ikke.png")),
            Err(UnusablePicture)
        );
    }

    #[test]
    fn refuses_a_file_over_20_mb_without_reading_it() {
        let dir = tempfile::tempdir().unwrap();
        let fits = picture(10, 10, |_, _| RED);
        let large = png(dir.path(), "stor.png", &fits);
        // Padding after the picture's end, so only the size can refuse it.
        // Opened for writing: Windows refuses to resize a file opened only
        // to append to it.
        let file = fs::OpenOptions::new().write(true).open(&large).unwrap();
        file.set_len(20 * 1024 * 1024 + 1).unwrap();

        assert_eq!(read_photo(&large), Err(UnusablePicture));
        file.set_len(20 * 1024 * 1024).unwrap();
        assert!(read_photo(&large).is_ok(), "20 MB is allowed");
    }
}
