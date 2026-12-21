//! The overview (features/overview-and-history.md): every current student
//! with their colours in their own most recent entries, the date of their
//! latest, and a mark on those who dropped (features/individual-reviews.md).
//! It carries both scales, so the interface switches between them without
//! reading again (features/trivsel-and-parathed.md). Drops are worked out
//! each time, never stored.

use chrono::NaiveDate;
use serde::Serialize;

use crate::domain::history::ColourDrop;
use crate::domain::reviews::ByScale;
use crate::domain::semester::semester_on;
use crate::domain::students;
use crate::error::AppError;
use crate::services::strips::{ColourHistory, Strip};
use crate::state::AppState;

/// A current student as the overview shows them.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OverviewStudent {
    pub id: i64,
    pub name: String,
    /// The semester today, or `None` before the student starts.
    pub semester: Option<u32>,
    /// Their own most recent entries, newest last.
    pub strip: Strip,
    /// The date of their latest entry; `None` without one.
    pub latest_on: Option<NaiveDate>,
    /// On each scale, their most recent colour is worse than the one
    /// before it (FR-022).
    pub dropped: ByScale<Option<ColourDrop>>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Overview {
    /// The current students, in the order they were added; the interface
    /// sorts names for display.
    pub students: Vec<OverviewStudent>,
    /// There are former students, whose histories open from the Elever
    /// list.
    pub any_former: bool,
}

pub fn overview(state: &AppState, today: NaiveDate) -> Result<Overview, AppError> {
    state.with_database(|database| {
        let colours = ColourHistory::read(database)?;
        let (current, former): (Vec<_>, Vec<_>) = database
            .students()?
            .into_iter()
            .partition(|student| students::is_current(student.archived_on));
        let students = current
            .into_iter()
            .map(|student| OverviewStudent {
                semester: semester_on(student.start, today),
                strip: colours.strip(student.id),
                latest_on: colours.latest_on(student.id),
                dropped: colours.colour_drops(student.id),
                id: student.id,
                name: student.name,
            })
            .collect();
        Ok(Overview {
            students,
            any_former: !former.is_empty(),
        })
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::reviews::Colour::{self, Green, Red, Yellow};
    use crate::domain::semester::test_terms::{august, january};
    use crate::services::strips::Swatch;
    use crate::services::students;
    use crate::services::test_support::{
        App, NOW, TODAY, app_with_new_file, coloured, date, entry,
    };

    impl App {
        fn overview(&self) -> Overview {
            overview(&self.state, TODAY).unwrap()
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
    fn swatch(held_on: NaiveDate, colour: Option<Colour>) -> Option<Swatch> {
        Some(Swatch {
            held_on,
            colours: ByScale {
                wellbeing: colour,
                readiness: None,
            },
        })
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
        assert_eq!(overview.students[0].strip, [None; 6], "no entries yet");
        assert_eq!(overview.students[0].latest_on, None);
    }

    #[test]
    fn shows_each_students_own_six_most_recent_entries_newest_last() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        let held_on: Vec<_> = (1..=8).map(|month| date(2026, month, 10)).collect();
        for &day in &held_on {
            app.colour(1, day, Some(Green));
        }

        let overview = app.overview();

        let strip: Vec<_> = held_on[2..]
            .iter()
            .map(|&day| swatch(day, Some(Green)))
            .collect();
        assert_eq!(overview.students[0].strip, strip);
        assert_eq!(overview.students[0].latest_on, Some(date(2026, 8, 10)));
        assert!(!overview.any_former);
    }

    #[test]
    fn a_student_with_fewer_entries_has_blank_places_first() {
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
            overview.students[0].strip,
            [
                None,
                None,
                None,
                None,
                swatch(date(2026, 8, 12), Some(Yellow)),
                swatch(date(2026, 10, 1), None),
            ],
            "an entry without a colour has the empty swatch"
        );
        assert_eq!(overview.students[0].latest_on, Some(date(2026, 10, 1)));
        assert_eq!(
            overview.students[1].strip,
            [
                None,
                None,
                None,
                None,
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

        assert_eq!(student.strip[5], swatch(TODAY, Some(Red)));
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
    fn a_drop_stays_through_entries_without_a_colour_beyond_the_six_places() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.colour(1, date(2026, 1, 10), Some(Green));
        app.colour(1, date(2026, 2, 10), Some(Red));
        for month in 3..=8 {
            app.save(
                1,
                date(2026, month, 10),
                entry(None, "Ikke drøftet færdig.", &[]),
            );
        }

        let overview = app.overview();

        assert!(
            overview.students[0]
                .strip
                .iter()
                .all(|place| { place.is_some_and(|swatch| swatch.colours.wellbeing.is_none()) })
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
            student.strip[5].map(|swatch| swatch.colours),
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
        app.save(1, TODAY, coloured(Some(Red), Some(Green)));

        let blank = serde_json::Value::Null;
        assert_eq!(
            serde_json::to_value(app.overview()).unwrap(),
            serde_json::json!({
                "students": [
                    {
                        "id": 1,
                        "name": "Mads Hansen",
                        "semester": 3,
                        "strip": [
                            blank, blank, blank, blank,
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
                    },
                    {
                        "id": 2,
                        "name": "Åse Bøgh",
                        "semester": 1,
                        "strip": [blank, blank, blank, blank, blank, blank],
                        "latestOn": null,
                        "dropped": { "wellbeing": null, "readiness": null },
                    },
                ],
                "anyFormer": false,
            })
        );
    }
}
