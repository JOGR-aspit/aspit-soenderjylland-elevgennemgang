//! A student's history (features/overview-and-history.md): every entry of
//! theirs, each with its date (features/individual-reviews.md). Read-only.

use chrono::NaiveDate;
use serde::Serialize;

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
    /// Oldest first, as the strip shows them (FR-020).
    pub entries: Vec<HistoryEntry>,
    /// The day the history was read, which a PDF of it is dated.
    pub today: NaiveDate,
}

pub fn history(state: &AppState, student_id: i64, today: NaiveDate) -> Result<History, AppError> {
    state.with_database(|database| {
        let focus = staff::focus_by_student(database)?
            .remove(&student_id)
            .unwrap_or_default();
        let student = Student::on(database.student(student_id)?, focus, today);
        let entries = database
            .student_entries(student_id)?
            .into_iter()
            .map(|record| HistoryEntry {
                id: record.id,
                held_on: record.held_on,
                semester: semester_on(student.start, record.held_on),
                entry: record.entry,
            })
            .collect();
        Ok(History {
            student,
            entries,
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
        app.start(date(2026, 8, 12));
        app.save(1, 1, first.clone());
        app.start(date(2026, 8, 12));
        app.add_student("Åse Bøgh", august(2026));
        app.start(TODAY);
        app.save(3, 1, entry(None, "Sover dårligt.", &[]));
        app.save(3, 2, entry(Some(Red), "", &[]));

        let history = app.history(1);

        assert_eq!(history.student.name, "Mads Hansen");
        assert_eq!(history.student.semester, Some(3));
        assert_eq!(
            dated(&history),
            [
                (date(2026, 8, 12), first),
                (TODAY, entry(None, "Sover dårligt.", &[])),
            ],
            "the review without an entry of theirs is not listed"
        );
        assert_eq!(dated(&app.history(2)), [(TODAY, entry(Some(Red), "", &[]))]);
        assert_eq!(app.history(1).today, TODAY);
    }

    #[test]
    fn of_two_entries_on_one_date_the_one_from_the_later_review_comes_last() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(TODAY);
        app.save(1, 1, entry(Some(Green), "Første.", &[]));
        app.start(TODAY);
        app.save(2, 1, entry(Some(Red), "Anden.", &[]));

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
        app.start(TODAY);
        let mut typed = entry(None, "", &["Ring til mor", "Følg op"]);
        typed.action_points[1].staff = vec![1];
        app.save(1, 1, typed.clone());

        assert_eq!(app.history(1).entries[0].entry, typed);
    }

    #[test]
    fn each_entry_has_the_semester_the_student_was_in_then() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        for (id, day) in [(1, date(2025, 12, 1)), (2, date(2026, 3, 10)), (3, TODAY)] {
            app.start(day);
            app.save(id, 1, entry(Some(Green), "", &[]));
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
        app.start(date(2026, 8, 12));
        app.save(1, 1, entry(Some(Green), "", &[]));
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
        app.start(TODAY);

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
        app.start(date(2026, 8, 12));
        app.start(TODAY);
        app.save(2, 1, entry(Some(Green), "Trives.", &["Ring til mor"]));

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
                "today": "2026-12-09",
            })
        );
    }
}
