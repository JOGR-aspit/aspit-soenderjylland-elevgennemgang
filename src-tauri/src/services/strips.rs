//! Each student's colours, read once for all students on a screen: the
//! colour graph's entries in a period (features/colour-graph.md) and the
//! colour history strip's most recent entries (DESIGN.md). Both carry both
//! scales, and the interface draws the one it shows
//! (features/trivsel-and-parathed.md, features/individual-reviews.md).

use std::collections::HashMap;

use chrono::NaiveDate;
use serde::Serialize;

use crate::domain::history::{self, ColourDrop, Period};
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

/// Every student's entries, oldest first, with their colours.
pub struct ColourHistory {
    by_student: HashMap<i64, Vec<Swatch>>,
}

impl ColourHistory {
    pub fn read(database: &Database) -> Result<Self, AppError> {
        let mut by_student: HashMap<i64, Vec<Swatch>> = HashMap::new();
        for record in database.entry_colours()? {
            by_student
                .entry(record.student_id)
                .or_default()
                .push(Swatch {
                    held_on: record.held_on,
                    colours: record.colours,
                });
        }
        Ok(Self { by_student })
    }

    /// The student's entries in `period`, oldest first: a colour graph's
    /// points.
    pub fn swatches_in(&self, student_id: i64, period: Period) -> Vec<Swatch> {
        self.swatches(student_id)
            .iter()
            .filter(|swatch| period.contains(swatch.held_on))
            .copied()
            .collect()
    }

    /// The student's strip on the review screen while it shows their latest
    /// entry or has it in the editor: their most recent entries.
    pub fn strip(&self, student_id: i64) -> Strip {
        history::recent_places(self.swatches(student_id))
    }

    /// The student's strip on the review screen before a new entry in the
    /// editor, whose swatch the interface adds.
    pub fn strip_before_new(&self, student_id: i64) -> Strip {
        history::recent_places_before_editor(self.swatches(student_id))
    }

    /// The date of the student's latest entry; `None` without one.
    pub fn latest_on(&self, student_id: i64) -> Option<NaiveDate> {
        self.swatches(student_id)
            .last()
            .map(|swatch| swatch.held_on)
    }

    /// The colours of the student's entry dated `date`; `None` without one.
    /// Of two on that date, the newer.
    pub fn colours_on(&self, student_id: i64, date: NaiveDate) -> Option<Colours> {
        self.swatches(student_id)
            .iter()
            .rev()
            .find(|swatch| swatch.held_on == date)
            .map(|swatch| swatch.colours)
    }

    /// Whether the student has dropped on each scale, over all their entries
    /// (FR-022).
    pub fn colour_drops(&self, student_id: i64) -> ByScale<Option<ColourDrop>> {
        let colours: Vec<Colours> = self
            .swatches(student_id)
            .iter()
            .map(|swatch| swatch.colours)
            .collect();
        history::colour_drops(&colours)
    }

    /// The student's swatches, oldest first.
    fn swatches(&self, student_id: i64) -> &[Swatch] {
        self.by_student.get(&student_id).map_or(&[], Vec::as_slice)
    }
}
