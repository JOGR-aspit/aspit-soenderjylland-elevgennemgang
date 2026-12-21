//! Running a review (features/review.md): starting one, changing its date,
//! and saving each student's entry. Only the latest review can be changed.

use std::collections::HashMap;

use chrono::{NaiveDate, NaiveDateTime};
use serde::Serialize;

use crate::domain::reviews::{
    self, Colours, DateProblem, Entry, MAX_ACTION_POINT_CHARS, MAX_TEXT_CHARS, Progress,
};
use crate::domain::semester::semester_on;
use crate::error::AppError;
use crate::services::strips::{ColourHistory, Strip};
use crate::services::{backup, staff};
use crate::state::AppState;
use crate::storage::database::Database;
use crate::storage::reviews::ReviewRecord;

/// A participant as the review's student list shows them.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewStudent {
    pub id: i64,
    pub name: String,
    /// The semester on the review date, or `None` if the student's start
    /// term was changed to after it.
    pub semester: Option<u32>,
    pub colours: Colours,
    /// The entry has content but no Trivsel colour ("Mangler trivsel").
    pub lacks_wellbeing: bool,
    /// The student counts as done in the review; the screen opens at the
    /// first student who does not.
    pub rated: bool,
}

/// The latest review: what its student list and header show.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Review {
    pub id: i64,
    pub held_on: NaiveDate,
    /// The earliest date the review can be moved to: the date of the review
    /// before it, if any.
    pub earliest_date: Option<NaiveDate>,
    /// In the order they were added; the interface sorts names for display.
    pub students: Vec<ReviewStudent>,
    pub progress: Progress,
}

/// A student's entry from an earlier review, with that review's date.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviousEntry {
    pub held_on: NaiveDate,
    #[serde(flatten)]
    pub entry: Entry,
}

/// What the review screen shows for one participant.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StudentEntries {
    pub student_id: i64,
    /// This review's entry, if one has been made.
    pub entry: Option<Entry>,
    pub previous: Option<PreviousEntry>,
    /// The student's colours in their most recent entries before this
    /// review; the interface adds this review's colours as they are chosen.
    pub strip: Strip,
    /// The staff with Fokus on the student, by ID: what holds now, not at
    /// the review. The interface keeps its own copy as it is changed.
    pub focus: Vec<i64>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LatestReview {
    pub review: Review,
    /// One per participant.
    pub entries: Vec<StudentEntries>,
}

/// The longest texts an entry can have, for the editor's fields.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EntryLimits {
    /// For the text of each rating.
    pub text_max_chars: usize,
    pub action_point_max_chars: usize,
}

/// Everything the review screen needs when it opens.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewPage {
    /// The default date of a new review and the latest date any review can
    /// have.
    pub today: NaiveDate,
    /// `None` before the first review.
    pub latest: Option<LatestReview>,
    /// The earliest date a new review can have: the latest review's date.
    pub earliest_start_date: Option<NaiveDate>,
    /// A review started today would have students.
    pub can_start: bool,
    pub limits: EntryLimits,
}

/// The result of starting a review. Only `Started` changed the file.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(
    tag = "outcome",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum StartOutcome {
    Started {
        page: ReviewPage,
    },
    InvalidDate {
        problem: DateProblem,
        /// The earliest date allowed, for the message about it.
        earliest: Option<NaiveDate>,
    },
}

/// The result of changing the latest review's date. Only `Changed` changed
/// the file.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(
    tag = "outcome",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum DateOutcome {
    Changed {
        review: Review,
    },
    InvalidDate {
        problem: DateProblem,
        earliest: Option<NaiveDate>,
    },
}

pub fn page(state: &AppState, today: NaiveDate) -> Result<ReviewPage, AppError> {
    state.with_database(|database| page_in(database, today))
}

