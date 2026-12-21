//! The review screen, Gennemgang (features/review.md,
//! features/individual-reviews.md): every current student with their latest
//! entry, saving a student's entry, which a save names by the student and
//! the entry's date, and moving it to another date. Only a student's latest
//! entry can change.

use std::collections::HashMap;

use chrono::{NaiveDate, NaiveDateTime};
use serde::Serialize;

use crate::domain::history::Period;
use crate::domain::reviews::{
    self, Colours, DateProblem, Entry, MAX_ACTION_POINT_CHARS, MAX_TEXT_CHARS, Progress, SaveTo,
};
use crate::error::AppError;
use crate::services::colour_history::{ColourHistory, Swatch};
use crate::services::{backup, staff};
use crate::state::AppState;
use crate::storage::database::Database;
use crate::storage::entries::EntryRecord;

/// A student as the review screen's student list shows them.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewStudent {
    pub id: i64,
    pub name: String,
    /// The semester today.
    pub semester: u32,
    /// The colours of their entry dated today; `None` without one.
    pub colours: Colours,
    /// Their entry dated today has no Trivsel colour ("Mangler trivsel").
    pub lacks_wellbeing: bool,
    /// They have a Trivsel colour today; the screen opens at the first
    /// student who does not.
    pub rated: bool,
    /// "Start ny vurdering" is offered: they have no entry dated today.
    pub can_start: bool,
}

/// The review screen's student list and how far today has come.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewList {
    /// Every current student who has started, in the order they were added;
    /// the interface sorts names for display.
    pub students: Vec<ReviewStudent>,
    pub progress: Progress,
}

/// The answer to a save of a student's entry.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveAnswer {
    pub list: ReviewList,
    /// The entry is in the file after the save: false once everything in
    /// it was cleared, or while nothing has been typed in a new one.
    pub stored: bool,
}

/// One of a student's entries, with its date.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DatedEntry {
    pub held_on: NaiveDate,
    #[serde(flatten)]
    pub entry: Entry,
}

/// What the review screen shows for one student besides the editor.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StudentEntries {
    pub student_id: i64,
    /// Their latest entry, which the screen shows when the editor is not
    /// open, and beside a new entry in the editor.
    pub latest: Option<DatedEntry>,
    /// The entry before the latest, beside the latest in the editor.
    pub previous: Option<DatedEntry>,
    /// Their entries in the page's period, oldest first: the points of
    /// their colour graphs, to which the interface adds the entry in the
    /// editor.
    pub swatches: Vec<Swatch>,
    /// The staff with Fokus on the student, by ID. The interface keeps its
    /// own copy as it is changed.
    pub focus: Vec<i64>,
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
    /// The date the screen was read on: the date of a new entry, and the day
    /// the list's colours and progress are for, until the screen is read
    /// again.
    pub today: NaiveDate,
    pub list: ReviewList,
    /// One per student in the list, in its order.
    pub entries: Vec<StudentEntries>,
    /// The last 12 months up to `today`, the period of every student's
    /// colour graphs (FR-021).
    pub period: Period,
    pub limits: EntryLimits,
}

/// The result of moving a student's latest entry to another date. Only
/// `Changed` changed the file.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(
    tag = "outcome",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum DateOutcome {
    /// With the student list, and what the screen shows for the student,
    /// whose latest entry and graphs the new date can change. Boxed, as
    /// it is much larger than a refusal.
    Changed {
        list: ReviewList,
        entries: Box<StudentEntries>,
    },
    InvalidDate {
        problem: DateProblem,
        /// The date of the student's entry before it, for the message.
        previous: Option<NaiveDate>,
    },
}

pub fn page(state: &AppState, today: NaiveDate) -> Result<ReviewPage, AppError> {
    state.with_database(|database| page_in(database, today))
}

/// Replaces the student's entry dated `held_on` with what was typed, or
/// stores it as their new latest entry, or deletes it when nothing is left
/// (FR-012, FR-016, FR-019). `stored` says whether the screen has the entry
/// stored, as the answer to its last save said, so a save never takes a
/// stored entry for a new one or the other way round. A new entry with
/// nothing in it is not stored. Gives the student list for `today`, the
/// date the screen was read on.
pub fn save_entry(
    state: &AppState,
    student_id: i64,
    held_on: NaiveDate,
    stored: bool,
    typed: Entry,
    today: NaiveDate,
    now: NaiveDateTime,
) -> Result<SaveAnswer, AppError> {
    backup::change_file(state, now, |database| {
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
        database.student(student_id)?;
        let latest = database.latest_entry_of(student_id)?;
        let save_to = reviews::save_to(
            latest.map(|latest| latest.held_on),
            held_on,
            stored,
            now.date(),
        );
        let stored = match (save_to, latest, entry) {
            // Nothing typed in a new entry: there is nothing to store.
            (_, _, None) if !stored => false,
            (SaveTo::Latest, Some(latest), Some(entry)) => {
                database.update_entry(latest.id, &entry)?;
                true
            }
            (SaveTo::Latest, Some(latest), None) => {
                database.delete_entry(latest.id)?;
                false
            }
            (SaveTo::New, _, Some(entry)) => {
                database.insert_entry(student_id, held_on, &entry)?;
                true
            }
            _ => {
                log::warn!("a save to an entry that is not the latest was refused");
                return Err(AppError::EntryClosed);
            }
        };
        Ok(SaveAnswer {
            list: list_in(database, today, &ColourHistory::read(database)?)?,
            stored,
        })
    })
}

