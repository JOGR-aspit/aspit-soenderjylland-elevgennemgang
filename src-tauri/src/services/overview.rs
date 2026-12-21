//! The overview (features/overview-and-history.md): every current student
//! with their colours in the last 12 months (features/colour-graph.md), the
//! date of their latest entry, and a mark on those who dropped
//! (features/individual-reviews.md).
//! It carries both scales, so the interface switches between them without
//! reading again (features/trivsel-and-parathed.md). Drops are worked out
//! each time, never stored. Each student also comes with their Fokus and
//! the action points of their latest entry, with staff by ID
//! (features/overview-fokus-and-action-points.md).

use std::collections::HashMap;

use chrono::NaiveDate;
use serde::Serialize;

use crate::domain::history::{ColourDrop, Period};
use crate::domain::reviews::{ActionPoint, ByScale};
use crate::domain::semester::semester_on;
use crate::domain::students;
use crate::error::AppError;
use crate::services::colour_history::{ColourHistory, Swatch};
use crate::services::staff;
use crate::state::AppState;

/// A current student as the overview shows them.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OverviewStudent {
    pub id: i64,
    pub name: String,
    /// The semester today, or `None` before the student starts.
    pub semester: Option<u32>,
    /// Their entries in the overview's period, oldest first.
    pub swatches: Vec<Swatch>,
    /// The date of their latest entry; `None` without one.
    pub latest_on: Option<NaiveDate>,
    /// On each scale, their most recent colour is worse than the one
    /// before it (FR-022).
    pub dropped: ByScale<Option<ColourDrop>>,
    /// The staff with Fokus on the student, by ID; the interface sorts
    /// them by name.
    pub focus: Vec<i64>,
    /// The action points of their latest entry, whatever its date, in the
    /// order typed, each with its responsible staff by ID (FR-021); none
    /// without an entry.
    pub action_points: Vec<ActionPoint>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Overview {
    /// The current students, in the order they were added; the interface
    /// sorts names for display.
    pub students: Vec<OverviewStudent>,
    /// The last 12 months, the same for every student (FR-021).
    pub period: Period,
    /// There are former students, whose histories open from the Elever
    /// list.
    pub any_former: bool,
}

