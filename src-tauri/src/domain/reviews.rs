//! The rules for the review screen and its entries, each a student's
//! vurdering with its date (features/review.md,
//! features/individual-reviews.md): who is on the screen, which entry a save
//! goes to, how far today has come, and what is kept of an entry. A student
//! is rated on two scales in each entry (features/trivsel-and-parathed.md).

use chrono::NaiveDate;
use serde::{Deserialize, Serialize};

use crate::domain::semester::{StartTerm, semester_on};
use crate::domain::{staff, students};

/// The longest text of a rating, in characters.
pub const MAX_TEXT_CHARS: usize = 2000;

/// The longest action point, in characters after trimming.
pub const MAX_ACTION_POINT_CHARS: usize = 300;

/// The colour a student gets on a scale in an entry (Grøn, Gul, Rød).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Colour {
    Green,
    Yellow,
    Red,
}

/// What a student is rated on: Trivsel, how they are doing, and Parathed,
/// how ready they are for their next step, such as a job or an internship.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Scale {
    Wellbeing,
    Readiness,
}

/// One value for each scale, Trivsel first.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ByScale<T> {
    pub wellbeing: T,
    pub readiness: T,
}

impl<T> ByScale<T> {
    /// The value of each scale worked out from the scale.
    pub fn each(mut value: impl FnMut(Scale) -> T) -> Self {
        Self {
            wellbeing: value(Scale::Wellbeing),
            readiness: value(Scale::Readiness),
        }
    }

    pub const fn get(&self, scale: Scale) -> &T {
        match scale {
            Scale::Wellbeing => &self.wellbeing,
            Scale::Readiness => &self.readiness,
        }
    }
}

/// A student's colour on each scale in one entry; `None` without one.
pub type Colours = ByScale<Option<Colour>>;

/// The semester today of a student on the review screen: one who is current
/// and has started by `today` (FR-011). `None` for anyone else, who is not
/// on it.
pub fn listed_semester(
    start: StartTerm,
    archived_on: Option<NaiveDate>,
    today: NaiveDate,
) -> Option<u32> {
    students::is_current(archived_on)
        .then(|| semester_on(start, today))
        .flatten()
}

/// Which entry a save of a student's entry dated `held_on` goes to.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SaveTo {
    /// Their latest entry, which has that date.
    Latest,
    /// A new entry, which becomes their latest.
    New,
    /// None: an entry older than their latest is read-only (FR-019), a
    /// student has one entry a day, and an entry is never dated after today.
    Refused,
}

/// Where a save of a student's entry dated `held_on` goes, given the date
/// of their latest entry and whether the screen has the entry `stored`:
/// a stored entry is changed only while it is the student's latest, and a
/// new one only comes after their latest, so a student has at most one
/// entry a day. A save that holds a stored entry never makes a new one,
/// and one that holds a new entry never changes a stored one, even one of
/// the same date, which only files from before individual reviews can hold.
pub fn save_to(
    latest_on: Option<NaiveDate>,
    held_on: NaiveDate,
    stored: bool,
    today: NaiveDate,
) -> SaveTo {
    match (stored, latest_on) {
        _ if held_on > today => SaveTo::Refused,
        (true, Some(latest)) if latest == held_on => SaveTo::Latest,
        (false, Some(latest)) if latest >= held_on => SaveTo::Refused,
        (false, _) => SaveTo::New,
        (true, _) => SaveTo::Refused,
    }
}

/// Whether "Start ny vurdering" is offered to a student whose latest entry
/// is dated `latest_on`: they have no entry dated today.
pub fn can_start(latest_on: Option<NaiveDate>, today: NaiveDate) -> bool {
    save_to(latest_on, today, false, today) == SaveTo::New
}

/// Why a vurdering cannot have a date.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum DateProblem {
    /// A vurdering is written on or after the day it is about, never
    /// before it.
    AfterToday,
    /// On or before the date of the student's vurdering before it, which
    /// would change their order or give the student two on one day.
    NotAfterPrevious,
}

/// Whether the student's latest vurdering can be moved to `date`: not after
/// `today`, and after `previous`, the date of their vurdering before it.
pub fn date_problem(
    date: NaiveDate,
    today: NaiveDate,
    previous: Option<NaiveDate>,
) -> Option<DateProblem> {
    if date > today {
        Some(DateProblem::AfterToday)
    } else if previous.is_some_and(|previous| date <= previous) {
        Some(DateProblem::NotAfterPrevious)
    } else {
        None
    }
}

