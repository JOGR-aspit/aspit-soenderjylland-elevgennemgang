//! The PDF a student's data is handed over in (features/gdpr.md): the text
//! the interface wrote, laid out on A4 pages in Figtree, which is embedded
//! so æ, ø and å show without network access, and written straight to the
//! path the user chose. No other file is written, not even a temporary one.

use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Path, PathBuf};

use krilla::Document;
use krilla::geom::Point;
use krilla::metadata::Metadata;
use krilla::page::PageSettings;
use krilla::text::{Font, TextDirection};
use rustybuzz::{Face, UnicodeBuffer};
use serde::Deserialize;

use crate::error::AppError;

/// What the PDF says, written by the interface, which holds all Danish
/// text (ARCHITECTURE.md).
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub struct PdfDocument {
    /// The title in the PDF's properties, such as the student's name.
    pub title: String,
    /// In reading order.
    pub blocks: Vec<Block>,
}

/// A paragraph of the PDF. Line breaks in the text are kept.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub struct Block {
    pub style: Style,
    pub text: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Style {
    /// The student's name, at the top.
    Title,
    /// A review.
    Heading,
    /// Such as "Opsummering" and "Handlinger" in a review.
    Label,
    Text,
    /// An action point, after a bullet.
    Point,
    /// Small print, such as when and where the PDF was made.
    Note,
}

/// Writes `document` as a PDF at `path`, adding the ending `.pdf` if the
/// path lacks it. Gives the path written. A file the user chose is
/// replaced, but never one that only the added ending names, because the
/// save dialog did not ask about it. If the file cannot be written
/// completely, what was written is deleted.
pub fn write(path: &Path, document: &PdfDocument) -> Result<PathBuf, AppError> {
    let (path, ending_added) = with_pdf_ending(path);
    let bytes = render(document).ok_or_else(|| {
        log::error!("could not make the PDF");
        AppError::CannotWrite
    })?;
    let file = File::options()
        .write(true)
        .truncate(true)
        .create(!ending_added)
        .create_new(ending_added)
        .open(&path)
        .map_err(|error| {
            log::warn!("could not create the PDF: {:?}", error.kind());
            AppError::CannotWrite
        })?;
    fill(&path, file, &bytes)?;
    Ok(path)
}

/// Where a PDF's bytes go: a file, which is made durable once written.
trait Sink: Write {
    fn sync(&mut self) -> io::Result<()>;
}

impl Sink for File {
    fn sync(&mut self) -> io::Result<()> {
        self.sync_all()
    }
}

/// Writes `bytes` to `file`, just opened at `path`. If that fails part way,
/// `path` is deleted, so no half-written PDF is left there.
fn fill(path: &Path, mut file: impl Sink, bytes: &[u8]) -> Result<(), AppError> {
    if let Err(error) = file.write_all(bytes).and_then(|()| file.sync()) {
        log::warn!("could not write the PDF: {:?}", error.kind());
        drop(file);
        if let Err(error) = fs::remove_file(path)
            && error.kind() != io::ErrorKind::NotFound
        {
            log::warn!("could not delete a partly written PDF: {:?}", error.kind());
        }
        return Err(AppError::CannotWrite);
    }
    Ok(())
}

/// The path with the ending `.pdf`, and whether it had to be added.
fn with_pdf_ending(path: &Path) -> (PathBuf, bool) {
    let is_pdf = path
        .extension()
        .is_some_and(|ending| ending.eq_ignore_ascii_case("pdf"));
    if is_pdf {
        (path.to_path_buf(), false)
    } else {
        let mut name = path.as_os_str().to_owned();
        name.push(".pdf");
        (PathBuf::from(name), true)
    }
}

/// A4 in points.
const PAGE_WIDTH: f32 = 595.28;
const PAGE_HEIGHT: f32 = 841.89;
/// 2 cm on every side.
const MARGIN: f32 = 56.69;
const CONTENT_WIDTH: f32 = PAGE_WIDTH - 2.0 * MARGIN;
const BOTTOM: f32 = PAGE_HEIGHT - MARGIN;
const LINE_HEIGHT: f32 = 1.4;
const BULLET: &str = "•";

/// How a style looks: plain black text, so the PDF prints well in black
/// and white (features/gdpr.md).
struct Look {
    bold: bool,
    size: f32,
    space_before: f32,
    indent: f32,
}

