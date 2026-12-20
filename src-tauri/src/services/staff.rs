//! The staff list (features/staff.md): adding staff, changing their names
//! and initials, and giving them a photo. Each write answers with the
//! whole list.

use std::collections::HashMap;
use std::path::Path;

use base64::Engine;
use base64::engine::general_purpose::STANDARD as BASE64;
use chrono::{NaiveDate, NaiveDateTime};
use serde::{Deserialize, Serialize};

use crate::domain::staff::{
    self, FocusTie, InitialsProblem, MAX_INITIALS, MAX_PICTURE_MEGABYTES, MIN_INITIALS,
    Responsibility,
};
use crate::domain::students::{self, MAX_NAME_CHARS, NameProblem};
use crate::error::AppError;
use crate::services::backup;
use crate::state::AppState;
use crate::storage::database::Database;
use crate::storage::photos::{self, UnusablePicture};
use crate::storage::staff::StaffRecord;

/// A staff member as the interface shows them.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StaffMember {
    pub id: i64,
    pub name: String,
    /// In capitals.
    pub initials: String,
    /// The photo as a base64 JPEG for a `data:` URL, or `None`.
    pub photo: Option<String>,
}

/// A new staff member, or the changes to one, as typed in the form.
#[derive(Debug, Clone, Deserialize)]
pub struct StaffInput {
    pub name: String,
    pub initials: String,
}

/// The result of saving the form. Only `Saved` changed the file.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(
    tag = "outcome",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum StaffSaveOutcome {
    Saved {
        /// Every staff member, in the order they were added; the interface
        /// sorts names for display.
        staff: Vec<StaffMember>,
    },
    InvalidName {
        problem: NameProblem,
        /// The longest name allowed, for the message about a long name.
        max_chars: usize,
    },
    InvalidInitials {
        problem: InitialsProblem,
        /// How many letters initials can have, for the message.
        min_letters: usize,
        max_letters: usize,
    },
    /// Another staff member has the initials, ignoring case. Unlike a
    /// student's name, they cannot be saved anyway.
    SameInitials { other: StaffMember },
}

/// The result of choosing a picture for a staff member. Only `Saved`
/// changed the file.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(
    tag = "outcome",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum PhotoOutcome {
    Saved {
        staff: Vec<StaffMember>,
    },
    /// The picture is not a JPEG or PNG the core can read, or it is too
    /// large; the staff member keeps the photo they had.
    Unusable {
        /// The largest picture file allowed, for the message.
        max_megabytes: u64,
    },
}

/// A student a staff member is tied to, as the deletion warning names
/// them.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TiedStudent {
    pub id: i64,
    pub name: String,
}

/// An action point a staff member is responsible for, with the student's
/// name it is listed after.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TiedActionPoint {
    pub student_id: i64,
    pub student_name: String,
    pub text: String,
}

/// What deleting a staff member takes away, worked out by the domain's
/// rule (FR-051). The lists are in the order of the students' IDs; the
/// interface sorts names for display.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StaffDeletionWarning {
    /// The current students they have Fokus on.
    pub focus: Vec<TiedStudent>,
    /// The date of the latest review, which the list of its action points
    /// names; `None` before the first review.
    pub latest_held_on: Option<NaiveDate>,
    /// The action points of current students in the latest review that
    /// they are responsible for.
    pub latest_action_points: Vec<TiedActionPoint>,
    /// How many other action points lose their name.
    pub other_action_points: usize,
    /// They have Fokus on a current student or are responsible for any
    /// action point; otherwise the question is a plain one.
    pub ties_anyone: bool,
}

/// Every staff member, in the order they were added.
pub fn list(state: &AppState) -> Result<Vec<StaffMember>, AppError> {
    state.with_database(list_in)
}

pub fn add(
    state: &AppState,
    input: &StaffInput,
    now: NaiveDateTime,
) -> Result<StaffSaveOutcome, AppError> {
    backup::change_file(state, now, |database| {
        let (name, initials) = match checked(database, input, None)? {
            Ok(checked) => checked,
            Err(refused) => return Ok(refused),
        };
        database.insert_staff(name, &initials)?;
        Ok(StaffSaveOutcome::Saved {
            staff: list_in(database)?,
        })
    })
}