/// How many of the students on the review screen have a Trivsel colour
/// today.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Progress {
    /// Students with a Trivsel colour in an entry dated today.
    pub coloured: usize,
    pub total: usize,
    /// Every student has a Trivsel colour today, which is how a meeting
    /// shows as done: there is no separate finish step. Parathed may be left
    /// out for any student, so it does not count.
    pub complete: bool,
}

/// Whether a student with `colours` today counts as done: they have a
/// Trivsel colour. Parathed may be left out for any student, so it does not
/// count.
pub const fn is_rated(colours: Colours) -> bool {
    colours.wellbeing.is_some()
}

/// Whether a student is marked "Mangler trivsel": they have an entry, whose
/// `colours` are given, without a Trivsel colour. An entry always has
/// content, because an empty one is not kept. Parathed may be left out, so
/// nothing marks a missing Parathed colour.
pub const fn lacks_wellbeing(colours: Option<Colours>) -> bool {
    matches!(colours, Some(colours) if !is_rated(colours))
}

/// The progress today of the students on the review screen, whose entries
/// dated today have `colours`. Without students it is not complete, because
/// nobody has been given a colour.
pub fn progress(colours: impl IntoIterator<Item = Colours>) -> Progress {
    let (coloured, total) = colours
        .into_iter()
        .fold((0, 0), |(coloured, total), colours| {
            (coloured + usize::from(is_rated(colours)), total + 1)
        });
    Progress {
        coloured,
        total,
        complete: total > 0 && coloured == total,
    }
}

/// A student's rating on one scale: a colour and a text.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Rating {
    pub colour: Option<Colour>,
    pub text: String,
}

impl Rating {
    /// The text as typed, or nothing if it is only spaces.
    fn clean(self) -> Result<Self, EntryProblem> {
        let text = if self.text.trim().is_empty() {
            String::new()
        } else {
            self.text
        };
        if text.chars().count() > MAX_TEXT_CHARS {
            return Err(EntryProblem::TextTooLong);
        }
        Ok(Self {
            colour: self.colour,
            text,
        })
    }

    fn has_content(&self) -> bool {
        self.colour.is_some() || !self.text.is_empty()
    }
}

/// One action point of an entry, something the staff agreed to do, and
/// the staff responsible for it (features/staff.md).
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActionPoint {
    pub text: String,
    /// The responsible staff, by ID: none, one or several.
    pub staff: Vec<i64>,
}

impl ActionPoint {
    /// An action point no one is responsible for yet.
    pub fn new(text: impl Into<String>) -> Self {
        Self {
            text: text.into(),
            staff: Vec::new(),
        }
    }

    /// The action point without surrounding spaces and with each
    /// responsible staff member once, or nothing if no text is left: an
    /// emptied action point goes with its responsible staff.
    fn clean(self) -> Option<Self> {
        let text = self.text.trim();
        (!text.is_empty()).then(|| Self {
            text: text.to_owned(),
            staff: staff::each_once(&self.staff),
        })
    }
}

/// One student's entry, a vurdering, as typed or as stored: a rating on each
/// scale and the action points.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    pub wellbeing: Rating,
    pub readiness: Rating,
    /// In the order typed.
    pub action_points: Vec<ActionPoint>,
}

/// Why an entry cannot be kept. The interface stops typing at the limits,
/// so these only reach the core through a mistake in the interface.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum EntryProblem {
    TextTooLong,
    ActionPointTooLong,
}

impl Entry {
    /// What is kept of an entry as typed: each text as typed, or nothing if
    /// it is only spaces, and the action points without surrounding spaces,
    /// leaving out empty ones. `None` when nothing is left, because a
    /// student without colours, texts or action points has no entry
    /// (FR-016).
    pub fn clean(self) -> Result<Option<Self>, EntryProblem> {
        let action_points: Vec<ActionPoint> = self
            .action_points
            .into_iter()
            .filter_map(ActionPoint::clean)
            .collect();
        if action_points
            .iter()
            .any(|point| point.text.chars().count() > MAX_ACTION_POINT_CHARS)
        {
            return Err(EntryProblem::ActionPointTooLong);
        }
        let entry = Self {
            wellbeing: self.wellbeing.clean()?,
            readiness: self.readiness.clean()?,
            action_points,
        };
        Ok(entry.has_content().then_some(entry))
    }