/// Moves the student's latest entry, dated `held_on`, to `date` (FR-010).
/// Everything in it stays, and its semester follows the new date. Gives
/// the student list for `today`, the date the screen was read on.
pub fn change_entry_date(
    state: &AppState,
    student_id: i64,
    held_on: NaiveDate,
    date: NaiveDate,
    today: NaiveDate,
    now: NaiveDateTime,
) -> Result<DateOutcome, AppError> {
    backup::change_file(state, now, |database| {
        database.student(student_id)?;
        let newest = database.newest_entry_dates(student_id, 2)?;
        let Some(latest) = newest.first().filter(|latest| latest.held_on == held_on) else {
            log::warn!("a date change to an entry that is not the latest was refused");
            return Err(AppError::EntryClosed);
        };
        let previous = newest.get(1).map(|entry| entry.held_on);
        if let Some(problem) = reviews::date_problem(date, now.date(), previous) {
            return Ok(DateOutcome::InvalidDate { problem, previous });
        }
        database.set_entry_date(latest.id, date)?;
        let colours = ColourHistory::read(database)?;
        let mut newest_first = database.student_entries(student_id)?;
        newest_first.reverse();
        let focus = staff::focus_by_student(database)?
            .remove(&student_id)
            .unwrap_or_default();
        Ok(DateOutcome::Changed {
            list: list_in(database, today, &colours)?,
            entries: Box::new(student_entries(
                student_id,
                newest_first,
                &colours,
                Period::last_year(today),
                focus,
            )),
        })
    })
}

fn page_in(database: &Database, today: NaiveDate) -> Result<ReviewPage, AppError> {
    let colours = ColourHistory::read(database)?;
    let list = list_in(database, today, &colours)?;
    let period = Period::last_year(today);
    let mut latest: HashMap<i64, Vec<EntryRecord>> = HashMap::new();
    for record in database.latest_entries(2)? {
        latest.entry(record.student_id).or_default().push(record);
    }
    let mut focus = staff::focus_by_student(database)?;
    let entries = list
        .students
        .iter()
        .map(|student| {
            student_entries(
                student.id,
                latest.remove(&student.id).unwrap_or_default(),
                &colours,
                period,
                focus.remove(&student.id).unwrap_or_default(),
            )
        })
        .collect();
    Ok(ReviewPage {
        today,
        list,
        entries,
        period,
        limits: EntryLimits {
            text_max_chars: MAX_TEXT_CHARS,
            action_point_max_chars: MAX_ACTION_POINT_CHARS,
        },
    })
}

/// The current students who have started by `today`, with the colours of
/// their entries dated `today`.
fn list_in(
    database: &Database,
    today: NaiveDate,
    colours: &ColourHistory,
) -> Result<ReviewList, AppError> {
    let students: Vec<ReviewStudent> = database
        .students()?
        .into_iter()
        .filter_map(|student| {
            let semester = reviews::listed_semester(student.start, student.archived_on, today)?;
            let on_today = colours.colours_on(student.id, today);
            let today_colours = on_today.unwrap_or_default();
            Some(ReviewStudent {
                semester,
                colours: today_colours,
                lacks_wellbeing: reviews::lacks_wellbeing(on_today),
                rated: reviews::is_rated(today_colours),
                can_start: reviews::can_start(colours.latest_on(student.id), today),
                id: student.id,
                name: student.name,
            })
        })
        .collect();
    let progress = reviews::progress(students.iter().map(|student| student.colours));
    Ok(ReviewList { students, progress })
}

/// What the screen shows for a student whose entries, newest first, are
/// `newest_first`, with their graphs over `period`.
fn student_entries(
    student_id: i64,
    newest_first: Vec<EntryRecord>,
    colours: &ColourHistory,
    period: Period,
    focus: Vec<i64>,
) -> StudentEntries {
    let mut newest_first = newest_first.into_iter();
    StudentEntries {
        student_id,
        latest: newest_first.next().map(dated),
        previous: newest_first.next().map(dated),
        swatches: colours.swatches_in(student_id, period),
        focus,
    }
}

