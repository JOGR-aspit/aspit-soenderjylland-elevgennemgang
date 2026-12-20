//! The action points from the latest review, grouped by student
//! (features/action-points.md). Read-only: the list is read anew each time
//! it is shown and never stored.

use chrono::NaiveDate;
use serde::Serialize;

use crate::domain::reviews::{ActionPoint, Colours, Entry};
use crate::domain::semester::semester_on;
use crate::error::AppError;
use crate::state::AppState;

/// A student with action points in the review.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StudentActionPoints {
    pub id: i64,
    pub name: String,
    /// The semester on the review date, which orders the list as the
    /// review's student list; `None` if the student's start term was
    /// changed to after it.
    pub semester: Option<u32>,
    pub colours: Colours,
    /// In the order they were typed.
    pub action_points: Vec<ActionPoint>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ActionPointList {
    pub review_id: i64,
    pub held_on: NaiveDate,
    /// Only the students with action points, current or former, in the
    /// order they were added; the interface sorts names for display.
    pub students: Vec<StudentActionPoints>,
}

/// The latest review's action points, also while the review is in
/// progress (FR-030); `None` before the first review.
pub fn action_point_list(state: &AppState) -> Result<Option<ActionPointList>, AppError> {
    state.with_database(|database| {
        let Some(latest) = database.reviews()?.last().copied() else {
            return Ok(None);
        };
        let mut entries = database.entries(latest.id)?;
        let students = database
            .participants(latest.id)?
            .into_iter()
            .filter_map(|student| {
                let entry = entries
                    .remove(&student.id)
                    .filter(|entry| !entry.action_points.is_empty())?;
                Some(StudentActionPoints {
                    semester: semester_on(student.start, latest.held_on),
                    id: student.id,
                    name: student.name,
                    colours: Entry::colours(&entry),
                    action_points: entry.action_points,
                })
            })
            .collect();
        Ok(Some(ActionPointList {
            review_id: latest.id,
            held_on: latest.held_on,
            students,
        }))
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::reviews::Colour::{Green, Red};
    use crate::domain::reviews::{ByScale, Colour};
    use crate::domain::semester::test_terms::august;
    use crate::services::students;
    use crate::services::test_support::{App, NOW, TODAY, app_with_new_file, date, entry, rating};

    impl App {
        fn action_points(&self) -> Option<ActionPointList> {
            action_point_list(&self.state).unwrap()
        }
    }

    fn listed(student: StudentActionPoints) -> (String, Option<u32>, Colours, Vec<ActionPoint>) {
        (
            student.name,
            student.semester,
            student.colours,
            student.action_points,
        )
    }

    fn colours(wellbeing: Option<Colour>, readiness: Option<Colour>) -> Colours {
        ByScale {
            wellbeing,
            readiness,
        }
    }

    fn points(texts: &[&str]) -> Vec<ActionPoint> {
        texts.iter().map(|&text| ActionPoint::new(text)).collect()
    }

    #[test]
    fn lists_the_action_points_of_the_latest_review_by_student() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Åse Bøgh", august(2026));
        app.add_student("Peter Jensen", august(2025));
        app.start(date(2026, 8, 12));
        app.save(1, 1, entry(Some(Green), "", &["Fra sidst"]));
        app.start(TODAY);
        app.save(
            2,
            1,
            Entry {
                readiness: rating(Some(Red), ""),
                ..entry(Some(Green), "Trives.", &["Ring til mor", "Tal med Søren"])
            },
        );
        app.save(2, 2, entry(None, "", &["Følg op"]));
        app.save(2, 3, entry(Some(Red), "Sover dårligt.", &[]));

        let list = app.action_points().unwrap();

        assert_eq!(list.review_id, 2);
        assert_eq!(list.held_on, TODAY);
        assert_eq!(
            list.students.into_iter().map(listed).collect::<Vec<_>>(),
            [
                (
                    "Mads Hansen".into(),
                    Some(3),
                    colours(Some(Green), Some(Red)),
                    points(&["Ring til mor", "Tal med Søren"]),
                ),
                (
                    "Åse Bøgh".into(),
                    Some(1),
                    colours(None, None),
                    points(&["Følg op"]),
                ),
            ],
            "Peter has no action points, and the earlier review is not shown"
        );
    }

    #[test]
    fn semesters_are_those_on_the_review_date() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(date(2026, 7, 1));
        app.save(1, 1, entry(None, "", &["Følg op"]));

        let list = app.action_points().unwrap();

        assert_eq!(list.students[0].semester, Some(2), "3 today");
    }

    #[test]
    fn a_student_archived_since_the_review_started_is_still_listed() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(TODAY);
        app.save(1, 1, entry(None, "", &["Følg op"]));
        students::archive(&app.state, 1, NOW).unwrap();

        let list = app.action_points().unwrap();

        assert_eq!(list.students.len(), 1);
    }

    #[test]
    fn a_review_without_action_points_lists_no_students() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(TODAY);
        app.save(1, 1, entry(Some(Green), "Trives.", &[]));

        let list = app.action_points().unwrap();

        assert_eq!(list.review_id, 1);
        assert!(list.students.is_empty());
    }

    #[test]
    fn before_the_first_review_there_is_no_list() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));

        assert_eq!(app.action_points(), None);
    }

    #[test]
    fn without_an_open_file_nothing_is_shown() {
        let dir = tempfile::tempdir().unwrap();
        let state = AppState::load(dir.path());

        assert_eq!(action_point_list(&state), Err(AppError::NoFileOpen));
    }

    #[test]
    fn the_interface_gets_the_shape_its_types_describe() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(TODAY);
        app.save(1, 1, entry(Some(Green), "Trives.", &["Ring til mor"]));

        assert_eq!(
            serde_json::to_value(app.action_points()).unwrap(),
            serde_json::json!({
                "reviewId": 1,
                "heldOn": "2026-12-09",
                "students": [
                    {
                        "id": 1,
                        "name": "Mads Hansen",
                        "semester": 3,
                        "colours": { "wellbeing": "green", "readiness": null },
                        "actionPoints": [{ "text": "Ring til mor", "staff": [] }],
                    },
                ],
            })
        );
    }
}
