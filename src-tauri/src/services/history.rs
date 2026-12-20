//! A student's history (features/overview-and-history.md): every review
//! they took part in, with their entry. Read-only.

use chrono::NaiveDate;
use serde::Serialize;

use crate::domain::reviews::Entry;
use crate::domain::semester::semester_on;
use crate::error::AppError;
use crate::services::staff;
use crate::services::students::Student;
use crate::state::AppState;

/// A review the student took part in.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryReview {
    pub review_id: i64,
    pub held_on: NaiveDate,
    /// The student's semester on the review date, for the PDF (FR-006);
    /// `None` if their start term was moved to after it.
    pub semester: Option<u32>,
    /// `None` when the student had no entry in the review.
    pub entry: Option<Entry>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct History {
    /// With their semester today; current or former.
    pub student: Student,
    /// Oldest first, as the strip shows them (FR-020).
    pub reviews: Vec<HistoryReview>,
    /// The day the history was read, which a PDF of it is dated.
    pub today: NaiveDate,
}

pub fn history(state: &AppState, student_id: i64, today: NaiveDate) -> Result<History, AppError> {
    state.with_database(|database| {
        let focus = staff::focus_by_student(database)?
            .remove(&student_id)
            .unwrap_or_default();
        let student = Student::on(database.student(student_id)?, focus, today);
        let reviews = database
            .student_reviews(student_id)?
            .into_iter()
            .map(|record| HistoryReview {
                review_id: record.review.id,
                held_on: record.review.held_on,
                semester: semester_on(student.start, record.review.held_on),
                entry: record.entry,
            })
            .collect();
        Ok(History {
            student,
            reviews,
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

    #[test]
    fn shows_every_review_the_student_took_part_in_with_their_entry() {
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
            history.reviews,
            [
                HistoryReview {
                    review_id: 1,
                    held_on: date(2026, 8, 12),
                    semester: Some(3),
                    entry: Some(first),
                },
                HistoryReview {
                    review_id: 2,
                    held_on: date(2026, 8, 12),
                    semester: Some(3),
                    entry: None,
                },
                HistoryReview {
                    review_id: 3,
                    held_on: TODAY,
                    semester: Some(3),
                    entry: Some(entry(None, "Sover dårligt.", &[])),
                },
            ]
        );
        assert_eq!(app.history(2).reviews.len(), 1, "joined later");
        assert_eq!(app.history(1).today, TODAY);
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

        assert_eq!(app.history(1).reviews[0].entry, Some(typed));
    }

    #[test]
    fn each_review_has_the_semester_the_student_was_in_then() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(date(2025, 12, 1));
        app.start(date(2026, 3, 10));
        app.start(TODAY);

        let semesters: Vec<_> = app
            .history(1)
            .reviews
            .iter()
            .map(|review| review.semester)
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
        assert_eq!(history.reviews.len(), 1);
    }

    #[test]
    fn a_student_who_never_took_part_has_no_reviews() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));

        assert!(app.history(1).reviews.is_empty());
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
                "reviews": [
                    { "reviewId": 1, "heldOn": "2026-08-12", "semester": 3, "entry": null },
                    {
                        "reviewId": 2,
                        "heldOn": "2026-12-09",
                        "semester": 3,
                        "entry": {
                            "wellbeing": { "colour": "green", "text": "Trives." },
                            "readiness": { "colour": null, "text": "" },
                            "actionPoints": [{ "text": "Ring til mor", "staff": [] }],
                        },
                    },
                ],
                "today": "2026-12-09",
            })
        );
    }
}
