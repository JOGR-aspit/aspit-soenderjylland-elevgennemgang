//! The rules for reviews (features/review.md): who takes part, which dates a
//! review can have, and what is kept of an entry.

use chrono::NaiveDate;
use serde::{Deserialize, Serialize};

use crate::domain::semester::{StartTerm, semester_on};
use crate::domain::students;

/// The longest summary, in characters.
pub const MAX_SUMMARY_CHARS: usize = 2000;

/// The longest action point, in characters after trimming.
pub const MAX_ACTION_POINT_CHARS: usize = 300;

/// The colour a student gets in a review (Grøn, Gul, Rød).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Colour {
    Green,
    Yellow,
    Red,
}

/// A student takes part in a review if they are current and have started by
/// the review date (FR-011).
pub fn takes_part(start: StartTerm, archived_on: Option<NaiveDate>, date: NaiveDate) -> bool {
    students::is_current(archived_on) && semester_on(start, date).is_some()
}

/// How far a review has come.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Progress {
    /// Students with a colour.
    pub coloured: usize,
    pub total: usize,
    /// Every student has a colour, which is how a review shows as done:
    /// there is no separate finish step.
    pub complete: bool,
}

/// The progress of a review whose students have `colours`. A review without
/// students is not complete, because nobody has been given a colour.
pub fn progress(colours: impl IntoIterator<Item = Option<Colour>>) -> Progress {
    let (coloured, total) = colours
        .into_iter()
        .fold((0, 0), |(coloured, total), colour| {
            (coloured + usize::from(colour.is_some()), total + 1)
        });
    Progress {
        coloured,
        total,
        complete: total > 0 && coloured == total,
    }
}

/// Why a review cannot be held on a date.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum DateProblem {
    /// A review is started on the day it is held, so a later date is a
    /// mistake that would lock the reviews before it.
    AfterToday,
    /// Before the review before it, which would change the reviews' order.
    BeforeEarlier,
    /// No student had started by the date, so the review would be empty.
    NoStudents,
}

/// Whether a review can be held on `date`: not after `today`, and not before
/// `earliest`, the date of the review before it. Two reviews can share a date.
pub fn date_problem(
    date: NaiveDate,
    today: NaiveDate,
    earliest: Option<NaiveDate>,
) -> Option<DateProblem> {
    if date > today {
        Some(DateProblem::AfterToday)
    } else if earliest.is_some_and(|earliest| date < earliest) {
        Some(DateProblem::BeforeEarlier)
    } else {
        None
    }
}

/// One student's entry in one review, as typed or as stored.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    pub colour: Option<Colour>,
    pub summary: String,
    /// In the order typed.
    pub action_points: Vec<String>,
}

/// Why an entry cannot be kept. The interface stops typing at the limits,
/// so these only reach the core through a mistake in the interface.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum EntryProblem {
    SummaryTooLong,
    ActionPointTooLong,
}

impl Entry {
    /// What is kept of an entry as typed: the summary as typed, or nothing if
    /// it is only spaces, and the action points without surrounding spaces,
    /// leaving out empty ones. `None` when nothing is left, because a student
    /// without a colour, a summary or action points has no entry (FR-016).
    pub fn clean(self) -> Result<Option<Self>, EntryProblem> {
        let summary = if self.summary.trim().is_empty() {
            String::new()
        } else {
            self.summary
        };
        if summary.chars().count() > MAX_SUMMARY_CHARS {
            return Err(EntryProblem::SummaryTooLong);
        }
        let action_points: Vec<String> = self
            .action_points
            .iter()
            .map(|point| point.trim())
            .filter(|point| !point.is_empty())
            .map(str::to_owned)
            .collect();
        if action_points
            .iter()
            .any(|point| point.chars().count() > MAX_ACTION_POINT_CHARS)
        {
            return Err(EntryProblem::ActionPointTooLong);
        }
        let entry = Self {
            colour: self.colour,
            summary,
            action_points,
        };
        Ok(entry.has_content().then_some(entry))
    }

    fn has_content(&self) -> bool {
        self.colour.is_some() || !self.summary.is_empty() || !self.action_points.is_empty()
    }

