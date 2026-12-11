//! The overview (features/overview-and-history.md): every current student
//! with their colours in the most recent reviews, and a mark on those who
//! dropped. It carries both scales, so the interface switches between them
//! without reading again (features/trivsel-and-parathed.md). Drops are
//! worked out each time, never stored.

use chrono::NaiveDate;
use serde::Serialize;

use crate::domain::history::{self, ColourDrop};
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
    /// Over the overview's `dates`.
    pub strip: Strip,
    /// On each scale, their most recent colour is worse than the one
    /// before it (FR-022).
    pub dropped: ByScale<Option<ColourDrop>>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Overview {
    /// The dates of the most recent reviews, oldest first: one column each.
    pub dates: Vec<NaiveDate>,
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
        let recent = history::most_recent(&colours.reviews);
        let (current, former): (Vec<_>, Vec<_>) = database
            .students()?
            .into_iter()
            .partition(|student| students::is_current(student.archived_on));
        let students = current
            .into_iter()
            .map(|student| OverviewStudent {
                semester: semester_on(student.start, today),
                strip: colours.strip(student.id, recent),
                dropped: colours.colour_drops(student.id),
                id: student.id,
                name: student.name,
            })
            .collect();
        Ok(Overview {
            dates: recent.iter().map(|review| review.held_on).collect(),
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

        /// Gives the student a Trivsel colour.
        fn colour(&self, review: i64, student: i64, colour: Option<Colour>) {
            self.save(review, student, entry(colour, "", &[]));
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
        assert!(overview.dates.is_empty(), "no reviews yet");
        assert!(overview.students[0].strip.is_empty());
    }

    #[test]
    fn shows_the_six_most_recent_reviews_oldest_first() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        let held_on: Vec<_> = (1..=8).map(|month| date(2026, month, 10)).collect();
        for (id, &day) in (1..).zip(&held_on) {
            app.start(day);
            app.colour(id, 1, Some(Green));
        }

        let overview = app.overview();

        assert_eq!(overview.dates, held_on[2..]);
        let strip: Vec<_> = held_on[2..]
            .iter()
            .map(|&day| swatch(day, Some(Green)))
            .collect();
        assert_eq!(overview.students[0].strip, strip);
        assert!(!overview.any_former);
    }

    #[test]
    fn a_review_a_student_was_not_in_is_blank_and_one_without_a_colour_is_empty() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(date(2026, 8, 12));
        app.colour(1, 1, Some(Yellow));
        app.add_student("Åse Bøgh", august(2026));
        app.start(date(2026, 10, 1));
        app.save(2, 1, entry(None, "Ikke drøftet færdig.", &[]));
        app.start(TODAY);
        app.colour(3, 2, Some(Red));

        let overview = app.overview();

        assert_eq!(
            overview.students[0].strip,
            [
                swatch(date(2026, 8, 12), Some(Yellow)),
                swatch(date(2026, 10, 1), None),
                swatch(TODAY, None),
            ]
        );
        assert_eq!(
            overview.students[1].strip,
            [
                None,
                swatch(date(2026, 10, 1), None),
                swatch(TODAY, Some(Red)),
            ]
        );
    }

    #[test]
    fn marks_a_drop_as_soon_as_it_is_recorded() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Peter Jensen", august(2025));
        app.start(date(2026, 8, 12));
        app.colour(1, 1, Some(Green));
        app.colour(1, 2, Some(Yellow));
        app.start(TODAY);
        assert_eq!(app.overview().students[0].dropped.wellbeing, None);

        app.colour(2, 1, Some(Yellow));
        app.colour(2, 2, Some(Green));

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
    fn a_drop_stays_through_reviews_without_a_colour_beyond_the_columns() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.start(date(2026, 1, 10));
        app.colour(1, 1, Some(Green));
        app.start(date(2026, 2, 10));
        app.colour(2, 1, Some(Red));
        for month in 3..=8 {
            app.start(date(2026, month, 10));
        }

        let overview = app.overview();

        assert_eq!(overview.dates.len(), 6);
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
        app.start(date(2026, 8, 12));
        app.save(1, 1, coloured(Some(Green), Some(Green)));
        app.start(TODAY);
        app.save(2, 1, coloured(Some(Green), Some(Red)));

        let student = &app.overview().students[0];

        assert_eq!(
            student.strip[1].map(|swatch| swatch.colours),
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
        app.start(date(2026, 8, 12));
        app.colour(1, 1, Some(Green));
        app.add_student("Åse Bøgh", august(2026));
        app.start(TODAY);
        app.save(2, 1, coloured(Some(Red), Some(Green)));

        assert_eq!(
            serde_json::to_value(app.overview()).unwrap(),
            serde_json::json!({
                "dates": ["2026-08-12", "2026-12-09"],
                "students": [
                    {
                        "id": 1,
                        "name": "Mads Hansen",
                        "semester": 3,
                        "strip": [
                            {
                                "heldOn": "2026-08-12",
                                "colours": { "wellbeing": "green", "readiness": null },
                            },
                            {
                                "heldOn": "2026-12-09",
                                "colours": { "wellbeing": "red", "readiness": "green" },
                            },
                        ],
                        "dropped": {
                            "wellbeing": { "from": "green", "to": "red" },
                            "readiness": null,
                        },
                    },
                    {
                        "id": 2,
                        "name": "Åse Bøgh",
                        "semester": 1,
                        "strip": [
                            null,
                            {
                                "heldOn": "2026-12-09",
                                "colours": { "wellbeing": null, "readiness": null },
                            },
                        ],
                        "dropped": { "wellbeing": null, "readiness": null },
                    },
                ],
                "anyFormer": false,
            })
        );
    }
}