/// Starts a review on `date` with the current students who have started
/// by then (FR-010, FR-011).
pub fn start(
    state: &AppState,
    date: NaiveDate,
    now: NaiveDateTime,
) -> Result<StartOutcome, AppError> {
    let today = now.date();
    backup::change_file(state, now, |database| {
        let earliest = latest_in(database)?.map(|(latest, _)| latest.held_on);
        if let Some(problem) = reviews::date_problem(date, today, earliest) {
            return Ok(StartOutcome::InvalidDate { problem, earliest });
        }
        let participants: Vec<i64> = database
            .students()?
            .into_iter()
            .filter(|student| reviews::takes_part(student.start, student.archived_on, date))
            .map(|student| student.id)
            .collect();
        if participants.is_empty() {
            return Ok(StartOutcome::InvalidDate {
                problem: DateProblem::NoStudents,
                earliest,
            });
        }
        database.insert_review(date, &participants)?;
        Ok(StartOutcome::Started {
            page: page_in(database, today)?,
        })
    })
}

/// Moves the latest review to `date`. Its students and entries stay; their
/// semesters follow the new date.
pub fn change_date(
    state: &AppState,
    review_id: i64,
    date: NaiveDate,
    now: NaiveDateTime,
) -> Result<DateOutcome, AppError> {
    let today = now.date();
    backup::change_file(state, now, |database| {
        let (latest, earliest) = latest_to_change(database, review_id)?;
        if let Some(problem) = reviews::date_problem(date, today, earliest) {
            return Ok(DateOutcome::InvalidDate { problem, earliest });
        }
        database.set_review_date(latest.id, date)?;
        let moved = ReviewRecord {
            held_on: date,
            ..latest
        };
        Ok(DateOutcome::Changed {
            review: review_in(database, moved, earliest)?,
        })
    })
}

/// Replaces a student's entry in the latest review with what was typed, or
/// deletes it when nothing is left (FR-012, FR-016). Gives the review's new
/// student list.
pub fn save_entry(
    state: &AppState,
    review_id: i64,
    student_id: i64,
    typed: Entry,
    now: NaiveDateTime,
) -> Result<Review, AppError> {
    backup::change_file(state, now, |database| {
        let (latest, earliest) = latest_to_change(database, review_id)?;
        let mut entry = typed.clean().map_err(|problem| {
            log::warn!("an entry was refused: {problem:?}");
            AppError::InvalidEntry
        })?;
        if let Some(entry) = &mut entry {
            // A staff member deleted since the text was typed is left out,
            // as from a Fokus save (services::staff::set_focus).
            let known = database.staff_ids()?;
            for point in &mut entry.action_points {
                point.staff.retain(|id| known.contains(id));
            }
        }
        let takes_part = database
            .participants(latest.id)?
            .iter()
            .any(|student| student.id == student_id);
        if !takes_part {
            return Err(AppError::StudentNotFound);
        }
        database.save_entry(latest.id, student_id, entry.as_ref())?;
        review_in(database, latest, earliest)
    })
}

/// The latest review, if it is `review_id`, and the date of the review
/// before it. Older reviews cannot be changed (FR-017 is not built).
fn latest_to_change(
    database: &Database,
    review_id: i64,
) -> Result<(ReviewRecord, Option<NaiveDate>), AppError> {
    match latest_in(database)? {
        Some((latest, earliest)) if latest.id == review_id => Ok((latest, earliest)),
        _ => Err(AppError::ReviewClosed),
    }
}

/// The latest review and the date of the review before it.
fn latest_in(database: &Database) -> Result<Option<(ReviewRecord, Option<NaiveDate>)>, AppError> {
    let reviews = database.reviews()?;
    Ok(match reviews.as_slice() {
        [.., earlier, latest] => Some((*latest, Some(earlier.held_on))),
        [latest] => Some((*latest, None)),
        [] => None,
    })
}

fn page_in(database: &Database, today: NaiveDate) -> Result<ReviewPage, AppError> {
    let (latest, earliest_start_date) = match latest_in(database)? {
        Some((latest, earliest)) => (
            Some(latest_review_in(database, latest, earliest)?),
            Some(latest.held_on),
        ),
        None => (None, None),
    };
    let can_start = database
        .students()?
        .iter()
        .any(|student| reviews::takes_part(student.start, student.archived_on, today));
    Ok(ReviewPage {
        today,
        latest,
        earliest_start_date,
        can_start,
        limits: EntryLimits {
            text_max_chars: MAX_TEXT_CHARS,
            action_point_max_chars: MAX_ACTION_POINT_CHARS,
        },
    })
}