fn dated(record: EntryRecord) -> DatedEntry {
    DatedEntry {
        held_on: record.held_on,
        entry: record.entry,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::reviews::{ByScale, Colour};
    use crate::domain::semester::test_terms::{august, january};
    use crate::services::database_file;
    use crate::services::students::{self, StudentInput};
    use crate::services::test_support::{
        self, App, FailingWrites, NOW, TODAY, app_with_new_file, coloured, date, entry, rating,
    };
    use crate::test_log;

    impl App {
        fn page(&self) -> ReviewPage {
            page(&self.state, TODAY).unwrap()
        }

        /// What the page shows for each student, by student ID.
        fn entries(&self) -> HashMap<i64, StudentEntries> {
            self.page()
                .entries
                .into_iter()
                .map(|entries| (entries.student_id, entries))
                .collect()
        }

        /// Saves the student's entry dated today, as the screen does: their
        /// latest when it is dated today, otherwise a new one.
        fn save_today(&self, student: i64, typed: Entry) -> Result<ReviewList, AppError> {
            let stored = self.latest_on(student) == Some(TODAY);
            save_entry(&self.state, student, TODAY, stored, typed, TODAY, NOW)
                .map(|answer| answer.list)
        }
    }

    fn names(list: &ReviewList) -> Vec<&str> {
        list.students
            .iter()
            .map(|student| student.name.as_str())
            .collect()
    }

    fn dated_entry(held_on: NaiveDate, entry: Entry) -> Option<DatedEntry> {
        Some(DatedEntry { held_on, entry })
    }

    #[test]
    fn lists_the_current_students_who_have_started_without_starting_anything() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Peter Jensen", january(2026));
        app.add_student("Starter Senere", august(2027));
        app.add_student("Tidligere Elev", august(2024));
        students::archive(&app.state, 4, NOW).unwrap();

        let page = app.page();

        assert_eq!(page.today, TODAY);
        assert_eq!(names(&page.list), ["Mads Hansen", "Peter Jensen"]);
        assert_eq!(page.list.students[0].semester, 3);
        assert_eq!(page.list.students[1].semester, 2);
        assert_eq!(
            page.list.progress,
            Progress {
                coloured: 0,
                total: 2,
                complete: false,
            }
        );
        assert!(page.list.students.iter().all(|student| student.can_start));
        assert!(
            page.entries
                .iter()
                .all(|student| student.latest.is_none() && student.previous.is_none())
        );
        assert_eq!(
            page.limits,
            EntryLimits {
                text_max_chars: 2000,
                action_point_max_chars: 300,
            }
        );
    }

    #[test]
    fn the_list_follows_changes_to_the_students_the_next_time_it_is_read() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Peter Jensen", august(2025));
        app.save(2, date(2026, 8, 12), entry(Some(Colour::Green), "", &[]));

        students::archive(&app.state, 2, NOW).unwrap();
        app.add_student("Ny Elev", august(2025));
        let moved = StudentInput {
            name: "Mads Hansen-Bø".into(),
            start: january(2027),
        };
        students::update(&app.state, 1, &moved, false, NOW).unwrap();

        assert_eq!(names(&app.page().list), ["Ny Elev"]);
    }

    #[test]
    fn each_student_shows_their_latest_entry_and_the_one_before_it() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Åse Bøgh", august(2025));
        let march = entry(Some(Colour::Red), "Marts.", &["Ring til mor"]);
        let august_entry = entry(Some(Colour::Yellow), "August.", &[]);
        app.save(
            1,
            date(2026, 3, 2),
            entry(Some(Colour::Green), "Først.", &[]),
        );
        app.save(1, date(2026, 3, 10), march.clone());
        app.save(1, date(2026, 8, 12), august_entry.clone());
        app.save(2, date(2026, 3, 10), march.clone());

        let entries = app.entries();

        assert_eq!(
            entries[&1].latest,
            dated_entry(date(2026, 8, 12), august_entry)
        );
        assert_eq!(
            entries[&1].previous,
            dated_entry(date(2026, 3, 10), march.clone())
        );
        assert_eq!(entries[&2].latest, dated_entry(date(2026, 3, 10), march));
        assert_eq!(entries[&2].previous, None);
    }

    #[test]
    fn a_new_entry_is_stored_at_the_first_change_with_the_screens_date() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Peter Jensen", august(2025));
        let august_entry = entry(Some(Colour::Red), "August.", &[]);
        app.save(1, date(2026, 8, 12), august_entry.clone());
        let typed = |points: &[&str]| Entry {
            readiness: rating(Some(Colour::Green), "Klar til praktik."),
            ..entry(
                Some(Colour::Yellow),
                "Sover dårligt.\nTrives i klassen.",
                points,
            )
        };

        let list = app
            .save_today(1, typed(&[" Ring til mor ", "", "Tal med Søren"]))
            .unwrap();

        let student = &list.students[0];
        assert_eq!(
            student.colours,
            ByScale {
                wellbeing: Some(Colour::Yellow),
                readiness: Some(Colour::Green),
            }
        );
        assert!(student.rated && !student.lacks_wellbeing);
        assert!(!student.can_start, "one a day");
        assert!(list.students[1].can_start);
        assert_eq!(
            list.progress,
            Progress {
                coloured: 1,
                total: 2,
                complete: false,
            }
        );
        let entries = app.entries();
        assert_eq!(
            entries[&1].latest,
            dated_entry(TODAY, typed(&["Ring til mor", "Tal med Søren"]))
        );
        assert_eq!(
            entries[&1].previous,
            dated_entry(date(2026, 8, 12), august_entry)
        );
        assert_eq!(app.page().list, list);
    }

    #[test]
    fn a_new_entry_without_anything_in_it_is_not_stored() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));

        let list = app.save_today(1, entry(None, "  ", &[""])).unwrap();

        assert!(list.students[0].can_start);
        assert_eq!(app.entries()[&1].latest, None);
    }

    #[test]
    fn a_second_save_on_the_same_day_changes_that_days_entry() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.save_today(1, entry(Some(Colour::Red), "Første.", &[]))
            .unwrap();

        app.save_today(1, entry(Some(Colour::Green), "Anden.", &[]))
            .unwrap();

        let history = crate::services::history::history(&app.state, 1, TODAY).unwrap();
        assert_eq!(history.entries.len(), 1, "never two on one day");
        assert_eq!(history.entries[0].entry.wellbeing.text, "Anden.");
    }

    #[test]
    fn a_save_sent_twice_leaves_the_same_result() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        let typed = entry(Some(Colour::Yellow), "Trives.", &["Følg op"]);

        let first = app.save_today(1, typed.clone()).unwrap();
        let second = app.save_today(1, typed.clone()).unwrap();

        assert_eq!(first, second);
        assert_eq!(app.entries()[&1].latest, dated_entry(TODAY, typed));
    }

    #[test]
    fn only_the_students_latest_entry_can_change() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        let august_entry = entry(Some(Colour::Red), "August.", &[]);
        app.save(1, date(2026, 8, 12), august_entry.clone());

        // The latest entry can change, whatever its date.
        let changed = entry(Some(Colour::Yellow), "Rettet.", &[]);
        save_entry(
            &app.state,
            1,
            date(2026, 8, 12),
            true,
            changed.clone(),
            TODAY,
            NOW,
        )
        .unwrap();
        assert_eq!(
            app.entries()[&1].latest,
            dated_entry(date(2026, 8, 12), changed.clone())
        );

        app.save_today(1, entry(Some(Colour::Green), "December.", &[]))
            .unwrap();
        assert_eq!(
            save_entry(
                &app.state,
                1,
                date(2026, 8, 12),
                true,
                august_entry,
                TODAY,
                NOW
            ),
            Err(AppError::EntryClosed),
            "older than the latest"
        );
        assert_eq!(
            save_entry(
                &app.state,
                1,
                date(2026, 12, 10),
                false,
                changed.clone(),
                TODAY,
                NOW
            ),
            Err(AppError::EntryClosed),
            "after today"
        );
        assert_eq!(
            app.entries()[&1].previous,
            dated_entry(date(2026, 8, 12), changed)
        );
    }

    #[test]
    fn a_cleared_entry_is_deleted_and_the_one_before_it_is_the_latest_again() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        let august_entry = entry(Some(Colour::Red), "August.", &[]);
        app.save(1, date(2026, 8, 12), august_entry.clone());
        app.save_today(1, entry(Some(Colour::Green), "December.", &["Følg op"]))
            .unwrap();

        let list = app.save_today(1, entry(None, "  ", &[""])).unwrap();

        assert_eq!(list.students[0].colours, ByScale::default());
        assert!(!list.students[0].lacks_wellbeing);
        assert!(list.students[0].can_start);
        assert_eq!(
            app.entries()[&1].latest,
            dated_entry(date(2026, 8, 12), august_entry)
        );
    }

    #[test]
    fn the_answer_says_whether_the_entry_is_stored() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        let save = |stored, typed| {
            save_entry(&app.state, 1, TODAY, stored, typed, TODAY, NOW)
                .unwrap()
                .stored
        };

        assert!(!save(false, entry(None, " ", &[""])), "nothing typed");
        assert!(save(false, entry(Some(Colour::Red), "", &[])), "stored");
        assert!(save(true, entry(Some(Colour::Green), "", &[])), "changed");
        assert!(!save(true, Entry::default()), "cleared, so deleted");
        assert!(
            save(false, entry(Some(Colour::Red), "Igen.", &[])),
            "new again"
        );
    }

    #[test]
    fn a_new_entry_never_overwrites_one_of_the_same_date() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.save_today(1, entry(Some(Colour::Red), "Gemt.", &[]))
            .unwrap();

        assert_eq!(
            save_entry(
                &app.state,
                1,
                TODAY,
                false,
                entry(Some(Colour::Green), "Ny.", &[]),
                TODAY,
                NOW
            ),
            Err(AppError::EntryClosed),
            "one a day"
        );
        assert_eq!(
            save_entry(&app.state, 1, TODAY, false, Entry::default(), TODAY, NOW)
                .map(|answer| answer.stored),
            Ok(false),
            "nothing typed is nothing to refuse"
        );
        assert_eq!(
            app.entries()[&1].latest,
            dated_entry(TODAY, entry(Some(Colour::Red), "Gemt.", &[]))
        );
    }

    #[test]
    fn clearing_the_newer_of_two_on_one_date_and_typing_again_keeps_the_older() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        // Only a file from before individual reviews can hold two.
        rusqlite::Connection::open(app.database_file())
            .unwrap()
            .execute_batch(
                "INSERT INTO entries (student_id, held_on, wellbeing_colour, wellbeing_text)
                     VALUES (1, '2026-12-01', 'red', 'Første.'), (1, '2026-12-01', 'green', 'Anden.');",
            )
            .unwrap();
        let on = date(2026, 12, 1);
        let save = |stored, typed| save_entry(&app.state, 1, on, stored, typed, TODAY, NOW);

        assert!(
            !save(true, Entry::default()).unwrap().stored,
            "Anden. deleted"
        );
        assert_eq!(
            save(false, entry(None, "Skrevet igen.", &[])),
            Err(AppError::EntryClosed)
        );

        let latest = app.entries()[&1].latest.clone().unwrap();
        assert_eq!(latest.entry.wellbeing.text, "Første.", "not overwritten");
    }

    #[test]
    fn an_entry_without_a_trivsel_colour_is_kept_and_lacks_trivsel() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Peter Jensen", august(2025));

        app.save_today(1, entry(None, "Ikke drøftet færdig.", &[]))
            .unwrap();
        let list = app
            .save_today(2, coloured(None, Some(Colour::Red)))
            .unwrap();

        for student in &list.students {
            assert_eq!(student.colours.wellbeing, None);
            assert!(student.lacks_wellbeing);
            assert!(!student.rated);
        }
        assert_eq!(list.progress.coloured, 0);
    }

    #[test]
    fn today_is_complete_when_every_student_has_a_trivsel_colour_today() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Peter Jensen", august(2025));
        app.save(2, date(2026, 8, 12), entry(Some(Colour::Green), "", &[]));

        let list = app
            .save_today(1, entry(Some(Colour::Green), "", &[]))
            .unwrap();
        assert!(!list.progress.complete, "Peter's colour is from August");
        assert!(!list.students[1].rated);
        assert_eq!(list.students[1].colours, ByScale::default());

        let list = app
            .save_today(2, coloured(None, Some(Colour::Green)))
            .unwrap();
        assert!(!list.progress.complete, "Parathed does not count");

        let list = app
            .save_today(2, entry(Some(Colour::Red), "", &[]))
            .unwrap();
        assert!(list.progress.complete, "Parathed may be left out");
    }

    #[test]
    fn the_list_is_for_the_date_the_screen_was_read_on() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        let yesterday = date(2026, 12, 8);

        // Read before midnight and saved after it, as NOW is.
        let list = save_entry(
            &app.state,
            1,
            yesterday,
            false,
            entry(Some(Colour::Green), "", &[]),
            yesterday,
            NOW,
        )
        .unwrap()
        .list;

        assert_eq!(list.students[0].colours.wellbeing, Some(Colour::Green));
        assert!(!list.students[0].can_start);
        assert!(app.page().list.students[0].can_start, "nothing today");
    }

    /// Swatches with a green Trivsel colour, dated `days`.
    fn green_swatches(days: &[NaiveDate]) -> Vec<Swatch> {
        days.iter()
            .map(|&held_on| Swatch {
                held_on,
                colours: ByScale {
                    wellbeing: Some(Colour::Green),
                    readiness: None,
                },
            })
            .collect()
    }

    #[test]
    fn each_student_has_their_entries_of_the_last_twelve_months() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2024));
        app.add_student("Åse Bøgh", august(2026));
        let held_on = [date(2025, 12, 8), date(2025, 12, 9), date(2026, 6, 10)];
        for day in held_on {
            app.save(1, day, entry(Some(Colour::Green), "", &[]));
        }

        let page = app.page();

        assert_eq!(
            page.period,
            Period {
                start: date(2025, 12, 9),
                end: TODAY,
            },
            "the same day a year before today, up to today"
        );
        let entries = app.entries();
        assert_eq!(
            entries[&1].swatches,
            green_swatches(&held_on[1..]),
            "not the entry a day before the period"
        );
        assert!(entries[&2].swatches.is_empty(), "no entries yet");
    }

    #[test]
    fn of_two_entries_on_one_date_the_one_stored_later_is_the_newer() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        // Only a file from before individual reviews can hold two.
        let conn = rusqlite::Connection::open(app.database_file()).unwrap();
        conn.execute_batch(
            "INSERT INTO entries (student_id, held_on, wellbeing_colour, wellbeing_text)
                 VALUES (1, '2026-12-09', 'red', 'Første.'), (1, '2026-12-09', 'green', 'Anden.');",
        )
        .unwrap();
        let text = |entry: &Option<DatedEntry>| entry.clone().unwrap().entry.wellbeing.text;

        let page = app.page();

        assert_eq!(text(&page.entries[0].latest), "Anden.");
        assert_eq!(text(&page.entries[0].previous), "Første.");
        assert_eq!(page.list.students[0].colours.wellbeing, Some(Colour::Green));
        assert!(!page.list.students[0].can_start);
        app.save_today(1, entry(Some(Colour::Yellow), "Rettet.", &[]))
            .unwrap();
        let entries = app.entries();
        assert_eq!(text(&entries[&1].latest), "Rettet.");
        assert_eq!(text(&entries[&1].previous), "Første.");
    }

    fn move_to(app: &App, held_on: NaiveDate, date: NaiveDate) -> DateOutcome {
        change_entry_date(&app.state, 1, held_on, date, TODAY, NOW).unwrap()
    }

    #[test]
    fn the_latest_entry_moves_to_a_date_after_the_one_before_it_and_not_after_today() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.save(
            1,
            date(2026, 8, 12),
            entry(Some(Colour::Red), "August.", &[]),
        );
        let typed = entry(Some(Colour::Green), "Skrevet efter samtalen.", &["Følg op"]);
        app.save_today(1, typed.clone()).unwrap();

        assert_eq!(
            move_to(&app, TODAY, date(2026, 12, 10)),
            DateOutcome::InvalidDate {
                problem: DateProblem::AfterToday,
                previous: Some(date(2026, 8, 12)),
            }
        );
        assert_eq!(
            move_to(&app, TODAY, date(2026, 8, 12)),
            DateOutcome::InvalidDate {
                problem: DateProblem::NotAfterPrevious,
                previous: Some(date(2026, 8, 12)),
            }
        );
        assert_eq!(app.entries()[&1].latest, dated_entry(TODAY, typed.clone()));

        let DateOutcome::Changed { list, entries } = move_to(&app, TODAY, date(2026, 12, 4)) else {
            panic!("expected the date to change");
        };

        assert_eq!(
            entries.latest,
            dated_entry(date(2026, 12, 4), typed.clone())
        );
        assert_eq!(
            entries.previous,
            dated_entry(date(2026, 8, 12), entry(Some(Colour::Red), "August.", &[]))
        );
        assert_eq!(
            entries.swatches.last().map(|swatch| swatch.held_on),
            Some(date(2026, 12, 4))
        );
        assert!(list.students[0].can_start, "it no longer has today's date");
        assert_eq!(list.students[0].colours, ByScale::default());
        assert_eq!(app.entries()[&1], *entries);
    }

    #[test]
    fn an_entry_moved_to_before_the_period_leaves_the_students_entries_in_it() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2024));
        app.save(1, date(2025, 6, 10), entry(Some(Colour::Red), "", &[]));
        app.save_today(1, entry(Some(Colour::Green), "", &[]))
            .unwrap();
        assert_eq!(app.entries()[&1].swatches, green_swatches(&[TODAY]));

        let DateOutcome::Changed { entries, .. } = move_to(&app, TODAY, date(2025, 11, 1)) else {
            panic!("expected the date to change");
        };

        assert_eq!(
            entries.latest.map(|latest| latest.held_on),
            Some(date(2025, 11, 1))
        );
        assert!(entries.swatches.is_empty());
    }

    #[test]
    fn a_moved_entry_has_the_semester_on_its_new_date() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.save(1, date(2026, 8, 12), entry(Some(Colour::Green), "", &[]));

        move_to(&app, date(2026, 8, 12), date(2026, 7, 31));

        let history = crate::services::history::history(&app.state, 1, TODAY).unwrap();
        assert_eq!(history.entries[0].held_on, date(2026, 7, 31));
        assert_eq!(history.entries[0].semester, Some(2), "3 on 12 August");
    }

    #[test]
    fn only_the_latest_entry_can_move() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.save(1, date(2026, 8, 12), entry(Some(Colour::Red), "", &[]));
        app.save(1, date(2026, 10, 1), entry(Some(Colour::Red), "", &[]));

        assert_eq!(
            change_entry_date(
                &app.state,
                1,
                date(2026, 8, 12),
                date(2026, 8, 13),
                TODAY,
                NOW
            ),
            Err(AppError::EntryClosed)
        );
        assert_eq!(
            change_entry_date(
                &app.state,
                2,
                date(2026, 8, 12),
                date(2026, 8, 13),
                TODAY,
                NOW
            ),
            Err(AppError::StudentNotFound)
        );
    }

    #[test]
    fn a_failed_date_change_is_reported_and_changes_nothing() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.save_today(1, entry(Some(Colour::Red), "", &[]))
            .unwrap();

        let failing = FailingWrites::start(app.dir.path(), &["entries"]);
        let result = change_entry_date(&app.state, 1, TODAY, date(2026, 12, 4), TODAY, NOW);
        drop(failing);

        assert_eq!(result, Err(AppError::CannotWrite));
        assert_eq!(app.entries()[&1].latest.clone().unwrap().held_on, TODAY);
    }

    #[test]
    fn a_date_change_reaches_the_interface_in_the_shape_its_types_describe() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.save_today(1, entry(Some(Colour::Red), "", &[]))
            .unwrap();

        assert_eq!(
            json(move_to(&app, TODAY, date(2026, 12, 10))),
            serde_json::json!({
                "outcome": "invalidDate",
                "problem": "afterToday",
                "previous": null,
            })
        );
        let changed = json(move_to(&app, TODAY, date(2026, 12, 4)));
        assert_eq!(changed["outcome"], "changed");
        assert_eq!(changed["list"]["students"][0]["canStart"], true);
        assert_eq!(changed["entries"]["latest"]["heldOn"], "2026-12-04");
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
    fn responsible_staff_are_saved_with_the_entry_each_once() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        add_staff(&app, &[("Karen Søgaard", "KASØ"), ("Bo Ravn", "BORA")]);
        let typed = with_staff(
            entry(Some(Colour::Red), "", &["Ring til mor", "Følg op"]),
            &[&[2, 1, 2], &[]],
        );

        app.save_today(1, typed).unwrap();

        let saved = with_staff(
            entry(Some(Colour::Red), "", &["Ring til mor", "Følg op"]),
            &[&[1, 2], &[]],
        );
        assert_eq!(app.entries()[&1].latest, dated_entry(TODAY, saved));
    }

    #[test]
    fn a_staff_member_who_no_longer_exists_is_left_out() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        add_staff(&app, &[("Karen Søgaard", "KASØ")]);

        app.save_today(1, with_staff(entry(None, "", &["Følg op"]), &[&[1, 7]]))
            .unwrap();

        let saved = app.entries()[&1].latest.clone().unwrap();
        assert_eq!(saved.entry.action_points[0].staff, [1]);
    }

    #[test]
    fn a_failed_save_of_responsible_staff_changes_nothing() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        add_staff(&app, &[("Karen Søgaard", "KASØ")]);
        app.save_today(1, entry(None, "", &["Følg op"])).unwrap();

        let failing = FailingWrites::start(app.dir.path(), &["responsible_staff"]);
        let result = app.save_today(1, with_staff(entry(None, "", &["Følg op"]), &[&[1]]));
        drop(failing);

        assert_eq!(result, Err(AppError::CannotWrite));
        let saved = app.entries()[&1].latest.clone().unwrap();
        assert!(saved.entry.action_points[0].staff.is_empty());
    }

    #[test]
    fn a_failed_save_is_reported_and_changes_nothing() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        let kept = entry(Some(Colour::Red), "Sover dårligt.", &["Følg op"]);
        app.save_today(1, kept.clone()).unwrap();

        let failing = FailingWrites::start(app.dir.path(), &["entries", "action_points"]);
        let changed = app.save_today(1, entry(None, "Sover bedre.", &[]));
        let cleared = app.save_today(1, entry(None, "", &[]));
        drop(failing);

        assert_eq!(changed, Err(AppError::CannotWrite));
        assert_eq!(cleared, Err(AppError::CannotWrite));
        assert_eq!(app.entries()[&1].latest, dated_entry(TODAY, kept));
    }

    #[test]
    fn text_over_the_limits_is_refused_and_nothing_is_saved() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        let long = "x".repeat(2001);
        let long_readiness = Entry {
            readiness: rating(None, &long),
            ..Entry::default()
        };

        assert_eq!(
            app.save_today(1, entry(None, &long, &[])),
            Err(AppError::InvalidEntry)
        );
        assert_eq!(
            app.save_today(1, long_readiness),
            Err(AppError::InvalidEntry)
        );
        assert_eq!(app.entries()[&1].latest, None);
    }

    #[test]
    fn a_student_who_does_not_exist_gets_no_entry() {
        let app = app_with_new_file();

        assert_eq!(
            app.save_today(7, entry(Some(Colour::Red), "", &[])),
            Err(AppError::StudentNotFound)
        );
    }

    #[test]
    fn without_an_open_file_nothing_is_shown_or_saved() {
        let dir = tempfile::tempdir().unwrap();
        let state = AppState::load(dir.path());

        assert_eq!(page(&state, TODAY), Err(AppError::NoFileOpen));
        assert_eq!(
            save_entry(&state, 1, TODAY, false, Entry::default(), TODAY, NOW),
            Err(AppError::NoFileOpen)
        );
    }

    #[test]
    fn an_entry_is_kept_when_the_app_closes() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        let typed = entry(Some(Colour::Yellow), "Trives.", &["Følg op"]);
        app.save_today(1, typed.clone()).unwrap();
        let App { dir, state, .. } = app;
        drop(state);

        let reopened = AppState::load(&test_support::config_dir(dir.path()));

        assert!(matches!(
            database_file::open_remembered(&reopened, NOW),
            database_file::DatabaseStatus::Open(_)
        ));
        let page = page(&reopened, TODAY).unwrap();
        assert_eq!(page.entries[0].latest, dated_entry(TODAY, typed));
        assert!(!page.list.students[0].can_start, "it opens in the editor");
    }

    fn json(value: impl Serialize) -> serde_json::Value {
        serde_json::to_value(value).unwrap()
    }

    /// The JSON the interface reads and sends, as typed in src/api/types.ts.
    #[test]
    fn the_interface_gets_the_shape_its_types_describe() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        let typed = Entry {
            readiness: rating(Some(Colour::Green), "Klar."),
            ..entry(Some(Colour::Red), "August.", &["Følg op"])
        };
        app.save(1, date(2026, 8, 12), typed);
        let august_swatch = serde_json::json!({
            "heldOn": "2026-08-12",
            "colours": { "wellbeing": "red", "readiness": "green" },
        });
        let list = serde_json::json!({
            "students": [{
                "id": 1,
                "name": "Mads Hansen",
                "semester": 3,
                "colours": { "wellbeing": null, "readiness": null },
                "lacksWellbeing": false,
                "rated": false,
                "canStart": true,
            }],
            "progress": { "coloured": 0, "total": 1, "complete": false },
        });

        assert_eq!(
            json(app.page()),
            serde_json::json!({
                "today": "2026-12-09",
                "list": list,
                "entries": [{
                    "studentId": 1,
                    "latest": {
                        "heldOn": "2026-08-12",
                        "wellbeing": { "colour": "red", "text": "August." },
                        "readiness": { "colour": "green", "text": "Klar." },
                        "actionPoints": [{ "text": "Følg op", "staff": [] }],
                    },
                    "previous": null,
                    "swatches": [august_swatch],
                    "focus": [],
                }],
                "period": { "start": "2025-12-09", "end": "2026-12-09" },
                "limits": { "textMaxChars": 2000, "actionPointMaxChars": 300 },
            })
        );
        assert_eq!(json(app.save_today(1, Entry::default()).unwrap()), list);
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

        app.save(1, date(2026, 8, 12), typed());
        app.page();
        app.save_today(1, typed()).unwrap();
        app.save_today(1, entry(None, &summary.repeat(100), &[]))
            .unwrap_err();
        save_entry(&app.state, 1, date(2026, 8, 12), true, typed(), TODAY, NOW).unwrap_err();
        {
            let _failing = FailingWrites::start(app.dir.path(), &["entries", "action_points"]);
            app.save_today(1, typed()).unwrap_err();
            app.save_today(1, entry(None, "", &[])).unwrap_err();
        }
        app.save_today(
            1,
            Entry {
                readiness: rating(None, &readiness.repeat(100)),
                ..Entry::default()
            },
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