impl Style {
    const fn look(self) -> Look {
        let (bold, size, space_before, indent) = match self {
            Self::Title => (true, 20.0, 0.0, 0.0),
            Self::Heading => (true, 13.0, 20.0, 0.0),
            Self::Label => (true, 11.0, 8.0, 0.0),
            Self::Text => (false, 11.0, 4.0, 0.0),
            Self::Point => (false, 11.0, 2.0, 14.0),
            Self::Note => (false, 9.0, 4.0, 0.0),
        };
        Look {
            bold,
            size,
            space_before,
            indent,
        }
    }

    /// A heading or label never ends a page: its first line goes with it.
    const fn keeps_with_next(self) -> bool {
        matches!(self, Self::Title | Self::Heading | Self::Label)
    }
}

/// The embedded fonts, for drawing and for measuring the same glyphs.
struct Fonts {
    regular: (Font, Face<'static>),
    bold: (Font, Face<'static>),
}

static REGULAR: &[u8] = include_bytes!("../../fonts/Figtree-Regular.ttf");
static BOLD: &[u8] = include_bytes!("../../fonts/Figtree-Bold.ttf");

impl Fonts {
    fn load() -> Option<Self> {
        let load = |bytes: &'static [u8]| {
            Some((
                Font::new(bytes.to_vec().into(), 0)?,
                Face::from_slice(bytes, 0)?,
            ))
        };
        Some(Self {
            regular: load(REGULAR)?,
            bold: load(BOLD)?,
        })
    }

    fn get(&self, bold: bool) -> &(Font, Face<'static>) {
        if bold { &self.bold } else { &self.regular }
    }

    /// The width of `text` on one line, shaped as krilla draws it.
    fn width(&self, text: &str, bold: bool, size: f32) -> f32 {
        let face = &self.get(bold).1;
        let mut buffer = UnicodeBuffer::new();
        buffer.push_str(text);
        let shaped = rustybuzz::shape(face, &[], buffer);
        let units: i32 = shaped
            .glyph_positions()
            .iter()
            .map(|position| position.x_advance)
            .sum();
        to_points(units, face.units_per_em(), size)
    }
}

/// Font units as points at `size`. Both numbers are far below 2^24, so
/// `f32` holds them exactly.
#[allow(clippy::cast_precision_loss)]
fn to_points(units: i32, units_per_em: i32, size: f32) -> f32 {
    units as f32 / units_per_em as f32 * size
}

/// A line of text in its place on a page.
#[derive(Debug, Clone, PartialEq)]
struct Line {
    page: usize,
    x: f32,
    baseline: f32,
    bold: bool,
    size: f32,
    text: String,
    /// The first line of an action point, which gets the bullet.
    bullet: bool,
}

fn render(document: &PdfDocument) -> Option<Vec<u8>> {
    let fonts = Fonts::load()?;
    let lines = lay_out(document, &fonts);
    let pages = lines.last().map_or(1, |line| line.page + 1);
    let mut pdf = Document::new();
    pdf.set_metadata(
        Metadata::new()
            .title(document.title.clone())
            .language("da".into()),
    );
    for page_number in 0..pages {
        let mut page = pdf.start_page_with(PageSettings::from_wh(PAGE_WIDTH, PAGE_HEIGHT)?);
        let mut surface = page.surface();
        for line in lines.iter().filter(|line| line.page == page_number) {
            let font = fonts.get(line.bold).0.clone();
            if line.bullet {
                let at = Point::from_xy(line.x - Style::Point.look().indent, line.baseline);
                surface.draw_text(
                    at,
                    font.clone(),
                    line.size,
                    BULLET,
                    false,
                    TextDirection::Auto,
                );
            }
            let at = Point::from_xy(line.x, line.baseline);
            surface.draw_text(at, font, line.size, &line.text, false, TextDirection::Auto);
        }
        surface.finish();
        page.finish();
    }
    pdf.finish().ok()
}

/// Places every line of the document on the pages, top to bottom.
fn lay_out(document: &PdfDocument, fonts: &Fonts) -> Vec<Line> {
    let mut lines = Vec::new();
    let mut page = 0;
    let mut top = MARGIN;
    for (index, block) in document.blocks.iter().enumerate() {
        let look = block.style.look();
        let line_height = look.size * LINE_HEIGHT;
        let wrapped = wrap(
            &block.text,
            fonts,
            look.bold,
            look.size,
            CONTENT_WIDTH - look.indent,
        );
        if top > MARGIN {
            top += look.space_before;
        }
        let mut needed = line_height;
        if block.style.keeps_with_next()
            && let Some(next) = document.blocks.get(index + 1)
        {
            let next = next.style.look();
            needed += next.space_before + next.size * LINE_HEIGHT;
        }
        if top + needed > BOTTOM {
            page += 1;
            top = MARGIN;
        }
        for (number, text) in wrapped.into_iter().enumerate() {
            if top + line_height > BOTTOM {
                page += 1;
                top = MARGIN;
            }
            lines.push(Line {
                page,
                x: MARGIN + look.indent,
                baseline: top + look.size,
                bold: look.bold,
                size: look.size,
                text,
                bullet: block.style == Style::Point && number == 0,
            });
            top += line_height;
        }
    }
    lines
}

/// Breaks `text` into lines no wider than `width`, between words where
/// possible. Each line in the text starts a new line; a word wider than a
/// line is broken between letters.
fn wrap(text: &str, fonts: &Fonts, bold: bool, size: f32, width: f32) -> Vec<String> {
    let fits = |line: &str| fonts.width(line, bold, size) <= width;
    let mut lines = Vec::new();
    for paragraph in text.split('\n') {
        let mut line = String::new();
        for word in paragraph.split_whitespace() {
            let joined = if line.is_empty() {
                word.to_owned()
            } else {
                format!("{line} {word}")
            };
            if fits(&joined) {
                line = joined;
                continue;
            }
            if !line.is_empty() {
                lines.push(std::mem::take(&mut line));
            }
            for letter in word.chars() {
                line.push(letter);
                if !fits(&line) && line.chars().count() > 1 {
                    line.pop();
                    lines.push(std::mem::take(&mut line));
                    line.push(letter);
                }
            }
        }
        lines.push(line);
    }
    lines
}

#[cfg(test)]
mod tests {
    use super::*;

