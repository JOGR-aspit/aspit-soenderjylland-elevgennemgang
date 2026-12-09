//! Which semester a student is in (PRD FR-005). A semester starts on
//! 1 January and on 1 August, and every student starts at one of the two.

use std::ops::RangeInclusive;

use chrono::{Datelike, NaiveDate};
use serde::{Deserialize, Serialize};

/// The two semester starts in a year.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Term {
    January,
    August,
}

impl Term {
    const fn month(self) -> u32 {
        match self {
            Self::January => 1,
            Self::August => 8,
        }
    }
}

/// The semester start a student started at, for example August 2025.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(try_from = "UncheckedStartTerm")]
pub struct StartTerm {
    term: Term,
    year: i32,
}

/// Years with four digits, so the first day is stored as `YYYY-MM-DD`.
const STORABLE_YEARS: RangeInclusive<i32> = 1..=9999;

/// The earliest start year the form offers.
const FIRST_OFFERED_YEAR: i32 = 2000;

impl StartTerm {
    pub fn new(term: Term, year: i32) -> Option<Self> {
        STORABLE_YEARS
            .contains(&year)
            .then_some(Self { term, year })
    }

    /// The most recent semester start on or before `date`.
    pub fn containing(date: NaiveDate) -> Self {
        let term = if date.month() >= Term::August.month() {
            Term::August
        } else {
            Term::January
        };
        Self {
            term,
            year: date.year(),
        }
    }

    /// 1 January or 1 August of the start year.
    pub fn first_day(self) -> NaiveDate {
        NaiveDate::from_ymd_opt(self.year, self.term.month(), 1)
            .expect("a start term's year is within chrono's range")
    }

    /// The start term that begins on `date`, if `date` is 1 January or 1 August.
    pub fn from_first_day(date: NaiveDate) -> Option<Self> {
        let term = match date.month() {
            1 => Term::January,
            8 => Term::August,
            _ => return None,
        };
        if date.day() == 1 {
            Self::new(term, date.year())
        } else {
            None
        }
    }

    /// Counts semester starts: each year has two, January before August.
    fn index(self) -> i64 {
        let within_year = match self.term {
            Term::January => 0,
            Term::August => 1,
        };
        i64::from(self.year) * 2 + within_year
    }
}

/// The semester a student who started at `start` is in on `date`, counting
/// from 1, or `None` before they start. There is no upper limit, because a
/// student can stay longer than usual.
pub fn semester_on(start: StartTerm, date: NaiveDate) -> Option<u32> {
    let starts_since = StartTerm::containing(date).index() - start.index();
    u32::try_from(starts_since + 1)
        .ok()
        .filter(|&semester| semester >= 1)
}

/// What the form offers when a start term is chosen.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StartTermChoices {
    /// The term `today` is in: the default for a new student.
    pub suggested: StartTerm,
    pub first_year: i32,
    /// Next year, so new students can be added before they start.
    pub last_year: i32,
}

pub fn start_term_choices(today: NaiveDate) -> StartTermChoices {
    StartTermChoices {
        suggested: StartTerm::containing(today),
        first_year: FIRST_OFFERED_YEAR,
        last_year: today.year() + 1,
    }
}

/// A start term as the interface sends it, checked before it becomes a
/// `StartTerm`.
#[derive(Deserialize)]
struct UncheckedStartTerm {
    term: Term,
    year: i32,
}

impl TryFrom<UncheckedStartTerm> for StartTerm {
    type Error = String;

    fn try_from(unchecked: UncheckedStartTerm) -> Result<Self, Self::Error> {
        Self::new(unchecked.term, unchecked.year)
            .ok_or_else(|| format!("start year {} is out of range", unchecked.year))
    }
}

#[cfg(test)]
pub mod test_terms {
    use super::{StartTerm, Term};

    pub fn august(year: i32) -> StartTerm {
        StartTerm::new(Term::August, year).unwrap()
    }