/// Changes a staff member's name and initials. Keeping their own initials
/// is no clash.
pub fn update(
    state: &AppState,
    id: i64,
    input: &StaffInput,
    now: NaiveDateTime,
) -> Result<StaffSaveOutcome, AppError> {
    backup::change_file(state, now, |database| {
        let (name, initials) = match checked(database, input, Some(id))? {
            Ok(checked) => checked,
            Err(refused) => return Ok(refused),
        };
        database.update_staff(id, name, &initials)?;
        Ok(StaffSaveOutcome::Saved {
            staff: list_in(database)?,
        })
    })
}

/// Makes a photo from the picture file at `path` and gives it to the staff
/// member, in place of any they had. The picture is read and shrunk before
/// the file is touched, so a large picture does not hold up other changes.
pub fn set_photo(
    state: &AppState,
    id: i64,
    path: &Path,
    now: NaiveDateTime,
) -> Result<PhotoOutcome, AppError> {
    let Ok(photo) = photos::read_photo(path).map_err(|UnusablePicture| ()) else {
        return Ok(PhotoOutcome::Unusable {
            max_megabytes: MAX_PICTURE_MEGABYTES,
        });
    };
    backup::change_file(state, now, |database| {
        database.set_staff_photo(id, Some(&photo))?;
        Ok(PhotoOutcome::Saved {
            staff: list_in(database)?,
        })
    })
}

/// Takes a staff member's photo away; their chip shows the placeholder.
pub fn remove_photo(
    state: &AppState,
    id: i64,
    now: NaiveDateTime,
) -> Result<Vec<StaffMember>, AppError> {
    backup::change_file(state, now, |database| {
        database.set_staff_photo(id, None)?;
        list_in(database)
    })
}

/// What deleting the staff member would take away, from one read.
pub fn deletion_warning(state: &AppState, id: i64) -> Result<StaffDeletionWarning, AppError> {
    state.with_database(|database| {
        if !database.staff()?.iter().any(|record| record.id == id) {
            return Err(AppError::StaffNotFound);
        }
        let (focus, responsibilities) = database.staff_ties(id)?;
        let latest = database.reviews()?.last().copied();
        let warning = staff::deletion_warning(
            focus
                .into_iter()
                .map(|tie| FocusTie {
                    current: students::is_current(tie.archived_on),
                    student_id: tie.student_id,
                    student_name: tie.student_name,
                })
                .collect(),
            responsibilities
                .into_iter()
                .map(|tie| Responsibility {
                    current: students::is_current(tie.archived_on),
                    review_id: tie.review_id,
                    student_id: tie.student_id,
                    student_name: tie.student_name,
                    text: tie.text,
                })
                .collect(),
            latest.map(|review| review.id),
        );
        let ties_anyone = warning.ties_anyone();
        Ok(StaffDeletionWarning {
            ties_anyone,
            focus: warning
                .focus
                .into_iter()
                .map(|tie| TiedStudent {
                    id: tie.student_id,
                    name: tie.student_name,
                })
                .collect(),
            latest_held_on: latest.map(|review| review.held_on),
            latest_action_points: warning
                .latest_action_points
                .into_iter()
                .map(|tie| TiedActionPoint {
                    student_id: tie.student_id,
                    student_name: tie.student_name,
                    text: tie.text,
                })
                .collect(),
            other_action_points: warning.other_action_points,
        })
    })
}

/// Deletes a staff member with their Fokus and responsibilities, in one
/// transaction; the students and action points stay (FR-051).
pub fn delete(state: &AppState, id: i64, now: NaiveDateTime) -> Result<Vec<StaffMember>, AppError> {
    backup::change_file(state, now, |database| {
        database.delete_staff(id)?;
        list_in(database)
    })
}

/// Makes `staff_ids` the student's Fokus, in place of what they had
/// (features/staff.md). Each staff member counts once. One who no longer
/// exists is left out, as from an entry's action points: a failed save is
/// sent again with what was ticked, which can name a staff member deleted
/// since, and refusing it would keep the save failing for good. What was
/// ticked lives in the interface, so the answer carries nothing back.
pub fn set_focus(
    state: &AppState,
    student_id: i64,
    staff_ids: &[i64],
    now: NaiveDateTime,
) -> Result<(), AppError> {
    let mut chosen = staff::each_once(staff_ids);
    backup::change_file(state, now, |database| {
        database.student(student_id)?;
        let known = database.staff_ids()?;
        chosen.retain(|id| known.contains(id));
        database.set_focus(student_id, &chosen)
    })
}