    fn block(style: Style, text: &str) -> Block {
        Block {
            style,
            text: text.into(),
        }
    }

    fn document(blocks: Vec<Block>) -> PdfDocument {
        PdfDocument {
            title: "Mads Hansen".into(),
            blocks,
        }
    }

    fn fonts() -> Fonts {
        Fonts::load().unwrap()
    }

    const LONG: &str = "Mads har haft en svær periode med fravær og søvn, men han møder nu \
        op hver dag og arbejder godt sammen med de andre på holdet om opgaverne.";

    #[test]
    fn both_fonts_have_every_danish_letter() {
        let fonts = fonts();
        for (_, face) in [&fonts.regular, &fonts.bold] {
            for letter in "æøåÆØÅéü•·–".chars() {
                assert!(
                    face.glyph_index(letter).is_some(),
                    "{letter} is in the font"
                );
            }
        }
    }

    #[test]
    fn wraps_text_between_words_within_the_margins() {
        let fonts = fonts();

        let lines = wrap(LONG, &fonts, false, 11.0, 200.0);

        assert!(lines.len() > 2);
        for line in &lines {
            assert!(fonts.width(line, false, 11.0) <= 200.0, "{line:?} fits");
        }
        assert_eq!(
            lines.join(" "),
            LONG.split_whitespace().collect::<Vec<_>>().join(" ")
        );
    }

    #[test]
    fn keeps_the_lines_of_the_text() {
        let lines = wrap("Trives.\n\nGod uge.", &fonts(), false, 11.0, CONTENT_WIDTH);

        assert_eq!(lines, ["Trives.", "", "God uge."]);
    }

    #[test]
    fn breaks_a_word_wider_than_a_line_between_letters() {
        let fonts = fonts();
        let word = "Æ".repeat(60);

        let lines = wrap(&word, &fonts, false, 11.0, 100.0);

        assert!(lines.len() > 1);
        assert_eq!(lines.concat(), word);
        for line in &lines {
            assert!(fonts.width(line, false, 11.0) <= 100.0);
        }
    }

    #[test]
    fn places_every_line_inside_the_margins_and_goes_on_to_new_pages() {
        let mut blocks = vec![block(Style::Title, "Mads Hansen")];
        for review in 0..40 {
            blocks.push(block(Style::Heading, &format!("Gennemgang {review}")));
            blocks.push(block(Style::Text, LONG));
            blocks.push(block(Style::Point, "Ring til mor og aftal et møde"));
        }

        let lines = lay_out(&document(blocks), &fonts());

        assert!(lines.last().unwrap().page >= 3, "several pages");
        for line in &lines {
            assert!(
                line.baseline > MARGIN && line.baseline <= BOTTOM,
                "{line:?}"
            );
        }
        let first = &lines[0];
        assert_eq!((first.page, first.text.as_str()), (0, "Mads Hansen"));
    }

    #[test]
    fn a_heading_is_never_the_last_line_on_a_page() {
        let mut blocks = Vec::new();
        for review in 0..60 {
            blocks.push(block(Style::Heading, &format!("Gennemgang {review}")));
            blocks.push(block(Style::Text, "Trives."));
        }

        let lines = lay_out(&document(blocks), &fonts());

        for pair in lines.windows(2) {
            if pair[0].text.starts_with("Gennemgang") {
                assert_eq!(
                    pair[0].page, pair[1].page,
                    "{:?} keeps its text",
                    pair[0].text
                );
            }
        }
    }