pub fn overview(state: &AppState, today: NaiveDate) -> Result<Overview, AppError> {
    let period = Period::last_year(today);
    state.with_database(|database| {
        let colours = ColourHistory::read(database)?;
        let mut focus = staff::focus_by_student(database)?;
        let mut latest: HashMap<i64, Vec<ActionPoint>> = database
            .latest_entries(1)?
            .into_iter()
            .map(|record| (record.student_id, record.entry.action_points))
            .collect();
        let (current, former): (Vec<_>, Vec<_>) = database
            .students()?
            .into_iter()
            .partition(|student| students::is_current(student.archived_on));
        let students = current
            .into_iter()
            .map(|student| OverviewStudent {
                semester: semester_on(student.start, today),
                swatches: colours.swatches_in(student.id, period),
                latest_on: colours.latest_on(student.id),
                dropped: colours.colour_drops(student.id),
                focus: focus.remove(&student.id).unwrap_or_default(),
                action_points: latest.remove(&student.id).unwrap_or_default(),
                id: student.id,
                name: student.name,
            })
            .collect();
        Ok(Overview {
            students,
            period,
            any_former: !former.is_empty(),
        })
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::reviews::Colour::{self, Green, Red, Yellow};
    use crate::domain::reviews::{ActionPoint, Entry};
    use crate::domain::semester::test_terms::{august, january};
    use crate::services::staff::{self, StaffInput};
    use crate::services::students;
    use crate::services::test_support::{
        App, NOW, TODAY, app_with_new_file, coloured, date, entry,
    };

    impl App {
        fn overview(&self) -> Overview {
            overview(&self.state, TODAY).unwrap()
        }

        /// Adds a staff member; IDs count from 1 in the order they are
        /// added.
        fn add_staff(&self, name: &str, initials: &str) {
            let input = StaffInput {
                name: name.into(),
                initials: initials.into(),
            };
            staff::add(&self.state, &input, NOW).unwrap();
        }

        /// Gives the student an entry on `held_on` with a Trivsel colour.
        fn colour(&self, student: i64, held_on: NaiveDate, colour: Option<Colour>) {
            self.save(student, held_on, entry(colour, "", &[]));
        }
    }

    fn names(overview: &Overview) -> Vec<&str> {
        overview
            .students
            .iter()
            .map(|student| student.name.as_str())
            .collect()
    }

    /// A swatch with a Trivsel colour.
    fn swatch(held_on: NaiveDate, colour: Option<Colour>) -> Swatch {
        Swatch {
            held_on,
            colours: ByScale {
                wellbeing: colour,
                readiness: None,
            },
        }
    }

    #[test]
    fn lists_the_current_students_with_their_semester_today() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Åse Bøgh", august(2027));
        app.add_student("Peter Jensen", january(2026));
        students::archive(&app.state, 3, NOW).unwrap();

        let overview = app.overview();

        assert_eq!(names(&overview), ["Mads Hansen", "Åse Bøgh"]);
        assert_eq!(overview.students[0].semester, Some(3));
        assert_eq!(overview.students[1].semester, None, "starts later");
        assert!(overview.any_former);
        assert!(overview.students[0].swatches.is_empty(), "no entries yet");
        assert_eq!(overview.students[0].latest_on, None);
    }

    #[test]
    fn shows_each_students_entries_of_the_last_twelve_months_oldest_first() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2024));
        let held_on = [
            date(2025, 12, 8),
            date(2025, 12, 9),
            date(2026, 6, 10),
            TODAY,
        ];
        for day in held_on {
            app.colour(1, day, Some(Green));
        }

        let overview = app.overview();

        assert_eq!(
            overview.period,
            Period {
                start: date(2025, 12, 9),
                end: TODAY,
            },
            "the same day a year before today, up to today"
        );
        let swatches: Vec<_> = held_on[1..]
            .iter()
            .map(|&day| swatch(day, Some(Green)))
            .collect();
        assert_eq!(
            overview.students[0].swatches, swatches,
            "not the entry a day before the period"
        );
        assert_eq!(overview.students[0].latest_on, Some(TODAY));
        assert!(!overview.any_former);
    }

    #[test]
    fn a_student_without_entries_in_the_last_twelve_months_still_has_their_latest_date() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2024));
        app.colour(1, date(2025, 6, 10), Some(Red));

        let student = &app.overview().students[0];

        assert!(student.swatches.is_empty());
        assert_eq!(student.latest_on, Some(date(2025, 6, 10)));
    }

    #[test]
    fn each_student_has_their_own_entries_also_those_without_a_colour() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Åse Bøgh", august(2025));
        app.colour(1, date(2026, 8, 12), Some(Yellow));
        app.save(
            1,
            date(2026, 10, 1),
            entry(None, "Ikke drøftet færdig.", &[]),
        );
        app.colour(2, date(2026, 10, 1), Some(Green));
        app.colour(2, TODAY, Some(Red));

        let overview = app.overview();

        assert_eq!(
            overview.students[0].swatches,
            [
                swatch(date(2026, 8, 12), Some(Yellow)),
                swatch(date(2026, 10, 1), None),
            ],
            "an entry without a colour has the empty swatch"
        );
        assert_eq!(overview.students[0].latest_on, Some(date(2026, 10, 1)));
        assert_eq!(
            overview.students[1].swatches,
            [
                swatch(date(2026, 10, 1), Some(Green)),
                swatch(TODAY, Some(Red)),
            ],
            "each student's own entries"
        );
        assert_eq!(overview.students[1].latest_on, Some(TODAY));
    }

    #[test]
    fn of_two_entries_on_one_date_the_one_stored_later_is_newer() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        // Only a file from before individual reviews can hold two.
        rusqlite::Connection::open(app.database_file())
            .unwrap()
            .execute_batch(
                "INSERT INTO entries (student_id, held_on, wellbeing_colour, wellbeing_text)
                     VALUES (1, '2026-12-09', 'green', ''), (1, '2026-12-09', 'red', '');",
            )
            .unwrap();

        let student = &app.overview().students[0];

        assert_eq!(
            student.swatches,
            [swatch(TODAY, Some(Green)), swatch(TODAY, Some(Red))]
        );
        assert_eq!(
            student.dropped.wellbeing,
            Some(ColourDrop {
                from: Green,
                to: Red,
            })
        );
    }

    #[test]
    fn marks_a_drop_as_soon_as_it_is_recorded() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Peter Jensen", august(2025));
        app.colour(1, date(2026, 8, 12), Some(Green));
        app.colour(2, date(2026, 8, 12), Some(Yellow));
        assert_eq!(app.overview().students[0].dropped.wellbeing, None);

        app.colour(1, TODAY, Some(Yellow));
        app.colour(2, TODAY, Some(Green));

        let overview = app.overview();
        assert_eq!(
            overview.students[0].dropped.wellbeing,
            Some(ColourDrop {
                from: Green,
                to: Yellow,
            })
        );
        assert_eq!(
            overview.students[1].dropped.wellbeing, None,
            "an improvement"
        );
    }

    #[test]
    fn a_drop_stays_through_entries_without_a_colour_from_before_the_period() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2024));
        app.colour(1, date(2025, 1, 10), Some(Green));
        app.colour(1, date(2025, 2, 10), Some(Red));
        for month in 3..=8 {
            app.save(
                1,
                date(2026, month, 10),
                entry(None, "Ikke drøftet færdig.", &[]),
            );
        }

        let overview = app.overview();

        assert_eq!(overview.students[0].swatches.len(), 6);
        assert!(
            overview.students[0]
                .swatches
                .iter()
                .all(|swatch| swatch.colours.wellbeing.is_none())
        );
        assert_eq!(
            overview.students[0].dropped.wellbeing,
            Some(ColourDrop {
                from: Green,
                to: Red,
            })
        );
    }

    #[test]
    fn each_scale_has_its_own_colours_and_drops() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.save(1, date(2026, 8, 12), coloured(Some(Green), Some(Green)));
        app.save(1, TODAY, coloured(Some(Green), Some(Red)));

        let student = &app.overview().students[0];

        assert_eq!(
            student.swatches.last().map(|swatch| swatch.colours),
            Some(ByScale {
                wellbeing: Some(Green),
                readiness: Some(Red),
            })
        );
        assert_eq!(student.dropped.wellbeing, None);
        assert_eq!(
            student.dropped.readiness,
            Some(ColourDrop {
                from: Green,
                to: Red,
            })
        );
    }

    /// An action point with its responsible staff.
    fn point(text: &str, staff: &[i64]) -> ActionPoint {
        ActionPoint {
            text: text.into(),
            staff: staff.to_vec(),
        }
    }

    /// An entry with only action points.
    fn with_points(points: &[ActionPoint]) -> Entry {
        Entry {
            action_points: points.to_vec(),
            ..entry(None, "", &[])
        }
    }

    #[test]
    fn each_student_has_the_staff_with_fokus_on_them() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Åse Bøgh", august(2025));
        app.add_staff("Karen Søgaard", "KASØ");
        app.add_staff("Bo Ravn", "BR");
        staff::set_focus(&app.state, 1, &[2, 1], NOW).unwrap();

        let overview = app.overview();

        let mut focus = overview.students[0].focus.clone();
        focus.sort_unstable();
        assert_eq!(focus, [1, 2]);
        assert!(overview.students[1].focus.is_empty(), "no one has Fokus");
    }

    #[test]
    fn each_student_has_the_action_points_of_their_latest_entry() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Åse Bøgh", august(2025));
        app.add_student("Peter Jensen", august(2025));
        app.add_student("Bo Berg", august(2025));
        app.add_staff("Karen Søgaard", "KASØ");
        app.add_staff("Bo Ravn", "BR");
        let august = date(2026, 8, 12);
        app.save(1, august, with_points(&[point("Fra sidst", &[1])]));
        let today = [
            point("Ring til forældre om fremmøde", &[1, 2]),
            point("Tal med Søren", &[]),
        ];
        app.save(1, TODAY, with_points(&today));
        app.save(2, august, with_points(&[point("Ring hjem", &[2])]));
        app.save(3, august, with_points(&[point("Fra sidst", &[1])]));
        app.save(3, TODAY, entry(Some(Green), "Trives.", &[]));

        let overview = app.overview();

        assert_eq!(
            overview.students[0].action_points, today,
            "today's entry, still being written, in the order typed"
        );
        assert_eq!(
            overview.students[1].action_points,
            [point("Ring hjem", &[2])],
            "an older latest entry"
        );
        assert!(
            overview.students[2].action_points.is_empty(),
            "the older entry's action points are not shown"
        );
        assert!(overview.students[3].action_points.is_empty(), "no entries");
    }

    #[test]
    fn a_deleted_staff_member_is_gone_and_the_action_points_stay() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_staff("Karen Søgaard", "KASØ");
        app.add_staff("Bo Ravn", "BR");
        staff::set_focus(&app.state, 1, &[1, 2], NOW).unwrap();
        app.save(1, TODAY, with_points(&[point("Ring hjem", &[1, 2])]));

        staff::delete(&app.state, 1, NOW).unwrap();

        let student = &app.overview().students[0];
        assert_eq!(student.focus, [2]);
        assert_eq!(student.action_points, [point("Ring hjem", &[2])]);
    }

    #[test]
    fn without_an_open_file_nothing_is_shown() {
        let dir = tempfile::tempdir().unwrap();
        let state = AppState::load(dir.path());

        assert_eq!(overview(&state, TODAY), Err(AppError::NoFileOpen));
    }

    #[test]
    fn the_interface_gets_the_shape_its_types_describe() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.colour(1, date(2026, 8, 12), Some(Green));
        app.add_student("Åse Bøgh", august(2026));
        app.add_staff("Karen Søgaard", "KASØ");
        app.save(
            1,
            TODAY,
            Entry {
                action_points: vec![point("Ring til mor", &[1])],
                ..coloured(Some(Red), Some(Green))
            },
        );
        staff::set_focus(&app.state, 1, &[1], NOW).unwrap();

        assert_eq!(
            serde_json::to_value(app.overview()).unwrap(),
            serde_json::json!({
                "students": [
                    {
                        "id": 1,
                        "name": "Mads Hansen",
                        "semester": 3,
                        "swatches": [
                            {
                                "heldOn": "2026-08-12",
                                "colours": { "wellbeing": "green", "readiness": null },
                            },
                            {
                                "heldOn": "2026-12-09",
                                "colours": { "wellbeing": "red", "readiness": "green" },
                            },
                        ],
                        "latestOn": "2026-12-09",
                        "dropped": {
                            "wellbeing": { "from": "green", "to": "red" },
                            "readiness": null,
                        },
                        "focus": [1],
                        "actionPoints": [{ "text": "Ring til mor", "staff": [1] }],
                    },
                    {
                        "id": 2,
                        "name": "Åse Bøgh",
                        "semester": 1,
                        "swatches": [],
                        "latestOn": null,
                        "dropped": { "wellbeing": null, "readiness": null },
                        "focus": [],
                        "actionPoints": [],
                    },
                ],
                "period": { "start": "2025-12-09", "end": "2026-12-09" },
                "anyFormer": false,
            })
        );
    }
}
