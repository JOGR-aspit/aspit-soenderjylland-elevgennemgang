//! The colour history strip (DESIGN.md): each student's colour in each
//! review, read once for all students on a screen.

use std::collections::HashMap;

use chrono::NaiveDate;
use serde::Serialize;

use crate::domain::history::{self, ColourDrop};
use crate::domain::reviews::Colour;
use crate::error::AppError;
use crate::storage::database::Database;
use crate::storage::reviews::ReviewRecord;

/// A student's place in one review of a strip.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Swatch {
    pub held_on: NaiveDate,
    /// `None` when the student took part without a colour.
    pub colour: Option<Colour>,
}

/// One place per review, oldest first: `None` where the student was not in
/// the review, so strips line up across students.
pub type Strip = Vec<Option<Swatch>>;

/// Every review, and every student's colour in the reviews they took part
/// in.
pub struct ColourHistory {
    /// Oldest first.
    pub reviews: Vec<ReviewRecord>,
    /// By review and student ID.
    taken_part: HashMap<(i64, i64), Option<Colour>>,
}

impl ColourHistory {
    pub fn read(database: &Database) -> Result<Self, AppError> {
        let taken_part = database
            .participations()?
            .into_iter()
            .map(|place| ((place.review_id, place.student_id), place.colour))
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
                    .map(|&colour| Swatch {
                        held_on: review.held_on,
                        colour,
                    })
            })
            .collect()
    }

    /// Whether the student has dropped, over every review they took part in
    /// (FR-022).
    pub fn colour_drop(&self, student_id: i64) -> Option<ColourDrop> {
        history::colour_drop(
            self.reviews
                .iter()
                .filter_map(|review| self.taken_part.get(&(review.id, student_id)).copied()),
        )
    }
}