    /// The entry has text but no colour: the list marks it "Mangler farve",
    /// and the overview treats it as having no colour.
    pub const fn lacks_colour(&self) -> bool {
        self.colour.is_none()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::semester::test_terms::{august, january};

    fn date(year: i32, month: u32, day: u32) -> NaiveDate {
        NaiveDate::from_ymd_opt(year, month, day).unwrap()
    }

    fn entry(colour: Option<Colour>, summary: &str, action_points: &[&str]) -> Entry {
        Entry {
            colour,
            summary: summary.into(),
            action_points: action_points.iter().map(|&point| point.into()).collect(),
        }
    }

    #[test]
    fn current_students_who_have_started_take_part() {
        let review = date(2026, 12, 9);

        assert!(takes_part(august(2025), None, review));
        assert!(takes_part(august(2026), None, review));
        assert!(!takes_part(january(2027), None, review), "starts later");
        assert!(
            !takes_part(august(2025), Some(date(2026, 11, 1)), review),
            "a former student"
        );
    }

    #[test]
    fn a_student_takes_part_from_the_first_day_of_their_term() {
        assert!(takes_part(august(2026), None, date(2026, 8, 1)));
        assert!(!takes_part(august(2026), None, date(2026, 7, 31)));
    }

    #[test]
    fn a_review_date_is_not_after_today() {
        let today = date(2026, 12, 9);

        assert_eq!(date_problem(today, today, None), None);
        assert_eq!(
            date_problem(date(2026, 12, 10), today, None),
            Some(DateProblem::AfterToday)
        );
    }

    #[test]
    fn a_review_date_is_not_before_the_review_before_it() {
        let today = date(2026, 12, 9);
        let earlier = Some(date(2026, 8, 12));

        assert_eq!(date_problem(date(2026, 8, 12), today, earlier), None);
        assert_eq!(date_problem(date(2026, 10, 1), today, earlier), None);
        assert_eq!(
            date_problem(date(2026, 8, 11), today, earlier),
            Some(DateProblem::BeforeEarlier)
        );
    }

    #[test]
    fn keeps_the_summary_as_typed_and_trims_action_points() {
        let typed = entry(
            Some(Colour::Yellow),
            "  Trives.\nSover dårligt. ",
            &[" Ring til mor ", "", "   ", "Tal med Søren"],
        );

        assert_eq!(
            typed.clean(),
            Ok(Some(entry(
                Some(Colour::Yellow),
                "  Trives.\nSover dårligt. ",
                &["Ring til mor", "Tal med Søren"],
            )))
        );
    }

    #[test]
    fn a_summary_of_only_spaces_is_no_summary() {
        assert_eq!(
            entry(Some(Colour::Green), " \n\t ", &[]).clean(),
            Ok(Some(entry(Some(Colour::Green), "", &[])))
        );
        // Also beyond the limit: there is nothing to keep, so nothing to refuse.
        let spaces = " ".repeat(MAX_SUMMARY_CHARS + 1);
        assert_eq!(entry(None, &spaces, &[]).clean(), Ok(None));
    }

    #[test]
    fn an_entry_without_colour_summary_or_action_points_is_not_kept() {
        assert_eq!(entry(None, "", &[]).clean(), Ok(None));
        assert_eq!(entry(None, "  \n", &["", "  "]).clean(), Ok(None));
    }

    #[test]
    fn an_entry_with_text_and_no_colour_is_kept_and_lacks_a_colour() {
        let kept = entry(None, "", &["Ring til mor"]).clean().unwrap().unwrap();

        assert!(kept.lacks_colour());
        assert!(!entry(Some(Colour::Red), "", &[]).lacks_colour());
    }

    #[test]
    fn refuses_text_over_the_limits_counted_in_characters() {
        // Each "æ" is two bytes, so this checks characters, not bytes.
        let summary = "æ".repeat(MAX_SUMMARY_CHARS);
        assert!(entry(None, &summary, &[]).clean().is_ok());
        assert_eq!(
            entry(None, &format!("{summary}æ"), &[]).clean(),
            Err(EntryProblem::SummaryTooLong)
        );

        let point = "ø".repeat(MAX_ACTION_POINT_CHARS);
        assert!(entry(None, "", &[&format!("  {point}  ")]).clean().is_ok());
        assert_eq!(
            entry(None, "", &[&format!("{point}ø")]).clean(),
            Err(EntryProblem::ActionPointTooLong)
        );
    }

    #[test]
    fn a_review_is_complete_when_every_student_has_a_colour() {
        let green = Some(Colour::Green);
        assert_eq!(
            progress([green, None, Some(Colour::Red)]),
            Progress {
                coloured: 2,
                total: 3,
                complete: false,
            }
        );
        assert!(progress([green, Some(Colour::Yellow)]).complete);
    }

    #[test]
    fn a_review_without_students_is_not_complete() {
        assert_eq!(
            progress([]),
            Progress {
                coloured: 0,
                total: 0,
                complete: false,
            }
        );
    }

    #[test]
    fn colours_reach_the_interface_by_their_english_names() {
        assert_eq!(
            serde_json::to_value([Colour::Green, Colour::Yellow, Colour::Red]).unwrap(),
            serde_json::json!(["green", "yellow", "red"])
        );
    }
}
