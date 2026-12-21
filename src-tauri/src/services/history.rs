//! A student's history (features/overview-and-history.md): every entry of
//! theirs, each with its date (features/individual-reviews.md), and the
//! period their colour graphs cover (features/colour-graph.md). Read-only.

use chrono::NaiveDate;
use serde::Serialize;

use crate::domain::history::Period;
use crate::domain::reviews::Entry;
use crate::domain::semester::semester_on;
use crate::error::AppError;
use crate::services::staff;
use crate::services::students::Student;
use crate::state::AppState;

/// One of the student's entries, with its date.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryEntry {
    pub id: i64,
    pub held_on: NaiveDate,
    /// The student's semester on the entry's date, for the PDF (FR-006);
    /// `None` if their start term was moved to after it.
    pub semester: Option<u32>,
    #[serde(flatten)]
    pub entry: Entry,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct History {
    /// With their semester today; current or former.
    pub student: Student,
    /// Oldest first, as the colour graphs show them (FR-020).
    pub entries: Vec<HistoryEntry>,
    /// The period of the colour graphs, which holds every entry.
    pub period: Period,
    /// The day the history was read, which a PDF of it is dated.
    pub today: NaiveDate,
}

pub fn history(state: &AppState, student_id: i64, today: NaiveDate) -> Result<History, AppError> {
    state.with_database(|database| {
        let focus = staff::focus_by_student(database)?
            .remove(&student_id)
            .unwrap_or_default();
        let student = Student::on(database.student(student_id)?, focus, today);
        let entries: Vec<HistoryEntry> = database
            .student_entries(student_id)?
            .into_iter()
            .map(|record| HistoryEntry {
                id: record.id,
                held_on: record.held_on,
                semester: semester_on(student.start, record.held_on),
                entry: record.entry,
            })
            .collect();
        let period = Period::of_history(
            today,
            student.archived_on,
            entries.first().map(|first| first.held_on),
            entries.last().map(|latest| latest.held_on),
        );
        Ok(History {
            student,
            entries,
            period,
            today,
        })
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::reviews::Colour::{Green, Red};
    use crate::domain::semester::test_terms::august;
    use crate::services::students;
    use crate::services::test_support::{App, NOW, TODAY, app_with_new_file, date, entry};

    impl App {
        fn history(&self, student_id: i64) -> History {
            history(&self.state, student_id, TODAY).unwrap()
        }
    }

    /// The date and the entry of each entry in the history.
    fn dated(history: &History) -> Vec<(NaiveDate, Entry)> {
        history
            .entries
            .iter()
            .map(|each| (each.held_on, each.entry.clone()))
            .collect()
    }

    #[test]
    fn shows_every_entry_of_the_student_oldest_first() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        let first = entry(Some(Green), "Trives.", &["Ring til mor"]);
        app.add_student("Åse Bøgh", august(2026));
        app.save(1, date(2026, 8, 12), first.clone());
        app.save(1, TODAY, entry(None, "Sover dårligt.", &[]));
        app.save(2, TODAY, entry(Some(Red), "", &[]));

        let history = app.history(1);

        assert_eq!(history.student.name, "Mads Hansen");
        assert_eq!(history.student.semester, Some(3));
        assert_eq!(
            dated(&history),
            [
                (date(2026, 8, 12), first),
                (TODAY, entry(None, "Sover dårligt.", &[])),
            ]
        );
        assert_eq!(dated(&app.history(2)), [(TODAY, entry(Some(Red), "", &[]))]);
        assert_eq!(app.history(1).today, TODAY);
    }

    #[test]
    fn the_graphs_run_from_the_first_entry_to_today() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2023));
        app.save(1, date(2024, 2, 10), entry(Some(Green), "", &[]));
        app.save(1, date(2026, 8, 12), entry(Some(Red), "", &[]));

        assert_eq!(
            app.history(1).period,
            Period {
                start: date(2024, 2, 10),
                end: TODAY,
            }
        );
    }

    #[test]
    fn a_former_students_graphs_end_on_their_archive_date() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.save(1, date(2026, 8, 12), entry(Some(Green), "", &[]));
        let archived = date(2026, 11, 2);
        students::archive(&app.state, 1, archived.and_time(NOW.time())).unwrap();

        assert_eq!(
            app.history(1).period,
            Period::last_year(archived),
            "at least the 12 months before it"
        );
    }

    #[test]
    fn of_two_entries_on_one_date_the_one_stored_later_comes_last() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        // Only a file from before individual reviews can hold two.
        rusqlite::Connection::open(app.database_file())
            .unwrap()
            .execute_batch(
                "INSERT INTO entries (student_id, held_on, wellbeing_text)
                     VALUES (1, '2026-12-09', 'Første.'), (1, '2026-12-09', 'Anden.');",
            )
            .unwrap();

        let texts: Vec<_> = app
            .history(1)
            .entries
            .into_iter()
            .map(|each| each.entry.wellbeing.text)
            .collect();

        assert_eq!(texts, ["Første.", "Anden."]);
    }

    #[test]
    fn each_action_point_comes_with_its_responsible_staff() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        let karen = crate::services::staff::StaffInput {
            name: "Karen Søgaard".into(),
            initials: "KASØ".into(),
        };
        crate::services::staff::add(&app.state, &karen, NOW).unwrap();
        let mut typed = entry(None, "", &["Ring til mor", "Følg op"]);
        typed.action_points[1].staff = vec![1];
        app.save(1, TODAY, typed.clone());

        assert_eq!(app.history(1).entries[0].entry, typed);
    }

    #[test]
    fn each_entry_has_the_semester_the_student_was_in_then() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        for day in [date(2025, 12, 1), date(2026, 3, 10), TODAY] {
            app.save(1, day, entry(Some(Green), "", &[]));
        }

        let semesters: Vec<_> = app
            .history(1)
            .entries
            .iter()
            .map(|each| each.semester)
            .collect();

        assert_eq!(semesters, [Some(1), Some(2), Some(3)]);
    }

    #[test]
    fn a_former_student_has_a_history_too() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.save(1, date(2026, 8, 12), entry(Some(Green), "", &[]));
        students::archive(&app.state, 1, NOW).unwrap();

        let history = app.history(1);

        assert!(!history.student.current);
        assert_eq!(history.student.archived_on, Some(TODAY));
        assert_eq!(history.entries.len(), 1);
    }

    #[test]
    fn a_student_without_entries_has_an_empty_history() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));

        assert!(app.history(1).entries.is_empty());
    }

    #[test]
    fn an_unknown_student_has_no_history() {
        let app = app_with_new_file();

        assert_eq!(
            history(&app.state, 7, TODAY),
            Err(AppError::StudentNotFound)
        );
    }

    #[test]
    fn without_an_open_file_nothing_is_shown() {
        let dir = tempfile::tempdir().unwrap();
        let state = AppState::load(dir.path());

        assert_eq!(history(&state, 1, TODAY), Err(AppError::NoFileOpen));
    }

    #[test]
    fn the_interface_gets_the_shape_its_types_describe() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.save(1, TODAY, entry(Some(Green), "Trives.", &["Ring til mor"]));

        assert_eq!(
            serde_json::to_value(app.history(1)).unwrap(),
            serde_json::json!({
                "student": {
                    "id": 1,
                    "name": "Mads Hansen",
                    "start": { "term": "august", "year": 2025 },
                    "semester": 3,
                    "archivedOn": null,
                    "current": true,
                    "focus": [],
                },
                "entries": [
                    {
                        "id": 1,
                        "heldOn": "2026-12-09",
                        "semester": 3,
                        "wellbeing": { "colour": "green", "text": "Trives." },
                        "readiness": { "colour": null, "text": "" },
                        "actionPoints": [{ "text": "Ring til mor", "staff": [] }],
                    },
                ],
                "period": { "start": "2025-12-09", "end": "2026-12-09" },
                "today": "2026-12-09",
            })
        );
    }
}
