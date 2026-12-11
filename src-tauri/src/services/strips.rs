//! The colour history strip (DESIGN.md): each student's colours in each
//! review, read once for all students on a screen. A strip carries both
//! scales, and the interface draws the one it shows
//! (features/trivsel-and-parathed.md).

use std::collections::HashMap;

use chrono::NaiveDate;
use serde::Serialize;

use crate::domain::history::{self, ColourDrop};
use crate::domain::reviews::{ByScale, Colours};
use crate::error::AppError;
use crate::storage::database::Database;
use crate::storage::reviews::ReviewRecord;

/// A student's place in one review of a strip.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Swatch {
    pub held_on: NaiveDate,
    /// `None` on a scale where the student took part without a colour.
    pub colours: Colours,
}

/// One place per review, oldest first: `None` where the student was not in
/// the review, so strips line up across students.
pub type Strip = Vec<Option<Swatch>>;

/// Every review, and every student's colours in the reviews they took part
/// in.
pub struct ColourHistory {
    /// Oldest first.
    pub reviews: Vec<ReviewRecord>,
    /// By review and student ID.
    taken_part: HashMap<(i64, i64), Colours>,
}

impl ColourHistory {
    pub fn read(database: &Database) -> Result<Self, AppError> {
        let taken_part = database
            .participations()?
            .into_iter()
            .map(|place| ((place.review_id, place.student_id), place.colours))
            .collect();
        Ok(Self {
            reviews: database.reviews()?,
            taken_part,
        })
    }

    /// The student's strip over `reviews`.
    pub fn strip(&self, student_id: i64, reviews: &[ReviewRecord]) -> Strip {
        reviews
            .iter()
            .map(|review| {
                self.taken_part
                    .get(&(review.id, student_id))
                    .map(|&colours| Swatch {
                        held_on: review.held_on,
                        colours,
                    })
            })
            .collect()
    }

    /// Whether the student has dropped on each scale, over every review they
    /// took part in (FR-022).
    pub fn colour_drops(&self, student_id: i64) -> ByScale<Option<ColourDrop>> {
        let colours: Vec<Colours> = self
            .reviews
            .iter()
            .filter_map(|review| self.taken_part.get(&(review.id, student_id)).copied())
            .collect();
        history::colour_drops(&colours)
    }
}
