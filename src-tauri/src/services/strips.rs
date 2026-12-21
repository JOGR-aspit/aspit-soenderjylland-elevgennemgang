//! The colour history strip (DESIGN.md): each student's colours in their
//! own most recent entries, read once for all students on a screen. A strip
//! carries both scales, and the interface draws the one it shows
//! (features/trivsel-and-parathed.md, features/individual-reviews.md).

use std::collections::HashMap;

use chrono::NaiveDate;
use serde::Serialize;

use crate::domain::history::{self, ColourDrop};
use crate::domain::reviews::{ByScale, Colours};
use crate::error::AppError;
use crate::storage::database::Database;

/// The colours of one of a student's entries, with its date.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Swatch {
    pub held_on: NaiveDate,
    /// `None` on a scale without a colour.
    pub colours: Colours,
}

/// The places of a strip, oldest first: `None` for a blank place, which
/// comes before the swatches of a student with few entries.
pub type Strip = Vec<Option<Swatch>>;

/// One entry in a student's colour history.
struct Placed {
    review_id: i64,
    swatch: Swatch,
}

/// Every student's entries, oldest first, with their colours.
pub struct ColourHistory {
    by_student: HashMap<i64, Vec<Placed>>,
}

impl ColourHistory {
    pub fn read(database: &Database) -> Result<Self, AppError> {
        let mut by_student: HashMap<i64, Vec<Placed>> = HashMap::new();
        for record in database.entry_colours()? {
            by_student
                .entry(record.student_id)
                .or_default()
                .push(Placed {
                    review_id: record.review_id,
                    swatch: Swatch {
                        held_on: record.held_on,
                        colours: record.colours,
                    },
                });
        }
        Ok(Self { by_student })
    }

    /// The student's strip on the overview: their most recent entries.
    pub fn strip(&self, student_id: i64) -> Strip {
        history::recent_places(&self.swatches(student_id, None))
    }

    /// The student's strip on the review screen, before their entry in the
    /// review `review_id`, whose swatch the interface adds.
    pub fn strip_before_review(&self, student_id: i64, review_id: i64) -> Strip {
        history::recent_places_before_editor(&self.swatches(student_id, Some(review_id)))
    }

    /// The date of the student's latest entry; `None` without one.
    pub fn latest_on(&self, student_id: i64) -> Option<NaiveDate> {
        self.placed(student_id)
            .last()
            .map(|placed| placed.swatch.held_on)
    }

    /// Whether the student has dropped on each scale, over all their entries
    /// (FR-022).
    pub fn colour_drops(&self, student_id: i64) -> ByScale<Option<ColourDrop>> {
        let colours: Vec<Colours> = self
            .placed(student_id)
            .iter()
            .map(|placed| placed.swatch.colours)
            .collect();
        history::colour_drops(&colours)
    }

    /// The student's swatches, oldest first, without their entry in the
    /// review `left_out`.
    fn swatches(&self, student_id: i64, left_out: Option<i64>) -> Vec<Swatch> {
        self.placed(student_id)
            .iter()
            .filter(|placed| Some(placed.review_id) != left_out)
            .map(|placed| placed.swatch)
            .collect()
    }

    fn placed(&self, student_id: i64) -> &[Placed] {
        self.by_student.get(&student_id).map_or(&[], Vec::as_slice)
    }
}