    #[test]
    fn an_action_point_gets_a_bullet_on_its_first_line_only() {
        let lines = lay_out(
            &document(vec![block(Style::Point, &format!("{LONG} {LONG}"))]),
            &fonts(),
        );

        assert!(lines.len() > 1);
        assert!(lines[0].bullet);
        assert!(lines[1..].iter().all(|line| !line.bullet));
        assert!(
            lines.iter().all(|line| line.x > MARGIN),
            "indented under the bullet"
        );
    }

    #[test]
    fn writes_a_pdf_at_the_chosen_path_and_nowhere_else() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir
            .path()
            .join("Elevgennemgang - Mads Hansen - 2026-12-09.pdf");

        let written = write(
            &path,
            &document(vec![
                block(Style::Title, "Mads Hansen"),
                block(Style::Text, "Ærø, Østergård og Åbenrå"),
            ]),
        )
        .unwrap();

        assert_eq!(written, path);
        assert!(fs::read(&path).unwrap().starts_with(b"%PDF-"));
        assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 1);
    }

    #[test]
    fn a_path_without_the_pdf_ending_gets_it() {
        let dir = tempfile::tempdir().unwrap();

        let written = write(&dir.path().join("Mads"), &document(Vec::new())).unwrap();

        assert_eq!(written, dir.path().join("Mads.pdf"));
        assert!(written.is_file());
        assert_eq!(
            with_pdf_ending(Path::new("Mads.PDF")),
            (PathBuf::from("Mads.PDF"), false)
        );
    }

    #[test]
    fn an_added_ending_never_replaces_a_file_the_user_did_not_choose() {
        let dir = tempfile::tempdir().unwrap();
        let existing = dir.path().join("Mads.pdf");
        fs::write(&existing, "en anden PDF").unwrap();

        let result = write(&dir.path().join("Mads"), &document(Vec::new()));

        assert_eq!(result, Err(AppError::CannotWrite));
        assert_eq!(fs::read_to_string(&existing).unwrap(), "en anden PDF");
    }

    #[test]
    fn a_chosen_pdf_is_replaced() {
        let dir = tempfile::tempdir().unwrap();
        let chosen = dir.path().join("Mads.pdf");
        fs::write(&chosen, "den gamle").unwrap();

        write(&chosen, &document(Vec::new())).unwrap();

        assert!(fs::read(&chosen).unwrap().starts_with(b"%PDF-"));
    }

    /// Takes a few bytes, then fails, as a full disk does.
    struct FailsPartWay {
        taken: usize,
    }

    impl Write for FailsPartWay {
        fn write(&mut self, bytes: &[u8]) -> io::Result<usize> {
            if self.taken >= 10 {
                return Err(io::Error::other("the disk is full"));
            }
            let taken = bytes.len().min(5);
            self.taken += taken;
            Ok(taken)
        }

        fn flush(&mut self) -> io::Result<()> {
            Ok(())
        }
    }

    impl Sink for FailsPartWay {
        fn sync(&mut self) -> io::Result<()> {
            Ok(())
        }
    }

    #[test]
    fn a_pdf_written_part_way_is_deleted() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("Mads.pdf");
        fs::write(&path, "%PDF-1.7 halv").unwrap();

        let result = fill(&path, FailsPartWay { taken: 0 }, &[b'x'; 100]);

        assert_eq!(result, Err(AppError::CannotWrite));
        assert!(!path.exists());
    }

    #[test]
    fn a_place_that_cannot_be_written_is_reported() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("findes-ikke").join("Mads.pdf");

        assert_eq!(
            write(&path, &document(Vec::new())),
            Err(AppError::CannotWrite)
        );
        assert!(!path.exists());
    }

    #[test]
    fn the_interface_sends_the_document_as_title_and_styled_blocks() {
        let json = serde_json::json!({
            "title": "Mads Hansen",
            "blocks": [
                { "style": "title", "text": "Mads Hansen" },
                { "style": "heading", "text": "9. december 2026" },
                { "style": "label", "text": "Handlinger" },
                { "style": "text", "text": "Trives." },
                { "style": "point", "text": "Ring til mor" },
                { "style": "note", "text": "AspIT Sønderjylland" },
            ],
        });

        let document: PdfDocument = serde_json::from_value(json).unwrap();

        assert_eq!(document.blocks.len(), 6);
        assert_eq!(document.blocks[4], block(Style::Point, "Ring til mor"));
    }
}