    fn has_content(&self) -> bool {
        self.wellbeing.has_content()
            || self.readiness.has_content()
            || !self.action_points.is_empty()
    }

    pub const fn colours(&self) -> Colours {
        ByScale {
            wellbeing: self.wellbeing.colour,
            readiness: self.readiness.colour,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::semester::test_terms::{august, january};

    fn date(year: i32, month: u32, day: u32) -> NaiveDate {
        NaiveDate::from_ymd_opt(year, month, day).unwrap()
    }

    /// An entry with a Trivsel colour and text.
    fn entry(colour: Option<Colour>, text: &str, action_points: &[&str]) -> Entry {
        Entry {
            wellbeing: rating(colour, text),
            readiness: Rating::default(),
            action_points: points(action_points),
        }
    }

    fn points(texts: &[&str]) -> Vec<ActionPoint> {
        texts.iter().map(|&text| ActionPoint::new(text)).collect()
    }

    fn rating(colour: Option<Colour>, text: &str) -> Rating {
        Rating {
            colour,
            text: text.into(),
        }
    }

    /// An entry with only a Parathed colour and text.
    fn readiness(colour: Option<Colour>, text: &str) -> Entry {
        Entry {
            readiness: rating(colour, text),
            ..Entry::default()
        }
    }

    fn coloured(wellbeing: Option<Colour>, readiness: Option<Colour>) -> Colours {
        ByScale {
            wellbeing,
            readiness,
        }
    }

    #[test]
    fn current_students_who_have_started_are_on_the_review_screen() {
        let today = date(2026, 12, 9);

        assert_eq!(listed_semester(august(2025), None, today), Some(3));
        assert_eq!(listed_semester(august(2026), None, today), Some(1));
        assert_eq!(
            listed_semester(january(2027), None, today),
            None,
            "starts later"
        );
        assert_eq!(
            listed_semester(august(2025), Some(date(2026, 11, 1)), today),
            None,
            "a former student"
        );
    }

    #[test]
    fn a_student_is_on_the_review_screen_from_the_first_day_of_their_term() {
        assert_eq!(
            listed_semester(august(2026), None, date(2026, 8, 1)),
            Some(1)
        );
        assert_eq!(listed_semester(august(2026), None, date(2026, 7, 31)), None);
    }

    #[test]
    fn a_save_of_the_stored_latest_entry_changes_it() {
        let today = date(2026, 12, 9);

        assert_eq!(save_to(Some(today), today, true, today), SaveTo::Latest);
        assert_eq!(
            save_to(Some(date(2026, 8, 12)), date(2026, 8, 12), true, today),
            SaveTo::Latest,
            "also an older latest entry"
        );
    }

    #[test]
    fn a_save_of_a_new_entry_after_the_latest_makes_a_new_one() {
        let today = date(2026, 12, 9);

        assert_eq!(save_to(None, today, false, today), SaveTo::New);
        assert_eq!(
            save_to(Some(date(2026, 8, 12)), today, false, today),
            SaveTo::New
        );
        assert_eq!(
            save_to(
                Some(date(2026, 12, 8)),
                date(2026, 12, 9),
                false,
                date(2026, 12, 10)
            ),
            SaveTo::New,
            "the date the screen was read on, after midnight"
        );
        assert_eq!(
            save_to(Some(date(2026, 8, 12)), date(2026, 10, 1), false, today),
            SaveTo::New,
            "a cleared latest written again on its date, after the one before it"
        );
    }

    #[test]
    fn a_stored_entry_that_is_not_the_latest_is_refused() {
        let today = date(2026, 12, 9);

        assert_eq!(
            save_to(Some(today), date(2026, 8, 12), true, today),
            SaveTo::Refused,
            "older than the latest"
        );
        assert_eq!(
            save_to(None, today, true, today),
            SaveTo::Refused,
            "no longer there"
        );
    }

    #[test]
    fn a_new_entry_on_or_before_the_latests_date_is_refused() {
        let today = date(2026, 12, 9);

        assert_eq!(
            save_to(Some(today), today, false, today),
            SaveTo::Refused,
            "one a day, so the latest of the same date is never overwritten"
        );
        assert_eq!(
            save_to(Some(today), date(2026, 8, 12), false, today),
            SaveTo::Refused
        );
    }

    #[test]
    fn an_entry_after_today_is_refused() {
        let today = date(2026, 12, 9);

        assert_eq!(
            save_to(None, date(2026, 12, 10), false, today),
            SaveTo::Refused
        );
        assert_eq!(
            save_to(Some(date(2026, 12, 10)), date(2026, 12, 10), true, today),
            SaveTo::Refused
        );
    }

    #[test]
    fn a_student_with_an_entry_dated_today_cannot_start_another() {
        let today = date(2026, 12, 9);

        assert!(can_start(None, today));
        assert!(can_start(Some(date(2026, 12, 8)), today));
        assert!(!can_start(Some(today), today), "one a day");
    }

    #[test]
    fn a_vurdering_is_not_moved_after_today() {
        let today = date(2026, 12, 9);

        assert_eq!(date_problem(today, today, None), None);
        assert_eq!(
            date_problem(date(2026, 12, 10), today, None),
            Some(DateProblem::AfterToday)
        );
    }

    #[test]
    fn a_vurdering_is_moved_only_to_after_the_one_before_it() {
        let today = date(2026, 12, 9);
        let previous = Some(date(2026, 8, 12));

        assert_eq!(date_problem(date(2026, 8, 13), today, previous), None);
        assert_eq!(
            date_problem(date(2026, 8, 12), today, previous),
            Some(DateProblem::NotAfterPrevious),
            "two on one day"
        );
        assert_eq!(
            date_problem(date(2026, 8, 1), today, previous),
            Some(DateProblem::NotAfterPrevious)
        );
    }

    #[test]
    fn keeps_the_texts_as_typed_and_trims_action_points() {
        let typed = Entry {
            wellbeing: rating(Some(Colour::Yellow), "  Trives.\nSover dårligt. "),
            readiness: rating(Some(Colour::Green), " Klar til praktik.\n"),
            action_points: points(&[" Ring til mor ", "", "   ", "Tal med Søren"]),
        };

        assert_eq!(
            typed.clean(),
            Ok(Some(Entry {
                wellbeing: rating(Some(Colour::Yellow), "  Trives.\nSover dårligt. "),
                readiness: rating(Some(Colour::Green), " Klar til praktik.\n"),
                action_points: points(&["Ring til mor", "Tal med Søren"]),
            }))
        );
    }

    #[test]
    fn an_action_point_keeps_its_responsible_staff_each_once() {
        let typed = Entry {
            action_points: vec![
                ActionPoint {
                    text: " Ring til mor ".into(),
                    staff: vec![3, 1, 3],
                },
                ActionPoint {
                    text: "Tal med Søren".into(),
                    staff: vec![],
                },
            ],
            ..Entry::default()
        };

        let kept = typed.clean().unwrap().unwrap();

        assert_eq!(kept.action_points[0].text, "Ring til mor");
        assert_eq!(kept.action_points[0].staff, [1, 3]);
        assert!(kept.action_points[1].staff.is_empty());
    }

    #[test]
    fn an_emptied_action_point_goes_with_its_responsible_staff() {
        let typed = Entry {
            action_points: vec![ActionPoint {
                text: "  ".into(),
                staff: vec![1],
            }],
            ..Entry::default()
        };

        assert_eq!(typed.clean(), Ok(None), "nothing is left of the entry");
    }

    #[test]
    fn a_text_of_only_spaces_is_no_text() {
        assert_eq!(
            entry(Some(Colour::Green), " \n\t ", &[]).clean(),
            Ok(Some(entry(Some(Colour::Green), "", &[])))
        );
        assert_eq!(
            readiness(Some(Colour::Red), "  ").clean(),
            Ok(Some(readiness(Some(Colour::Red), "")))
        );
        // Also beyond the limit: there is nothing to keep, so nothing to refuse.
        let spaces = " ".repeat(MAX_TEXT_CHARS + 1);
        assert_eq!(entry(None, &spaces, &[]).clean(), Ok(None));
        assert_eq!(readiness(None, &spaces).clean(), Ok(None));
    }

    #[test]
    fn an_entry_without_colours_texts_or_action_points_is_not_kept() {
        assert_eq!(entry(None, "", &[]).clean(), Ok(None));
        assert_eq!(entry(None, "  \n", &["", "  "]).clean(), Ok(None));
        assert_eq!(Entry::default().clean(), Ok(None));
    }

    #[test]
    fn either_scale_alone_keeps_an_entry() {
        assert!(
            readiness(Some(Colour::Green), "")
                .clean()
                .unwrap()
                .is_some()
        );
        assert!(
            readiness(None, "Søger læreplads.")
                .clean()
                .unwrap()
                .is_some()
        );
    }

    #[test]
    fn an_entry_without_a_trivsel_colour_lacks_trivsel() {
        let kept = entry(None, "", &["Ring til mor"]).clean().unwrap().unwrap();
        let only_readiness = readiness(Some(Colour::Green), "").clean().unwrap().unwrap();

        assert!(lacks_wellbeing(Some(kept.colours())));
        assert!(lacks_wellbeing(Some(only_readiness.colours())));
        assert!(!lacks_wellbeing(Some(coloured(Some(Colour::Red), None))));
        assert!(!lacks_wellbeing(None), "no entry at all");
    }

    #[test]
    fn a_missing_parathed_colour_is_not_marked() {
        let without_readiness = entry(Some(Colour::Yellow), "", &[]);

        assert!(!lacks_wellbeing(Some(without_readiness.colours())));
        assert_eq!(
            without_readiness.colours(),
            coloured(Some(Colour::Yellow), None)
        );
    }

    #[test]
    fn refuses_text_over_the_limits_counted_in_characters() {
        // Each "æ" is two bytes, so this checks characters, not bytes.
        let text = "æ".repeat(MAX_TEXT_CHARS);
        assert!(entry(None, &text, &[]).clean().is_ok());
        assert!(readiness(None, &text).clean().is_ok());
        assert_eq!(
            entry(None, &format!("{text}æ"), &[]).clean(),
            Err(EntryProblem::TextTooLong)
        );
        assert_eq!(
            readiness(None, &format!("{text}æ")).clean(),
            Err(EntryProblem::TextTooLong)
        );

        let point = "ø".repeat(MAX_ACTION_POINT_CHARS);
        assert!(entry(None, "", &[&format!("  {point}  ")]).clean().is_ok());
        assert_eq!(
            entry(None, "", &[&format!("{point}ø")]).clean(),
            Err(EntryProblem::ActionPointTooLong)
        );
    }

    #[test]
    fn today_is_complete_when_every_student_has_a_trivsel_colour() {
        let green = Some(Colour::Green);
        assert_eq!(
            progress([
                coloured(green, None),
                coloured(None, green),
                coloured(Some(Colour::Red), None),
            ]),
            Progress {
                coloured: 2,
                total: 3,
                complete: false,
            }
        );
        assert!(progress([coloured(green, None), coloured(Some(Colour::Yellow), None)]).complete);
    }

    #[test]
    fn a_student_is_rated_once_they_have_a_trivsel_colour() {
        assert!(is_rated(coloured(Some(Colour::Red), None)));
        assert!(!is_rated(coloured(None, Some(Colour::Green))));
        assert!(!is_rated(coloured(None, None)));
    }

    #[test]
    fn a_screen_without_students_is_not_complete() {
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
    fn each_scale_has_its_own_value() {
        let colours = ByScale::each(|scale| match scale {
            Scale::Wellbeing => Some(Colour::Red),
            Scale::Readiness => None,
        });

        assert_eq!(colours, coloured(Some(Colour::Red), None));
        assert_eq!(colours.get(Scale::Wellbeing), &Some(Colour::Red));
        assert_eq!(colours.get(Scale::Readiness), &None);
    }

    #[test]
    fn an_entry_reaches_the_interface_with_a_rating_per_scale() {
        let typed = Entry {
            wellbeing: rating(Some(Colour::Yellow), "Trives."),
            readiness: rating(None, "Søger praktik."),
            action_points: vec![ActionPoint {
                text: "Følg op".into(),
                staff: vec![2, 5],
            }],
        };
        let json = serde_json::json!({
            "wellbeing": { "colour": "yellow", "text": "Trives." },
            "readiness": { "colour": null, "text": "Søger praktik." },
            "actionPoints": [{ "text": "Følg op", "staff": [2, 5] }],
        });

        assert_eq!(serde_json::to_value(&typed).unwrap(), json);
        assert_eq!(serde_json::from_value::<Entry>(json).unwrap(), typed);
    }

    #[test]
    fn colours_reach_the_interface_by_their_english_names() {
        assert_eq!(
            serde_json::to_value([Colour::Green, Colour::Yellow, Colour::Red]).unwrap(),
            serde_json::json!(["green", "yellow", "red"])
        );
    }
}