/// Each student's Fokus, by student ID; a student without Fokus is left
/// out.
pub fn focus_by_student(database: &Database) -> Result<HashMap<i64, Vec<i64>>, AppError> {
    let mut focus: HashMap<i64, Vec<i64>> = HashMap::new();
    for (student_id, staff_id) in database.focus()? {
        focus.entry(student_id).or_default().push(staff_id);
    }
    Ok(focus)
}

/// The name and initials to store, or why they cannot be: the name is
/// checked first, then the initials, then whether a staff member other
/// than `except` has them.
fn checked<'a>(
    database: &Database,
    input: &'a StaffInput,
    except: Option<i64>,
) -> Result<Result<(&'a str, String), StaffSaveOutcome>, AppError> {
    let name = match staff::clean_name(&input.name) {
        Ok(name) => name,
        Err(problem) => {
            return Ok(Err(StaffSaveOutcome::InvalidName {
                problem,
                max_chars: MAX_NAME_CHARS,
            }));
        }
    };
    let initials = match staff::clean_initials(&input.initials) {
        Ok(initials) => initials,
        Err(problem) => {
            return Ok(Err(StaffSaveOutcome::InvalidInitials {
                problem,
                min_letters: MIN_INITIALS,
                max_letters: MAX_INITIALS,
            }));
        }
    };
    let other = database.staff()?.into_iter().find(|record| {
        Some(record.id) != except && staff::same_initials(&record.initials, &initials)
    });
    Ok(match other {
        Some(record) => Err(StaffSaveOutcome::SameInitials {
            other: StaffMember::from(record),
        }),
        None => Ok((name, initials)),
    })
}

fn list_in(database: &Database) -> Result<Vec<StaffMember>, AppError> {
    Ok(database
        .staff()?
        .into_iter()
        .map(StaffMember::from)
        .collect())
}

