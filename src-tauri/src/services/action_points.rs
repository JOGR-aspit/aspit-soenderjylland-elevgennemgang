//! The action points of each current student's latest entry, grouped by
//! student (features/action-points.md, features/individual-reviews.md).
//! Read-only: the list is read anew each time it is shown and never
//! stored.

use std::collections::HashMap;

use chrono::NaiveDate;
use serde::Serialize;

use crate::domain::reviews::{ActionPoint, Colours, Entry};
use crate::domain::semester::semester_on;
use crate::domain::students;
use crate::error::AppError;
use crate::state::AppState;

/// A current student whose latest entry has action points.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StudentActionPoints {
    pub id: i64,
    pub name: String,
    /// The semester today, which orders the list as the review screen's
    /// student list; `None` if the student's start term was changed to
    /// after today.
    pub semester: Option<u32>,
    /// The date of the entry the action points are from.
    pub held_on: NaiveDate,
    pub colours: Colours,
    /// In the order they were typed.
    pub action_points: Vec<ActionPoint>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ActionPointList {
    /// The latest review, which choosing a student opens.
    pub review_id: i64,
    /// Only the current students whose latest entry has action points, in
    /// the order they were added; the interface sorts names for display.
    pub students: Vec<StudentActionPoints>,
}

/// The action points of each current student's latest entry, whatever its
/// date, also while it is being written (FR-030); `None` while the file
/// has no entries.
pub fn action_point_list(
    state: &AppState,
    today: NaiveDate,
) -> Result<Option<ActionPointList>, AppError> {
    state.with_database(|database| {
        let mut latest: HashMap<i64, _> = database
            .latest_entries()?
            .into_iter()
            .map(|record| (record.student_id, record))
            .collect();
        let review = database.reviews()?.last().copied();
        let Some(review) = review.filter(|_| !latest.is_empty()) else {
            return Ok(None);
        };
        let students = database
            .students()?
            .into_iter()
            .filter(|student| students::is_current(student.archived_on))
            .filter_map(|student| {
                let record = latest
                    .remove(&student.id)
                    .filter(|record| !record.entry.action_points.is_empty())?;
                Some(StudentActionPoints {
                    semester: semester_on(student.start, today),
                    id: student.id,
                    name: student.name,
                    held_on: record.held_on,
                    colours: Entry::colours(&record.entry),
                    action_points: record.entry.action_points,
                })
            })
            .collect();
        Ok(Some(ActionPointList {
            review_id: review.id,
            students,
        }))
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::reviews::Colour::{Green, Red};
    use crate::domain::reviews::{ByScale, Colour};
    use crate::domain::semester::test_terms::{august, january};
    use crate::services::students::{self, StudentInput};
    use crate::services::test_support::{App, NOW, TODAY, app_with_new_file, date, entry, rating};

    impl App {
        fn action_points(&self) -> Option<ActionPointList> {
            action_point_list(&self.state, TODAY).unwrap()
        }
    }

    type Listed = (String, Option<u32>, NaiveDate, Colours, Vec<ActionPoint>);

    fn listed(list: ActionPointList) -> Vec<Listed> {
        list.students
            .into_iter()
            .map(|student| {
                (
                    student.name,
                    student.semester,
                    student.held_on,
                    student.colours,
                    student.action_points,
                )
            })
            .collect()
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
    fn lists_the_action_points_of_each_students_latest_entry_with_its_date() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Åse Bøgh", august(2026));
        app.add_student("Peter Jensen", august(2025));
        app.start(date(2026, 8, 12));
        app.save(1, 1, entry(Some(Green), "", &["Fra sidst"]));
        app.save(1, 2, entry(Some(Red), "", &["Ring hjem"]));
        app.start(TODAY);
        app.save(
            2,
            1,
            Entry {
                readiness: rating(Some(Red), ""),
                ..entry(Some(Green), "Trives.", &["Ring til mor", "Tal med Søren"])
            },
        );
        app.save(2, 3, entry(Some(Red), "Sover dårligt.", &[]));

        let list = app.action_points().unwrap();

        assert_eq!(list.review_id, 2);
        assert_eq!(
            listed(list),
            [
                (
                    "Mads Hansen".into(),
                    Some(3),
                    TODAY,
                    colours(Some(Green), Some(Red)),
                    points(&["Ring til mor", "Tal med Søren"]),
                ),
                (
                    "Åse Bøgh".into(),
                    Some(1),
                    date(2026, 8, 12),
                    colours(Some(Red), None),
                    points(&["Ring hjem"]),
                ),
            ],
            "Åse was skipped today, and Peter's latest entry has no action points"
        );
    }

    #[test]
    fn a_student_whose_latest_entry_has_no_action_points_is_left_out() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(date(2026, 8, 12));
        app.save(1, 1, entry(None, "", &["Fra sidst"]));
        app.start(TODAY);
        app.save(2, 1, entry(Some(Green), "Trives.", &[]));

        let list = app.action_points().unwrap();

        assert!(list.students.is_empty(), "the older entry is not shown");
    }

    #[test]
    fn semesters_are_those_of_today() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(date(2026, 7, 1));
        app.save(1, 1, entry(None, "", &["Følg op"]));
        let moved = StudentInput {
            name: "Mads Hansen".into(),
            start: january(2027),
        };

        assert_eq!(app.action_points().unwrap().students[0].semester, Some(3));
        students::update(&app.state, 1, &moved, false, NOW).unwrap();
        assert_eq!(
            app.action_points().unwrap().students[0].semester,
            None,
            "starts later"
        );
    }

    #[test]
    fn a_former_student_is_left_out() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(TODAY);
        app.save(1, 1, entry(None, "", &["Følg op"]));
        students::archive(&app.state, 1, NOW).unwrap();

        let list = app.action_points().unwrap();

        assert!(list.students.is_empty());
    }

    #[test]
    fn without_entries_there_is_no_list() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        assert_eq!(app.action_points(), None);

        app.start(TODAY);
        assert_eq!(app.action_points(), None, "a review without entries");
    }

    #[test]
    fn without_an_open_file_nothing_is_shown() {
        let dir = tempfile::tempdir().unwrap();
        let state = AppState::load(dir.path());

        assert_eq!(action_point_list(&state, TODAY), Err(AppError::NoFileOpen));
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
                "students": [
                    {
                        "id": 1,
                        "name": "Mads Hansen",
                        "semester": 3,
                        "heldOn": "2026-12-09",
                        "colours": { "wellbeing": "green", "readiness": null },
                        "actionPoints": [{ "text": "Ring til mor", "staff": [] }],
                    },
                ],
            })
        );
    }
}