    pub fn january(year: i32) -> StartTerm {
        StartTerm::new(Term::January, year).unwrap()
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::test_terms::{august, january};
    use super::*;

    fn date(year: i32, month: u32, day: u32) -> NaiveDate {
        NaiveDate::from_ymd_opt(year, month, day).unwrap()
    }

    #[test]
    fn an_august_start_moves_up_on_1_january_and_1_august() {
        let start = august(2025);

        assert_eq!(semester_on(start, date(2025, 8, 1)), Some(1));
        assert_eq!(semester_on(start, date(2025, 12, 31)), Some(1));
        assert_eq!(semester_on(start, date(2026, 1, 1)), Some(2));
        assert_eq!(semester_on(start, date(2026, 7, 31)), Some(2));
        assert_eq!(semester_on(start, date(2026, 8, 1)), Some(3));
    }

    #[test]
    fn a_january_start_moves_up_on_1_august_and_1_january() {
        let start = january(2026);

        assert_eq!(semester_on(start, date(2026, 1, 1)), Some(1));
        assert_eq!(semester_on(start, date(2026, 7, 31)), Some(1));
        assert_eq!(semester_on(start, date(2026, 8, 1)), Some(2));
        assert_eq!(semester_on(start, date(2026, 12, 31)), Some(2));
        assert_eq!(semester_on(start, date(2027, 1, 1)), Some(3));
    }

    #[test]
    fn a_student_has_no_semester_before_they_start() {
        assert_eq!(semester_on(august(2025), date(2025, 7, 31)), None);
        assert_eq!(semester_on(january(2026), date(2025, 12, 31)), None);
        assert_eq!(semester_on(august(2027), date(2026, 12, 9)), None);
    }

    #[test]
    fn the_count_keeps_going_for_a_student_who_stays_longer() {
        assert_eq!(semester_on(august(2023), date(2026, 8, 1)), Some(7));
        assert_eq!(semester_on(january(2020), date(2026, 12, 9)), Some(14));
    }

    #[test]
    fn a_date_is_in_the_most_recent_term_on_or_before_it() {
        assert_eq!(StartTerm::containing(date(2026, 12, 9)), august(2026));
        assert_eq!(StartTerm::containing(date(2026, 8, 1)), august(2026));
        assert_eq!(StartTerm::containing(date(2026, 7, 31)), january(2026));
        assert_eq!(StartTerm::containing(date(2026, 1, 1)), january(2026));
    }

    #[test]
    fn a_term_is_stored_as_its_first_day() {
        assert_eq!(august(2025).first_day(), date(2025, 8, 1));
        assert_eq!(january(2026).first_day(), date(2026, 1, 1));
        assert_eq!(
            StartTerm::from_first_day(date(2025, 8, 1)),
            Some(august(2025))
        );
        assert_eq!(StartTerm::from_first_day(date(2026, 3, 1)), None);
        assert_eq!(StartTerm::from_first_day(date(2026, 8, 2)), None);
    }

    #[test]
    fn the_form_offers_2000_to_next_year_and_suggests_the_current_term() {
        let choices = start_term_choices(date(2026, 12, 9));

        assert_eq!(
            choices,
            StartTermChoices {
                suggested: august(2026),
                first_year: 2000,
                last_year: 2027,
            }
        );
    }

    #[test]
    fn reads_a_start_term_from_the_interface_and_refuses_impossible_years() {
        let read = |value| serde_json::from_value::<StartTerm>(value);

        assert_eq!(
            read(json!({ "term": "august", "year": 2025 })).unwrap(),
            august(2025)
        );
        assert!(read(json!({ "term": "march", "year": 2025 })).is_err());
        assert!(read(json!({ "term": "january", "year": 0 })).is_err());
        assert!(read(json!({ "term": "january", "year": 10_000 })).is_err());
        assert_eq!(
            serde_json::to_value(january(2026)).unwrap(),
            json!({ "term": "january", "year": 2026 })
        );
    }
}