impl From<StaffRecord> for StaffMember {
    fn from(record: StaffRecord) -> Self {
        Self {
            id: record.id,
            name: record.name,
            initials: record.initials,
            photo: record.photo.map(|jpeg| BASE64.encode(jpeg)),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::reviews::{ActionPoint, Entry};
    use crate::domain::semester::test_terms::august;
    use crate::services::test_support::{App, FailingWrites, NOW, TODAY, app_with_new_file, date};
    use crate::services::{history, reviews, students};
    use crate::storage::photos::test_pictures::{BLUE, RED, picture, png};
    use crate::test_log;

    fn input(name: &str, initials: &str) -> StaffInput {
        StaffInput {
            name: name.into(),
            initials: initials.into(),
        }
    }

    fn member(id: i64, name: &str, initials: &str) -> StaffMember {
        StaffMember {
            id,
            name: name.into(),
            initials: initials.into(),
            photo: None,
        }
    }

    impl App {
        fn add_staff_member(&self, name: &str, initials: &str) -> StaffSaveOutcome {
            add(&self.state, &input(name, initials), NOW).unwrap()
        }

        fn staff(&self) -> Vec<StaffMember> {
            list(&self.state).unwrap()
        }
    }

    fn saved(outcome: StaffSaveOutcome) -> Vec<StaffMember> {
        match outcome {
            StaffSaveOutcome::Saved { staff } => staff,
            other => panic!("expected the staff member to be saved, got {other:?}"),
        }
    }

    fn invalid_initials(problem: InitialsProblem) -> StaffSaveOutcome {
        StaffSaveOutcome::InvalidInitials {
            problem,
            min_letters: 2,
            max_letters: 4,
        }
    }

    #[test]
    fn a_new_file_has_no_staff() {
        assert!(app_with_new_file().staff().is_empty());
    }

    #[test]
    fn an_added_staff_member_is_listed_with_initials_in_capitals() {
        let app = app_with_new_file();

        let staff = saved(app.add_staff_member("  Karen Søgaard ", " kasø "));

        assert_eq!(staff, [member(1, "Karen Søgaard", "KASØ")]);
        assert_eq!(app.staff(), staff);
    }

    #[test]
    fn refuses_a_missing_or_too_long_name_and_saves_nothing() {
        let app = app_with_new_file();
        let invalid_name = |problem| StaffSaveOutcome::InvalidName {
            problem,
            max_chars: 100,
        };

        assert_eq!(
            app.add_staff_member(" ", "KASØ"),
            invalid_name(NameProblem::Missing)
        );
        assert_eq!(
            app.add_staff_member(&"ø".repeat(101), "KASØ"),
            invalid_name(NameProblem::TooLong)
        );
        assert!(app.staff().is_empty());
    }

    #[test]
    fn refuses_initials_that_are_not_two_to_four_letters() {
        let app = app_with_new_file();

        assert_eq!(
            app.add_staff_member("Karen Søgaard", ""),
            invalid_initials(InitialsProblem::Missing)
        );
        for typed in ["K", "KASØR", "K1", "K S"] {
            assert_eq!(
                app.add_staff_member("Karen Søgaard", typed),
                invalid_initials(InitialsProblem::Invalid),
                "{typed}"
            );
        }
        assert!(app.staff().is_empty());
    }

    #[test]
    fn refuses_initials_another_staff_member_has_whatever_the_case() {
        let app = app_with_new_file();
        app.add_staff_member("Karen Søgaard", "KASØ");

        assert_eq!(
            app.add_staff_member("Kasper Søndergaard", "kasø"),
            StaffSaveOutcome::SameInitials {
                other: member(1, "Karen Søgaard", "KASØ"),
            }
        );
        assert_eq!(app.staff().len(), 1);
    }

    #[test]
    fn two_staff_members_can_share_a_name() {
        let app = app_with_new_file();
        app.add_staff_member("Karen Søgaard", "KASØ");

        let staff = saved(app.add_staff_member("Karen Søgaard", "KS"));

        assert_eq!(staff.len(), 2);
    }

    #[test]
    fn a_change_renames_and_keeping_ones_own_initials_is_no_clash() {
        let app = app_with_new_file();
        app.add_staff_member("Karen Søgaard", "KASØ");
        app.add_staff_member("Bo Berg", "BB");

        let staff =
            saved(update(&app.state, 1, &input("Karen Søgaard-Møller", "kasø"), NOW).unwrap());

        assert_eq!(staff[0], member(1, "Karen Søgaard-Møller", "KASØ"));
        assert_eq!(
            update(&app.state, 2, &input("Bo Berg", "KASØ"), NOW).unwrap(),
            StaffSaveOutcome::SameInitials {
                other: member(1, "Karen Søgaard-Møller", "KASØ"),
            }
        );
        assert_eq!(
            update(&app.state, 2, &input("", "BB"), NOW).unwrap(),
            StaffSaveOutcome::InvalidName {
                problem: NameProblem::Missing,
                max_chars: 100,
            }
        );
        assert_eq!(app.staff()[1], member(2, "Bo Berg", "BB"));
    }

    #[test]
    fn changing_a_staff_member_that_does_not_exist_is_reported() {
        let app = app_with_new_file();

        assert_eq!(
            update(&app.state, 7, &input("Bo Berg", "BB"), NOW),
            Err(AppError::StaffNotFound)
        );
    }

    /// The photo sent for staff member `id`, as JPEG bytes.
    fn photo_of(staff: &[StaffMember], id: i64) -> Option<Vec<u8>> {
        let member = staff.iter().find(|member| member.id == id).unwrap();
        member
            .photo
            .as_ref()
            .map(|photo| BASE64.decode(photo).unwrap())
    }

    fn saved_photo(outcome: PhotoOutcome) -> Vec<StaffMember> {
        match outcome {
            PhotoOutcome::Saved { staff } => staff,
            PhotoOutcome::Unusable { .. } => panic!("expected the photo to be saved"),
        }
    }

    #[test]
    fn a_picture_becomes_the_staff_members_photo_and_can_be_taken_away() {
        let app = app_with_new_file();
        app.add_staff_member("Karen Søgaard", "KASØ");
        app.add_staff_member("Bo Berg", "BB");
        let red = png(app.dir.path(), "rød.png", &picture(300, 200, |_, _| RED));
        let blue = png(app.dir.path(), "blå.png", &picture(64, 64, |_, _| BLUE));

        let staff = saved_photo(set_photo(&app.state, 1, &red, NOW).unwrap());
        let first = photo_of(&staff, 1).expect("a photo");
        assert_eq!(&first[..3], [0xFF, 0xD8, 0xFF], "a JPEG");
        assert_eq!(photo_of(&staff, 2), None);
        assert_eq!(app.staff(), staff, "the list is read with the photo");

        let staff = saved_photo(set_photo(&app.state, 1, &blue, NOW).unwrap());
        assert_ne!(photo_of(&staff, 1), Some(first), "the new photo");

        let staff = remove_photo(&app.state, 1, NOW).unwrap();
        assert_eq!(photo_of(&staff, 1), None);
    }

    #[test]
    fn an_unusable_picture_changes_nothing() {
        let app = app_with_new_file();
        app.add_staff_member("Karen Søgaard", "KASØ");
        let red = png(app.dir.path(), "rød.png", &picture(64, 64, |_, _| RED));
        saved_photo(set_photo(&app.state, 1, &red, NOW).unwrap());
        let before = app.staff();
        let text = app.dir.path().join("noter.png");
        std::fs::write(&text, "ikke et billede").unwrap();

        assert_eq!(
            set_photo(&app.state, 1, &text, NOW).unwrap(),
            PhotoOutcome::Unusable { max_megabytes: 20 }
        );
        assert_eq!(app.staff(), before, "the photo they had is kept");
    }

    #[test]
    fn a_failed_photo_store_is_reported_and_keeps_the_photo() {
        let app = app_with_new_file();
        app.add_staff_member("Karen Søgaard", "KASØ");
        let red = png(app.dir.path(), "rød.png", &picture(64, 64, |_, _| RED));
        saved_photo(set_photo(&app.state, 1, &red, NOW).unwrap());
        let before = app.staff();
        let blue = png(app.dir.path(), "blå.png", &picture(64, 64, |_, _| BLUE));

        let failing = FailingWrites::start(app.dir.path(), &["staff"]);
        let stored = set_photo(&app.state, 1, &blue, NOW);
        let removed = remove_photo(&app.state, 1, NOW);
        drop(failing);

        assert_eq!(stored, Err(AppError::CannotWrite));
        assert_eq!(removed, Err(AppError::CannotWrite));
        assert_eq!(app.staff(), before);
    }

    #[test]
    fn a_photo_for_a_staff_member_that_does_not_exist_is_reported() {
        let app = app_with_new_file();
        let red = png(app.dir.path(), "rød.png", &picture(64, 64, |_, _| RED));

        assert_eq!(
            set_photo(&app.state, 7, &red, NOW),
            Err(AppError::StaffNotFound)
        );
        assert_eq!(
            remove_photo(&app.state, 7, NOW),
            Err(AppError::StaffNotFound)
        );
    }

    /// The Fokus of each student in the student list, by student ID.
    fn focus_in_list(app: &App) -> Vec<(i64, Vec<i64>)> {
        let list = students::list(&app.state, TODAY).unwrap();
        list.current
            .into_iter()
            .chain(list.former)
            .map(|student| (student.id, student.focus))
            .collect()
    }

    /// Two students and three staff members.
    fn app_with_students_and_staff() -> App {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        app.add_student("Åse Bøgh", august(2025));
        app.add_staff_member("Karen Søgaard", "KASØ");
        app.add_staff_member("Bo Berg", "BB");
        app.add_staff_member("Lene Dahl", "LD");
        app
    }

    #[test]
    fn a_students_fokus_is_what_was_last_chosen() {
        let app = app_with_students_and_staff();

        set_focus(&app.state, 1, &[3, 1, 3], NOW).unwrap();
        assert_eq!(
            focus_in_list(&app),
            [(1, vec![1, 3]), (2, vec![])],
            "each staff member once"
        );

        set_focus(&app.state, 1, &[2], NOW).unwrap();
        set_focus(&app.state, 2, &[2], NOW).unwrap();
        assert_eq!(focus_in_list(&app), [(1, vec![2]), (2, vec![2])]);

        set_focus(&app.state, 1, &[], NOW).unwrap();
        assert_eq!(focus_in_list(&app), [(1, vec![]), (2, vec![2])]);
    }

    #[test]
    fn a_former_student_keeps_their_fokus_and_it_can_still_change() {
        let app = app_with_students_and_staff();
        set_focus(&app.state, 1, &[1], NOW).unwrap();

        students::archive(&app.state, 1, NOW).unwrap();
        assert_eq!(focus_in_list(&app)[1], (1, vec![1]), "listed as former");

        set_focus(&app.state, 1, &[1, 2], NOW).unwrap();
        assert_eq!(focus_in_list(&app)[1], (1, vec![1, 2]));
    }

    #[test]
    fn fokus_shows_in_a_history_and_on_the_review_screen() {
        let app = app_with_students_and_staff();
        app.start(TODAY);

        set_focus(&app.state, 2, &[2, 1], NOW).unwrap();

        assert_eq!(
            history::history(&app.state, 2, TODAY)
                .unwrap()
                .student
                .focus,
            [1, 2]
        );
        let page = reviews::page(&app.state, TODAY).unwrap();
        let focus: Vec<_> = page
            .latest
            .unwrap()
            .entries
            .into_iter()
            .map(|entries| (entries.student_id, entries.focus))
            .collect();
        assert_eq!(focus, [(1, vec![]), (2, vec![1, 2])]);
    }

    #[test]
    fn fokus_for_a_student_that_does_not_exist_is_refused() {
        let app = app_with_students_and_staff();
        set_focus(&app.state, 1, &[1], NOW).unwrap();

        assert_eq!(
            set_focus(&app.state, 7, &[1], NOW),
            Err(AppError::StudentNotFound)
        );
        assert_eq!(focus_in_list(&app)[0], (1, vec![1]), "unchanged");
    }

    /// A failed Fokus save is sent again with what was ticked, which can
    /// name a staff member deleted since; refusing it would keep the save
    /// failing.
    #[test]
    fn a_staff_member_who_no_longer_exists_is_left_out_of_fokus() {
        let app = app_with_students_and_staff();
        delete(&app.state, 2, NOW).unwrap();

        set_focus(&app.state, 1, &[1, 2, 9], NOW).unwrap();

        assert_eq!(focus_in_list(&app)[0], (1, vec![1]));
    }

    #[test]
    fn a_failed_fokus_save_is_reported_and_changes_nothing() {
        let app = app_with_students_and_staff();
        set_focus(&app.state, 1, &[1], NOW).unwrap();

        let failing = FailingWrites::start(app.dir.path(), &["focus"]);
        let result = set_focus(&app.state, 1, &[2, 3], NOW);
        drop(failing);

        assert_eq!(result, Err(AppError::CannotWrite));
        assert_eq!(focus_in_list(&app)[0], (1, vec![1]));
    }

    /// Mads and Åse take part in two reviews; Laura took part in the first
    /// and is a former student now. Karen (1) has Fokus on Mads and Laura
    /// and is responsible for action points in both reviews; Bo (2) has
    /// nothing.
    fn app_with_ties() -> App {
        let app = app_with_students_and_staff();
        app.add_student("Laura Due", august(2024));
        let karen_on = |point: &str| ActionPoint {
            text: point.into(),
            staff: vec![1],
        };
        app.start(date(2026, 8, 12));
        app.save(
            1,
            3,
            Entry {
                action_points: vec![karen_on("Fra sidst")],
                ..Entry::default()
            },
        );
        app.start(TODAY);
        app.save(
            2,
            1,
            Entry {
                action_points: vec![karen_on("Ring til mor"), ActionPoint::new("Følg op")],
                ..Entry::default()
            },
        );
        app.save(
            2,
            2,
            Entry {
                action_points: vec![ActionPoint {
                    text: "Tal med UU".into(),
                    staff: vec![1, 2],
                }],
                ..Entry::default()
            },
        );
        set_focus(&app.state, 1, &[1], NOW).unwrap();
        set_focus(&app.state, 3, &[1], NOW).unwrap();
        students::archive(&app.state, 3, NOW).unwrap();
        app
    }

    #[test]
    fn the_deletion_warning_names_what_the_staff_member_is_tied_to() {
        let app = app_with_ties();

        let warning = deletion_warning(&app.state, 1).unwrap();

        assert_eq!(
            warning,
            StaffDeletionWarning {
                focus: vec![TiedStudent {
                    id: 1,
                    name: "Mads Hansen".into(),
                }],
                latest_held_on: Some(TODAY),
                latest_action_points: vec![
                    TiedActionPoint {
                        student_id: 1,
                        student_name: "Mads Hansen".into(),
                        text: "Ring til mor".into(),
                    },
                    TiedActionPoint {
                        student_id: 2,
                        student_name: "Åse Bøgh".into(),
                        text: "Tal med UU".into(),
                    },
                ],
                other_action_points: 1,
                ties_anyone: true,
            }
        );
        let plain = deletion_warning(&app.state, 3).unwrap();
        assert!(plain.focus.is_empty() && plain.latest_action_points.is_empty());
        assert_eq!(plain.other_action_points, 0);
        assert!(!plain.ties_anyone);
        assert_eq!(
            deletion_warning(&app.state, 9),
            Err(AppError::StaffNotFound)
        );
    }

    #[test]
    fn deleting_a_staff_member_takes_them_from_every_student_and_action_point() {
        let app = app_with_ties();

        let staff = delete(&app.state, 1, NOW).unwrap();

        assert_eq!(
            staff,
            [member(2, "Bo Berg", "BB"), member(3, "Lene Dahl", "LD")]
        );
        assert_eq!(app.staff(), staff);
        assert!(
            focus_in_list(&app)
                .iter()
                .all(|(_, focus)| focus.is_empty())
        );
        let page = reviews::page(&app.state, TODAY).unwrap().latest.unwrap();
        let points: Vec<_> = page
            .entries
            .iter()
            .filter_map(|entries| entries.entry.as_ref())
            .flat_map(|entry| entry.action_points.clone())
            .collect();
        assert_eq!(
            points,
            [
                ActionPoint::new("Ring til mor"),
                ActionPoint::new("Følg op"),
                ActionPoint {
                    text: "Tal med UU".into(),
                    staff: vec![2],
                },
            ],
            "the action points stay"
        );
        let earlier = history::history(&app.state, 3, TODAY).unwrap();
        assert_eq!(
            earlier.reviews[0].entry.as_ref().unwrap().action_points,
            [ActionPoint::new("Fra sidst")],
            "also in earlier reviews and for former students"
        );
        assert_eq!(delete(&app.state, 1, NOW), Err(AppError::StaffNotFound));
    }

    #[test]
    fn a_failed_deletion_leaves_everything_as_it_was() {
        let app = app_with_ties();
        let before = (
            app.staff(),
            focus_in_list(&app),
            deletion_warning(&app.state, 1),
        );

        let failing = FailingWrites::start(app.dir.path(), &["focus"]);
        let result = delete(&app.state, 1, NOW);
        drop(failing);

        assert_eq!(result, Err(AppError::CannotWrite));
        assert_eq!(
            (
                app.staff(),
                focus_in_list(&app),
                deletion_warning(&app.state, 1)
            ),
            before
        );
    }

    #[test]
    fn the_deletion_warning_reaches_the_interface_in_the_shape_its_types_describe() {
        let app = app_with_ties();

        assert_eq!(
            json(deletion_warning(&app.state, 1).unwrap()),
            serde_json::json!({
                "focus": [{ "id": 1, "name": "Mads Hansen" }],
                "latestHeldOn": "2026-12-09",
                "latestActionPoints": [
                    { "studentId": 1, "studentName": "Mads Hansen", "text": "Ring til mor" },
                    { "studentId": 2, "studentName": "Åse Bøgh", "text": "Tal med UU" },
                ],
                "otherActionPoints": 1,
                "tiesAnyone": true,
            })
        );
    }

    #[test]
    fn without_an_open_file_nothing_is_listed_or_saved() {
        let dir = tempfile::tempdir().unwrap();
        let state = AppState::load(dir.path());

        assert_eq!(list(&state), Err(AppError::NoFileOpen));
        assert_eq!(
            add(&state, &input("Bo Berg", "BB"), NOW),
            Err(AppError::NoFileOpen)
        );
    }

    #[test]
    fn a_failed_save_is_reported_and_changes_nothing() {
        let app = app_with_new_file();
        app.add_staff_member("Karen Søgaard", "KASØ");

        let failing = FailingWrites::start(app.dir.path(), &["staff"]);
        let added = add(&app.state, &input("Bo Berg", "BB"), NOW);
        let changed = update(&app.state, 1, &input("Karen", "KS"), NOW);
        drop(failing);

        assert_eq!(added, Err(AppError::CannotWrite));
        assert_eq!(changed, Err(AppError::CannotWrite));
        assert_eq!(app.staff(), [member(1, "Karen Søgaard", "KASØ")]);
    }

    fn json(value: impl Serialize) -> serde_json::Value {
        serde_json::to_value(value).unwrap()
    }

    /// The JSON the interface reads, as typed in src/api/types.ts.
    #[test]
    fn the_interface_gets_the_shape_its_types_describe() {
        let app = app_with_new_file();

        assert_eq!(
            json(app.add_staff_member("Karen Søgaard", "KASØ")),
            serde_json::json!({
                "outcome": "saved",
                "staff": [{ "id": 1, "name": "Karen Søgaard", "initials": "KASØ", "photo": null }],
            })
        );
        assert_eq!(
            json(app.add_staff_member("", "BB")),
            serde_json::json!({ "outcome": "invalidName", "problem": "missing", "maxChars": 100 })
        );
        assert_eq!(
            json(app.add_staff_member("Bo Berg", "B")),
            serde_json::json!({
                "outcome": "invalidInitials",
                "problem": "invalid",
                "minLetters": 2,
                "maxLetters": 4,
            })
        );
        assert_eq!(
            json(app.add_staff_member("Kasper", "kasø")),
            serde_json::json!({
                "outcome": "sameInitials",
                "other": { "id": 1, "name": "Karen Søgaard", "initials": "KASØ", "photo": null },
            })
        );

        assert_eq!(
            json(PhotoOutcome::Unusable { max_megabytes: 20 }),
            serde_json::json!({ "outcome": "unusable", "maxMegabytes": 20 })
        );
        assert_eq!(
            json(PhotoOutcome::Saved {
                staff: vec![StaffMember {
                    photo: Some("/9j/".into()),
                    ..member(1, "Karen Søgaard", "KASØ")
                }],
            }),
            serde_json::json!({
                "outcome": "saved",
                "staff": [{ "id": 1, "name": "Karen Søgaard", "initials": "KASØ", "photo": "/9j/" }],
            })
        );

        let typed: StaffInput =
            serde_json::from_value(serde_json::json!({ "name": "Bo Berg", "initials": "bb" }))
                .unwrap();
        assert_eq!(
            (typed.name.as_str(), typed.initials.as_str()),
            ("Bo Berg", "bb")
        );
    }

    #[test]
    fn no_staff_name_or_initials_reach_the_log() {
        test_log::capture();
        let app = app_with_new_file();

        app.add_staff_member("Zebulon Ærøskøbing", "ZEÆR");
        update(
            &app.state,
            1,
            &input("Zebulon Ærøskøbing-Ølgod", "ZEÆØ"),
            NOW,
        )
        .unwrap();
        // Picture files are often named after the person.
        let named = png(
            app.dir.path(),
            "Zebulon Ærøskøbing.png",
            &picture(64, 64, |_, _| RED),
        );
        let unusable = app.dir.path().join("Zebulon Ærøskøbing.jpg");
        std::fs::write(&unusable, "ikke et billede").unwrap();
        set_photo(&app.state, 1, &named, NOW).unwrap();
        set_photo(&app.state, 1, &unusable, NOW).unwrap();
        set_photo(
            &app.state,
            1,
            &app.dir.path().join("Zebulon mangler.png"),
            NOW,
        )
        .unwrap();
        remove_photo(&app.state, 1, NOW).unwrap();
        deletion_warning(&app.state, 1).unwrap();
        {
            let _failing = FailingWrites::start(app.dir.path(), &["staff"]);
            add(&app.state, &input("Zebulon Ærøskøbing", "ZÆRØ"), NOW).unwrap_err();
            update(&app.state, 1, &input("Zebulon Ærøskøbing", "ZÆRØ"), NOW).unwrap_err();
            set_photo(&app.state, 1, &named, NOW).unwrap_err();
            delete(&app.state, 1, NOW).unwrap_err();
        }
        delete(&app.state, 1, NOW).unwrap();

        let lines = test_log::lines_from_this_test();
        assert!(!lines.is_empty(), "the failed saves were logged");
        for line in lines {
            assert!(
                !line.contains("Zebulon")
                    && !line.contains("Ærøskøbing")
                    && !line.contains("ZEÆ")
                    && !line.contains("ZÆRØ"),
                "a staff member's name or initials reached the log: {line}"
            );
        }
    }
}