fn latest_review_in(
    database: &Database,
    latest: ReviewRecord,
    earliest: Option<NaiveDate>,
) -> Result<LatestReview, AppError> {
    let review = review_in(database, latest, earliest)?;
    let mut entries = database.entries(latest.id)?;
    let mut previous: HashMap<i64, PreviousEntry> = database
        .previous_entries(latest)?
        .into_iter()
        .map(|record| {
            let previous = PreviousEntry {
                held_on: record.held_on,
                entry: record.entry,
            };
            (record.student_id, previous)
        })
        .collect();
    let colours = ColourHistory::read(database)?;
    let mut focus = staff::focus_by_student(database)?;
    let entries = review
        .students
        .iter()
        .map(|student| StudentEntries {
            student_id: student.id,
            entry: entries.remove(&student.id),
            previous: previous.remove(&student.id),
            strip: colours.strip_before_review(student.id, latest.id),
            focus: focus.remove(&student.id).unwrap_or_default(),
        })
        .collect();
    Ok(LatestReview { review, entries })
}

fn review_in(
    database: &Database,
    review: ReviewRecord,
    earliest: Option<NaiveDate>,
) -> Result<Review, AppError> {
    let entries = database.entries(review.id)?;
    let students: Vec<ReviewStudent> = database
        .participants(review.id)?
        .into_iter()
        .map(|student| {
            let entry = entries.get(&student.id);
            let colours = entry.map(Entry::colours).unwrap_or_default();
            ReviewStudent {
                semester: semester_on(student.start, review.held_on),
                id: student.id,
                name: student.name,
                colours,
                lacks_wellbeing: entry.is_some_and(Entry::lacks_wellbeing),
                rated: reviews::is_rated(colours),
            }
        })
        .collect();
    let progress = reviews::progress(students.iter().map(|student| student.colours));
    Ok(Review {
        id: review.id,
        held_on: review.held_on,
        earliest_date: earliest,
        students,
        progress,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::reviews::{ByScale, Colour};
    use crate::domain::semester::test_terms::{august, january};
    use crate::services::database_file;
    use crate::services::strips::Swatch;
    use crate::services::students::{self, StudentInput};
    use crate::services::test_support::{
        self, App, FailingWrites, NOW, TODAY, app_with_new_file, coloured, date, entry, rating,
    };
    use crate::test_log;

    impl App {
        fn page(&self) -> ReviewPage {
            page(&self.state, TODAY).unwrap()
        }

        fn latest(&self) -> LatestReview {
            self.page().latest.expect("a review has started")
        }

        /// The entries in the latest review, by student ID.
        fn entries(&self) -> HashMap<i64, StudentEntries> {
            self.latest()
                .entries
                .into_iter()
                .map(|entries| (entries.student_id, entries))
                .collect()
        }
    }

    fn names(review: &Review) -> Vec<&str> {
        review
            .students
            .iter()
            .map(|student| student.name.as_str())
            .collect()
    }

    #[test]
    fn a_review_can_start_once_a_current_student_has_started() {
        let app = app_with_new_file();
        assert_eq!(
            app.page(),
            ReviewPage {
                today: TODAY,
                latest: None,
                earliest_start_date: None,
                can_start: false,
                limits: EntryLimits {
                    text_max_chars: 2000,
                    action_point_max_chars: 300,
                },
            }
        );

        app.add_student("Mads Hansen", january(2027));
        assert!(!app.page().can_start, "the only student starts later");

        app.add_student("Peter Jensen", august(2025));
        assert!(app.page().can_start);
    }

    #[test]
    fn a_new_review_has_the_current_students_who_have_started() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Peter Jensen", january(2026));
        app.add_student("Starter Senere", august(2027));
        app.add_student("Tidligere Elev", august(2024));
        students::archive(&app.state, 4, NOW).unwrap();

        let latest = app.start(TODAY).latest.unwrap();

        assert_eq!(latest.review.held_on, TODAY);
        assert_eq!(latest.review.earliest_date, None);
        assert_eq!(names(&latest.review), ["Mads Hansen", "Peter Jensen"]);
        assert_eq!(latest.review.students[0].semester, Some(3));
        assert_eq!(latest.review.students[1].semester, Some(2));
        assert_eq!(
            latest.review.progress,
            Progress {
                coloured: 0,
                total: 2,
                complete: false,
            }
        );
        assert!(
            latest
                .entries
                .iter()
                .all(|student| student.entry.is_none() && student.previous.is_none())
        );
    }

    #[test]
    fn a_review_on_an_earlier_date_has_the_students_who_had_started_then() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Peter Jensen", august(2026));

        let latest = app.start(date(2026, 7, 31)).latest.unwrap();

        assert_eq!(names(&latest.review), ["Mads Hansen"]);
        assert_eq!(latest.review.students[0].semester, Some(2));
    }

    #[test]
    fn a_review_date_is_not_after_today_nor_before_the_latest_review() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));

        assert_eq!(
            start(&app.state, date(2026, 12, 10), NOW),
            Ok(StartOutcome::InvalidDate {
                problem: DateProblem::AfterToday,
                earliest: None,
            })
        );
        app.start(date(2026, 8, 12));
        assert_eq!(
            start(&app.state, date(2026, 8, 11), NOW),
            Ok(StartOutcome::InvalidDate {
                problem: DateProblem::BeforeEarlier,
                earliest: Some(date(2026, 8, 12)),
            })
        );
        assert_eq!(app.latest().review.held_on, date(2026, 8, 12));

        // Two reviews can share a date; the one started last is the latest.
        let page = app.start(date(2026, 8, 12));
        assert_eq!(page.earliest_start_date, Some(date(2026, 8, 12)));
        let second = page.latest.unwrap().review;
        assert_eq!(second.id, 2);
        assert_eq!(second.earliest_date, Some(date(2026, 8, 12)));
    }

    #[test]
    fn a_review_is_not_started_on_a_date_no_student_had_started_by() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2026));

        assert_eq!(
            start(&app.state, date(2026, 7, 1), NOW),
            Ok(StartOutcome::InvalidDate {
                problem: DateProblem::NoStudents,
                earliest: None,
            })
        );
        assert_eq!(app.page().latest, None);
    }

    #[test]
    fn later_changes_to_the_student_list_do_not_change_who_takes_part() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Peter Jensen", august(2025));
        app.add_student("Tidligere Elev", august(2024));
        students::archive(&app.state, 3, NOW).unwrap();
        app.start(TODAY);

        app.add_student("Ny Elev", august(2025));
        students::restore(&app.state, 3, NOW).unwrap();
        students::archive(&app.state, 2, NOW).unwrap();

        // A student moved to the former students can still be recorded.
        let review = app.save(1, 2, entry(Some(Colour::Green), "", &[]));
        assert_eq!(names(&review), ["Mads Hansen", "Peter Jensen"]);
    }

    #[test]
    fn a_renamed_student_shows_their_new_name_and_semester() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(TODAY);
        let change = |start| StudentInput {
            name: "Mads Hansen-Bø".into(),
            start,
        };

        students::update(&app.state, 1, &change(january(2026)), false, NOW).unwrap();
        let review = app.latest().review;
        assert_eq!(names(&review), ["Mads Hansen-Bø"]);
        assert_eq!(review.students[0].semester, Some(2));

        // A start after the review date keeps them in it, without a semester.
        students::update(&app.state, 1, &change(january(2027)), false, NOW).unwrap();
        assert_eq!(app.latest().review.students[0].semester, None);
    }

    #[test]
    fn records_both_ratings_and_action_points() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Peter Jensen", august(2025));
        app.start(TODAY);
        let typed = |points: &[&str]| Entry {
            readiness: rating(Some(Colour::Green), "Klar til praktik."),
            ..entry(
                Some(Colour::Yellow),
                "Sover dårligt.\nTrives i klassen.",
                points,
            )
        };

        let review = app.save(1, 2, typed(&[" Ring til mor ", "", "Tal med Søren"]));

        assert_eq!(
            review.students[1].colours,
            ByScale {
                wellbeing: Some(Colour::Yellow),
                readiness: Some(Colour::Green),
            }
        );
        assert!(!review.students[1].lacks_wellbeing);
        assert_eq!(
            review.progress,
            Progress {
                coloured: 1,
                total: 2,
                complete: false,
            }
        );
        assert_eq!(
            app.entries()[&2].entry,
            Some(typed(&["Ring til mor", "Tal med Søren"]))
        );
        assert_eq!(app.latest().review, review);
    }

    /// An entry whose action points have these responsible staff.
    fn with_staff(mut typed: Entry, staff: &[&[i64]]) -> Entry {
        for (point, ids) in typed.action_points.iter_mut().zip(staff) {
            point.staff = ids.to_vec();
        }
        typed
    }

    fn add_staff(app: &App, names: &[(&str, &str)]) {
        for (name, initials) in names {
            let input = crate::services::staff::StaffInput {
                name: (*name).into(),
                initials: (*initials).into(),
            };
            crate::services::staff::add(&app.state, &input, NOW).unwrap();
        }
    }

    #[test]
    fn responsible_staff_are_saved_with_the_entry_and_shown_next_time() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        add_staff(&app, &[("Karen Søgaard", "KASØ"), ("Bo Ravn", "BORA")]);
        app.start(date(2026, 8, 12));
        let typed = with_staff(
            entry(Some(Colour::Red), "", &["Ring til mor", "Følg op"]),
            &[&[2, 1], &[]],
        );

        app.save(1, 1, typed);

        let saved = with_staff(
            entry(Some(Colour::Red), "", &["Ring til mor", "Følg op"]),
            &[&[1, 2], &[]],
        );
        assert_eq!(app.entries()[&1].entry, Some(saved.clone()));
        app.start(TODAY);
        assert_eq!(
            app.entries()[&1]
                .previous
                .as_ref()
                .map(|previous| &previous.entry),
            Some(&saved),
            "the previous entry shows them"
        );
    }

    #[test]
    fn a_staff_member_who_no_longer_exists_is_left_out() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        add_staff(&app, &[("Karen Søgaard", "KASØ")]);
        app.start(TODAY);

        app.save(1, 1, with_staff(entry(None, "", &["Følg op"]), &[&[1, 7]]));

        let saved = app.entries()[&1].entry.clone().unwrap();
        assert_eq!(saved.action_points[0].staff, [1]);
    }

    #[test]
    fn a_failed_save_of_responsible_staff_changes_nothing() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        add_staff(&app, &[("Karen Søgaard", "KASØ")]);
        app.start(TODAY);
        app.save(1, 1, entry(None, "", &["Følg op"]));

        let failing = FailingWrites::start(app.dir.path(), &["responsible_staff"]);
        let result = reviews_save(&app, with_staff(entry(None, "", &["Følg op"]), &[&[1]]));
        drop(failing);

        assert_eq!(result, Err(AppError::CannotWrite));
        assert!(
            app.entries()[&1].entry.clone().unwrap().action_points[0]
                .staff
                .is_empty()
        );
    }

    fn reviews_save(app: &App, typed: Entry) -> Result<Review, AppError> {
        save_entry(&app.state, 1, 1, typed, NOW)
    }

    #[test]
    fn the_review_is_complete_when_every_student_has_a_trivsel_colour() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Peter Jensen", august(2025));
        app.start(TODAY);

        app.save(1, 1, entry(Some(Colour::Green), "", &[]));
        let review = app.save(1, 2, coloured(None, Some(Colour::Green)));
        assert!(!review.progress.complete, "Parathed does not count");

        let review = app.save(1, 2, entry(Some(Colour::Red), "", &[]));
        assert!(review.progress.complete, "Parathed may be left out");
    }

    #[test]
    fn an_entry_without_a_trivsel_colour_is_kept_and_lacks_trivsel() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Peter Jensen", august(2025));
        app.start(TODAY);

        app.save(1, 1, entry(None, "Ikke drøftet færdig.", &[]));
        let review = app.save(1, 2, coloured(None, Some(Colour::Red)));

        for student in &review.students {
            assert_eq!(student.colours.wellbeing, None);
            assert!(student.lacks_wellbeing);
            assert!(!student.rated);
        }
        assert_eq!(review.progress.coloured, 0);
        assert!(app.entries()[&1].entry.is_some());
        assert!(app.entries()[&2].entry.is_some());
    }

    #[test]
    fn a_student_left_without_colours_texts_or_action_points_has_no_entry() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(TODAY);
        app.save(
            1,
            1,
            entry(Some(Colour::Red), "Sover dårligt.", &["Følg op"]),
        );

        let review = app.save(1, 1, entry(None, "  ", &[""]));

        assert_eq!(review.students[0].colours, ByScale::default());
        assert!(!review.students[0].lacks_wellbeing);
        assert_eq!(app.entries()[&1].entry, None);
    }

    #[test]
    fn the_previous_entry_is_the_most_recent_one_from_an_earlier_review() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Peter Jensen", august(2025));
        app.start(date(2026, 3, 2));
        app.save(1, 1, entry(Some(Colour::Red), "Marts.", &["Ring til mor"]));
        app.save(1, 2, entry(Some(Colour::Red), "Marts.", &[]));
        // Mads has no entry in the review just before this one.
        app.start(date(2026, 8, 12));
        app.save(2, 2, entry(Some(Colour::Yellow), "August.", &[]));
        app.start(TODAY);
        app.save(3, 1, entry(Some(Colour::Green), "December.", &[]));

        let entries = app.entries();

        assert_eq!(
            entries[&1].previous,
            Some(PreviousEntry {
                held_on: date(2026, 3, 2),
                entry: entry(Some(Colour::Red), "Marts.", &["Ring til mor"]),
            })
        );
        assert_eq!(
            entries[&2].previous,
            Some(PreviousEntry {
                held_on: date(2026, 8, 12),
                entry: entry(Some(Colour::Yellow), "August.", &[]),
            })
        );
    }

    #[test]
    fn each_student_has_their_colours_in_the_recent_reviews_before_this_one() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        let held_on: Vec<_> = (1..=6).map(|month| date(2026, month, 10)).collect();
        for (id, &day) in (1..).zip(&held_on) {
            app.start(day);
            app.save(id, 1, entry(Some(Colour::Green), "", &[]));
        }
        app.add_student("Åse Bøgh", august(2026));

        let page = app.start(TODAY);

        let strips: HashMap<_, _> = page
            .latest
            .unwrap()
            .entries
            .into_iter()
            .map(|entries| (entries.student_id, entries.strip))
            .collect();
        let earlier: Vec<_> = held_on[1..]
            .iter()
            .map(|&held_on| {
                Some(Swatch {
                    held_on,
                    colours: ByScale {
                        wellbeing: Some(Colour::Green),
                        readiness: None,
                    },
                })
            })
            .collect();
        assert_eq!(strips[&1], earlier, "the five before this one");
        assert_eq!(strips[&2], [None; 5], "joined with this review");

        app.save(7, 1, entry(Some(Colour::Red), "", &[]));
        app.save(7, 2, entry(Some(Colour::Red), "", &[]));
        let entries = app.entries();
        assert_eq!(
            entries[&1].strip, earlier,
            "this review's entry is left out"
        );
        assert_eq!(entries[&2].strip, [None; 5]);
    }

    #[test]
    fn of_two_reviews_on_one_date_the_one_started_last_is_the_more_recent() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(date(2026, 8, 12));
        app.save(1, 1, entry(Some(Colour::Red), "Første.", &[]));
        app.start(date(2026, 8, 12));
        app.save(2, 1, entry(Some(Colour::Green), "Anden.", &[]));
        app.start(TODAY);

        let previous = app.entries()[&1].previous.clone().unwrap();

        assert_eq!(previous.entry.wellbeing.text, "Anden.");
    }

    #[test]
    fn the_latest_review_date_can_be_changed_under_the_same_rules() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(date(2026, 7, 1));
        app.start(TODAY);
        app.save(2, 1, entry(Some(Colour::Green), "Trives.", &[]));
        let change = |to| change_date(&app.state, 2, to, NOW).unwrap();

        assert_eq!(
            change(date(2026, 6, 30)),
            DateOutcome::InvalidDate {
                problem: DateProblem::BeforeEarlier,
                earliest: Some(date(2026, 7, 1)),
            }
        );
        assert_eq!(
            change(date(2026, 12, 10)),
            DateOutcome::InvalidDate {
                problem: DateProblem::AfterToday,
                earliest: Some(date(2026, 7, 1)),
            }
        );
        assert_eq!(app.latest().review.held_on, TODAY);

        let DateOutcome::Changed { review } = change(date(2026, 7, 31)) else {
            panic!("expected the date to change");
        };
        assert_eq!(review.held_on, date(2026, 7, 31));
        assert_eq!(review.students[0].semester, Some(2), "follows the new date");
        assert_eq!(review.students[0].colours.wellbeing, Some(Colour::Green));
        assert_eq!(app.latest().review, review);
    }

    #[test]
    fn an_older_review_cannot_be_changed() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(date(2026, 8, 12));
        app.start(TODAY);

        assert_eq!(
            save_entry(&app.state, 1, 1, entry(Some(Colour::Red), "", &[]), NOW),
            Err(AppError::ReviewClosed)
        );
        assert_eq!(
            change_date(&app.state, 1, date(2026, 8, 13), NOW),
            Err(AppError::ReviewClosed)
        );
        assert_eq!(
            save_entry(&app.state, 7, 1, entry(Some(Colour::Red), "", &[]), NOW),
            Err(AppError::ReviewClosed)
        );
    }

    #[test]
    fn only_a_student_in_the_review_can_get_an_entry() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(TODAY);
        app.add_student("Ny Elev", august(2025));

        assert_eq!(
            save_entry(&app.state, 1, 2, entry(Some(Colour::Red), "", &[]), NOW),
            Err(AppError::StudentNotFound)
        );
    }

    #[test]
    fn text_over_the_limits_is_refused_and_nothing_is_saved() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(TODAY);

        let long = "x".repeat(2001);
        let long_readiness = Entry {
            readiness: rating(None, &long),
            ..Entry::default()
        };

        assert_eq!(
            save_entry(&app.state, 1, 1, entry(None, &long, &[]), NOW),
            Err(AppError::InvalidEntry)
        );
        assert_eq!(
            save_entry(&app.state, 1, 1, long_readiness, NOW),
            Err(AppError::InvalidEntry)
        );
        assert_eq!(app.entries()[&1].entry, None);
    }

    #[test]
    fn without_an_open_file_nothing_is_shown_or_saved() {
        let dir = tempfile::tempdir().unwrap();
        let state = AppState::load(dir.path());

        assert_eq!(page(&state, TODAY), Err(AppError::NoFileOpen));
        assert_eq!(start(&state, TODAY, NOW), Err(AppError::NoFileOpen));
    }

    #[test]
    fn a_failed_save_is_reported_and_changes_nothing() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(TODAY);
        app.save(
            1,
            1,
            entry(Some(Colour::Red), "Sover dårligt.", &["Følg op"]),
        );

        let failing = FailingWrites::start(app.dir.path(), &["entries", "action_points"]);
        let changed = save_entry(&app.state, 1, 1, entry(None, "Sover bedre.", &[]), NOW);
        let cleared = save_entry(&app.state, 1, 1, entry(None, "", &[]), NOW);
        drop(failing);

        assert_eq!(changed, Err(AppError::CannotWrite));
        assert_eq!(cleared, Err(AppError::CannotWrite));
        assert_eq!(
            app.entries()[&1].entry,
            Some(entry(Some(Colour::Red), "Sover dårligt.", &["Følg op"]))
        );
    }

    #[test]
    fn a_review_is_kept_when_the_app_closes() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(TODAY);
        app.save(1, 1, entry(Some(Colour::Yellow), "Trives.", &["Følg op"]));
        let App { dir, state, .. } = app;
        drop(state);

        let reopened = AppState::load(&test_support::config_dir(dir.path()));

        assert!(matches!(
            database_file::open_remembered(&reopened, NOW),
            database_file::DatabaseStatus::Open(_)
        ));
        let latest = page(&reopened, TODAY).unwrap().latest.unwrap();
        assert_eq!(
            latest.entries[0].entry,
            Some(entry(Some(Colour::Yellow), "Trives.", &["Følg op"]))
        );
    }

    fn json(value: impl Serialize) -> serde_json::Value {
        serde_json::to_value(value).unwrap()
    }

    /// The JSON the interface reads and sends, as typed in src/api/types.ts.
    #[test]
    fn the_interface_gets_the_shape_its_types_describe() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(date(2026, 8, 12));
        let typed = Entry {
            readiness: rating(Some(Colour::Green), "Klar."),
            ..entry(Some(Colour::Red), "August.", &["Følg op"])
        };
        app.save(1, 1, typed);

        assert_eq!(
            json(start(&app.state, TODAY, NOW).unwrap()),
            serde_json::json!({
                "outcome": "started",
                "page": {
                    "today": "2026-12-09",
                    "latest": {
                        "review": {
                            "id": 2,
                            "heldOn": "2026-12-09",
                            "earliestDate": "2026-08-12",
                            "students": [{
                                "id": 1,
                                "name": "Mads Hansen",
                                "semester": 3,
                                "colours": { "wellbeing": null, "readiness": null },
                                "lacksWellbeing": false,
                                "rated": false,
                            }],
                            "progress": { "coloured": 0, "total": 1, "complete": false },
                        },
                        "entries": [{
                            "studentId": 1,
                            "entry": null,
                            "previous": {
                                "heldOn": "2026-08-12",
                                "wellbeing": { "colour": "red", "text": "August." },
                                "readiness": { "colour": "green", "text": "Klar." },
                                "actionPoints": [{ "text": "Følg op", "staff": [] }],
                            },
                            "strip": [null, null, null, null, {
                                "heldOn": "2026-08-12",
                                "colours": { "wellbeing": "red", "readiness": "green" },
                            }],
                            "focus": [],
                        }],
                    },
                    "earliestStartDate": "2026-12-09",
                    "canStart": true,
                    "limits": { "textMaxChars": 2000, "actionPointMaxChars": 300 },
                },
            })
        );
        assert_eq!(
            json(start(&app.state, date(2026, 12, 10), NOW).unwrap()),
            serde_json::json!({
                "outcome": "invalidDate",
                "problem": "afterToday",
                "earliest": "2026-12-09",
            })
        );
        assert_eq!(
            json(change_date(&app.state, 2, date(2026, 8, 1), NOW).unwrap()),
            serde_json::json!({
                "outcome": "invalidDate",
                "problem": "beforeEarlier",
                "earliest": "2026-08-12",
            })
        );
        assert_eq!(
            json(change_date(&app.state, 2, TODAY, NOW).unwrap())["outcome"],
            "changed"
        );
    }

    /// The entry as the interface sends it, as typed in src/api/types.ts.
    #[test]
    fn an_entry_arrives_in_the_shape_the_interface_sends() {
        let typed: Entry = serde_json::from_value(serde_json::json!({
            "wellbeing": { "colour": "yellow", "text": "Trives." },
            "readiness": { "colour": null, "text": "" },
            "actionPoints": [
                { "text": "Følg op", "staff": [2, 1, 2] },
                { "text": "", "staff": [1] },
            ],
        }))
        .unwrap();
        let mut expected = entry(Some(Colour::Yellow), "Trives.", &["Følg op", ""]);
        expected.action_points[0].staff = vec![2, 1, 2];
        expected.action_points[1].staff = vec![1];
        assert_eq!(typed, expected);
    }

    #[test]
    fn no_text_or_action_point_reaches_the_log() {
        test_log::capture();
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        let summary = "Zebulon sover på Ærøskøbing";
        let readiness = "Xenia søger læreplads i Yderby";
        let action_point = "Qvortrup ringer til Ølgod";
        let typed = || Entry {
            readiness: rating(Some(Colour::Green), readiness),
            ..entry(Some(Colour::Red), summary, &[action_point])
        };

        app.start(date(2026, 8, 12));
        app.save(1, 1, typed());
        app.start(TODAY);
        app.page();
        app.save(2, 1, typed());
        change_date(&app.state, 2, date(2026, 12, 1), NOW).unwrap();
        save_entry(
            &app.state,
            2,
            1,
            entry(None, &summary.repeat(100), &[]),
            NOW,
        )
        .unwrap_err();
        {
            let _failing = FailingWrites::start(app.dir.path(), &["entries", "action_points"]);
            save_entry(&app.state, 2, 1, typed(), NOW).unwrap_err();
            save_entry(&app.state, 2, 1, entry(None, "", &[]), NOW).unwrap_err();
        }
        save_entry(
            &app.state,
            2,
            1,
            Entry {
                readiness: rating(None, &readiness.repeat(100)),
                ..Entry::default()
            },
            NOW,
        )
        .unwrap_err();

        let lines = test_log::lines_from_this_test();
        assert!(
            !lines.is_empty(),
            "the refused and failed saves were logged"
        );
        for line in lines {
            for word in [
                "Zebulon",
                "Ærøskøbing",
                "Xenia",
                "Yderby",
                "Qvortrup",
                "Ølgod",
            ] {
                assert!(
                    !line.contains(word),
                    "text from an entry reached the log: {line}"
                );
            }
        }
    }
}
