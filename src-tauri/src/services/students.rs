//! The list of students: adding, changing, moving students to the former
//! students and back, each with their semester on a given day.

use chrono::NaiveDate;
use serde::{Deserialize, Serialize};

use crate::domain::semester::{StartTerm, StartTermChoices, semester_on, start_term_choices};
use crate::domain::students::{self, NameProblem};
use crate::error::AppError;
use crate::state::AppState;
use crate::storage::database::Database;
use crate::storage::students::StudentRecord;

/// A student as the interface shows them.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Student {
    pub id: i64,
    pub name: String,
    pub start: StartTerm,
    /// The semester on the day the list was made, or `None` before the start.
    pub semester: Option<u32>,
    pub archived_on: Option<NaiveDate>,
    /// Decided by the core's rule, so the interface never works it out from
    /// the archive date.
    pub current: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StudentList {
    /// In the order they were added; the interface sorts names for display.
    pub current: Vec<Student>,
    pub former: Vec<Student>,
    pub start_terms: StartTermChoices,
}

/// A new student, or the changes to one, as typed in the form.
#[derive(Debug, Clone, Deserialize)]
pub struct StudentInput {
    pub name: String,
    pub start: StartTerm,
}

/// The result of saving the form. Only `Saved` changed the file.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(
    tag = "outcome",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum SaveOutcome {
    Saved {
        list: StudentList,
    },
    InvalidName {
        problem: NameProblem,
        /// The longest name allowed, for the message about a long name.
        max_chars: usize,
    },
    /// Other students, current or former, have the same name. Saving again
    /// with `allow_same_name` saves anyway, because two students can share a
    /// name.
    SameName {
        others: Vec<Student>,
    },
}

pub fn list(state: &AppState, today: NaiveDate) -> Result<StudentList, AppError> {
    state.with_database(|database| list_in(database, today))
}

pub fn add(
    state: &AppState,
    input: &StudentInput,
    allow_same_name: bool,
    today: NaiveDate,
) -> Result<SaveOutcome, AppError> {
    state.with_database(|database| {
        let name = match students::clean_name(&input.name) {
            Ok(name) => name,
            Err(problem) => return Ok(SaveOutcome::invalid_name(problem)),
        };
        if !allow_same_name {
            let others = others_named(database.students()?, name, None, today);
            if !others.is_empty() {
                return Ok(SaveOutcome::SameName { others });
            }
        }
        database.insert_student(name, input.start)?;
        Ok(SaveOutcome::Saved {
            list: list_in(database, today)?,
        })
    })
}

/// Changes a student's name and start term. Warns only when the name
/// changes to another student's name, so a student who already shares a
/// name can still get a new start term.
pub fn update(
    state: &AppState,
    id: i64,
    input: &StudentInput,
    allow_same_name: bool,
    today: NaiveDate,
) -> Result<SaveOutcome, AppError> {
    state.with_database(|database| {
        let name = match students::clean_name(&input.name) {
            Ok(name) => name,
            Err(problem) => return Ok(SaveOutcome::invalid_name(problem)),
        };
        let records = database.students()?;
        let unchanged_name = records
            .iter()
            .find(|record| record.id == id)
            .ok_or(AppError::StudentNotFound)?
            .name
            == name;
        if !allow_same_name && !unchanged_name {
            let others = others_named(records, name, Some(id), today);
            if !others.is_empty() {
                return Ok(SaveOutcome::SameName { others });
            }
        }
        database.update_student(id, name, input.start)?;
        Ok(SaveOutcome::Saved {
            list: list_in(database, today)?,
        })
    })
}

/// Moves a student to the former students, dated `today`.
pub fn archive(state: &AppState, id: i64, today: NaiveDate) -> Result<StudentList, AppError> {
    state.with_database(|database| {
        database.set_archived_on(id, Some(today))?;
        list_in(database, today)
    })
}

/// Moves a former student back to the current students, otherwise unchanged.
pub fn restore(state: &AppState, id: i64, today: NaiveDate) -> Result<StudentList, AppError> {
    state.with_database(|database| {
        database.set_archived_on(id, None)?;
        list_in(database, today)
    })
}

fn list_in(database: &Database, today: NaiveDate) -> Result<StudentList, AppError> {
    let (current, former) = database
        .students()?
        .into_iter()
        .map(|record| Student::on(record, today))
        .partition(|student| student.current);
    Ok(StudentList {
        current,
        former,
        start_terms: start_term_choices(today),
    })
}

/// The students, other than `except`, called `name`.
fn others_named(
    records: Vec<StudentRecord>,
    name: &str,
    except: Option<i64>,
    today: NaiveDate,
) -> Vec<Student> {
    records
        .into_iter()
        .filter(|record| Some(record.id) != except && students::same_name(&record.name, name))
        .map(|record| Student::on(record, today))
        .collect()
}

impl Student {
    /// The stored student with their semester on `day`.
    fn on(record: StudentRecord, day: NaiveDate) -> Self {
        Self {
            semester: semester_on(record.start, day),
            id: record.id,
            name: record.name,
            start: record.start,
            current: students::is_current(record.archived_on),
            archived_on: record.archived_on,
        }
    }
}

impl SaveOutcome {
    const fn invalid_name(problem: NameProblem) -> Self {
        Self::InvalidName {
            problem,
            max_chars: students::MAX_NAME_CHARS,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::semester::test_terms::{august, january};
    use crate::services::database_file;
    use crate::storage::database::OpenMode;
    use crate::test_log;

    const TODAY: NaiveDate = NaiveDate::from_ymd_opt(2026, 12, 9).unwrap();

    struct App {
        dir: tempfile::TempDir,
        state: AppState,
    }

    /// The app with a new, empty file open.
    fn app_with_new_file() -> App {
        let dir = tempfile::tempdir().unwrap();
        let state = AppState::load(&dir.path().join("config"));
        database_file::open(
            &state,
            &dir.path().join("elevgennemgang.sqlite"),
            OpenMode::Create,
        )
        .unwrap();
        App { dir, state }
    }

    fn input(name: &str, start: StartTerm) -> StudentInput {
        StudentInput {
            name: name.into(),
            start,
        }
    }

    impl App {
        fn add(&self, name: &str, start: StartTerm) -> SaveOutcome {
            add(&self.state, &input(name, start), false, TODAY).unwrap()
        }

        fn add_anyway(&self, name: &str, start: StartTerm) -> SaveOutcome {
            add(&self.state, &input(name, start), true, TODAY).unwrap()
        }

        fn list(&self) -> StudentList {
            list(&self.state, TODAY).unwrap()
        }

        fn names(students: &[Student]) -> Vec<&str> {
            students
                .iter()
                .map(|student| student.name.as_str())
                .collect()
        }
    }

    fn saved_list(outcome: SaveOutcome) -> StudentList {
        match outcome {
            SaveOutcome::Saved { list } => list,
            other => panic!("expected the student to be saved, got {other:?}"),
        }
    }

    #[test]
    fn a_new_file_has_no_students() {
        let app = app_with_new_file();

        assert_eq!(
            app.list(),
            StudentList {
                current: vec![],
                former: vec![],
                start_terms: start_term_choices(TODAY),
            }
        );
    }

    #[test]
    fn an_added_student_is_listed_with_their_semester_today() {
        let app = app_with_new_file();

        let list = saved_list(app.add("  Ærø Østergård ", august(2025)));

        assert_eq!(
            list.current,
            [Student {
                id: 1,
                name: "Ærø Østergård".into(),
                start: august(2025),
                semester: Some(3),
                archived_on: None,
                current: true,
            }]
        );
        assert_eq!(app.list(), list);
    }

    #[test]
    fn a_student_who_starts_later_has_no_semester_yet() {
        let app = app_with_new_file();

        let list = saved_list(app.add("Mads Hansen", august(2027)));

        assert_eq!(list.current[0].semester, None);
    }

    #[test]
    fn refuses_a_missing_or_too_long_name_and_saves_nothing() {
        let app = app_with_new_file();

        assert_eq!(
            app.add("   ", august(2025)),
            SaveOutcome::invalid_name(NameProblem::Missing)
        );
        assert_eq!(
            app.add(&"ø".repeat(101), august(2025)),
            SaveOutcome::invalid_name(NameProblem::TooLong)
        );
        assert!(app.list().current.is_empty());
    }

    #[test]
    fn warns_about_a_name_another_student_has_and_saves_it_when_allowed() {
        let app = app_with_new_file();
        app.add("Mads Hansen", august(2024));
        app.add_anyway("Mads Hansen", january(2025));
        // The other students' name is matched whatever the case, and also
        // when they are a former student.
        archive(&app.state, 2, TODAY).unwrap();
        let same_name = input("MADS hansen", august(2026));

        let outcome = add(&app.state, &same_name, false, TODAY).unwrap();

        // The others are given as stored, so the warning can name them.
        let SaveOutcome::SameName { others } = outcome else {
            panic!("expected a warning, got {outcome:?}");
        };
        assert_eq!(App::names(&others), ["Mads Hansen", "Mads Hansen"]);
        assert_eq!(others[0].start, august(2024));
        assert_eq!(others[1].start, january(2025));
        assert_eq!(others[1].archived_on, Some(TODAY));
        assert_eq!(App::names(&app.list().current), ["Mads Hansen"]);

        let list = saved_list(add(&app.state, &same_name, true, TODAY).unwrap());
        assert_eq!(App::names(&list.current), ["Mads Hansen", "MADS hansen"]);
    }

    #[test]
    fn a_change_moves_the_student_to_their_new_semester() {
        let app = app_with_new_file();
        app.add("Mads Hansen", august(2025));

        let list = saved_list(
            update(
                &app.state,
                1,
                &input("Mads Hansen-Bø", january(2026)),
                false,
                TODAY,
            )
            .unwrap(),
        );

        assert_eq!(list.current[0].name, "Mads Hansen-Bø");
        assert_eq!(list.current[0].start, january(2026));
        assert_eq!(list.current[0].semester, Some(2));
    }

    #[test]
    fn a_change_to_a_later_term_makes_the_student_start_later() {
        let app = app_with_new_file();
        app.add("Mads Hansen", august(2025));

        let list = saved_list(
            update(
                &app.state,
                1,
                &input("Mads Hansen", january(2027)),
                false,
                TODAY,
            )
            .unwrap(),
        );

        assert_eq!(list.current[0].semester, None);
        assert!(list.current[0].current);
    }

    #[test]
    fn saved_students_are_kept_when_the_app_closes() {
        let app = app_with_new_file();
        app.add("Mads Hansen", august(2025));
        app.add("Peter Jensen", january(2026));
        let App { dir, state } = app;
        // The app closes without saving anything else.
        drop(state);

        let reopened = AppState::load(&dir.path().join("config"));

        assert!(matches!(
            database_file::open_remembered(&reopened),
            database_file::DatabaseStatus::Open(_)
        ));
        assert_eq!(
            App::names(&list(&reopened, TODAY).unwrap().current),
            ["Mads Hansen", "Peter Jensen"]
        );
    }

    #[test]
    fn a_change_warns_only_when_the_name_becomes_another_students_name() {
        let app = app_with_new_file();
        app.add("Mads Hansen", august(2025));
        app.add("Peter Jensen", august(2025));
        let change = |id, name: &str| {
            update(&app.state, id, &input(name, january(2026)), false, TODAY).unwrap()
        };

        let SaveOutcome::SameName { others } = change(2, "mads hansen") else {
            panic!("expected a warning");
        };
        assert_eq!(App::names(&others), ["Mads Hansen"]);
        // Keeping your own name is not a clash, also with a new start term.
        assert!(matches!(
            change(1, "Mads Hansen"),
            SaveOutcome::Saved { .. }
        ));
    }

    #[test]
    fn a_change_keeps_a_shared_name_without_warning_again() {
        let app = app_with_new_file();
        app.add("Mads Hansen", august(2024));
        app.add_anyway("Mads Hansen", august(2025));

        let outcome = update(
            &app.state,
            2,
            &input("Mads Hansen", january(2026)),
            false,
            TODAY,
        )
        .unwrap();

        assert!(matches!(outcome, SaveOutcome::Saved { .. }));
    }

    #[test]
    fn a_change_refuses_a_missing_name() {
        let app = app_with_new_file();
        app.add("Mads Hansen", august(2025));

        let outcome = update(&app.state, 1, &input("", august(2025)), false, TODAY).unwrap();

        assert_eq!(outcome, SaveOutcome::invalid_name(NameProblem::Missing));
        assert_eq!(App::names(&app.list().current), ["Mads Hansen"]);
    }

    #[test]
    fn a_former_student_is_listed_with_the_day_and_comes_back_unchanged() {
        let app = app_with_new_file();
        app.add("Mads Hansen", august(2025));
        app.add("Peter Jensen", january(2026));
        let before = app.list().current[0].clone();

        let list = archive(&app.state, 1, TODAY).unwrap();

        assert_eq!(App::names(&list.current), ["Peter Jensen"]);
        assert_eq!(
            list.former,
            [Student {
                archived_on: Some(TODAY),
                current: false,
                ..before.clone()
            }]
        );

        let list = restore(&app.state, 1, TODAY).unwrap();

        assert!(list.former.is_empty());
        assert_eq!(list.current[0], before);
    }

    #[test]
    fn acting_on_a_student_that_does_not_exist_is_reported() {
        let app = app_with_new_file();
        let change = input("Mads Hansen", august(2025));

        assert_eq!(
            update(&app.state, 7, &change, false, TODAY),
            Err(AppError::StudentNotFound)
        );
        assert_eq!(
            archive(&app.state, 7, TODAY),
            Err(AppError::StudentNotFound)
        );
        assert_eq!(
            restore(&app.state, 7, TODAY),
            Err(AppError::StudentNotFound)
        );
    }

    #[test]
    fn without_an_open_file_nothing_is_listed_or_saved() {
        let dir = tempfile::tempdir().unwrap();
        let state = AppState::load(dir.path());

        assert_eq!(list(&state, TODAY), Err(AppError::NoFileOpen));
        assert_eq!(
            add(&state, &input("Mads Hansen", august(2025)), false, TODAY),
            Err(AppError::NoFileOpen)
        );
    }

    fn json(value: impl Serialize) -> serde_json::Value {
        serde_json::to_value(value).unwrap()
    }

    /// The JSON the interface reads, as typed in src/api/types.ts.
    #[test]
    fn the_interface_gets_the_shape_its_types_describe() {
        let app = app_with_new_file();

        assert_eq!(
            json(app.add("Mads Hansen", august(2025))),
            serde_json::json!({
                "outcome": "saved",
                "list": {
                    "current": [{
                        "id": 1,
                        "name": "Mads Hansen",
                        "start": { "term": "august", "year": 2025 },
                        "semester": 3,
                        "archivedOn": null,
                        "current": true,
                    }],
                    "former": [],
                    "startTerms": {
                        "suggested": { "term": "august", "year": 2026 },
                        "firstYear": 2000,
                        "lastYear": 2027,
                    },
                },
            })
        );
        assert_eq!(
            json(archive(&app.state, 1, TODAY).unwrap())["former"][0]["archivedOn"],
            "2026-12-09"
        );
        assert_eq!(
            json(app.add("", august(2025))),
            serde_json::json!({ "outcome": "invalidName", "problem": "missing", "maxChars": 100 })
        );
        assert_eq!(
            json(app.add("mads hansen", august(2025)))["outcome"],
            "sameName"
        );

        let typed: StudentInput = serde_json::from_value(serde_json::json!({
            "name": "Ærø Østergård",
            "start": { "term": "january", "year": 2026 },
        }))
        .unwrap();
        assert_eq!(typed.name, "Ærø Østergård");
        assert_eq!(typed.start, january(2026));
    }

    /// Makes every write to the students table fail until dropped, with a
    /// trigger added through a second connection. Works on every platform,
    /// so these tests also run in CI on Windows.
    struct FailingWrites {
        conn: rusqlite::Connection,
    }

    impl FailingWrites {
        fn start(app: &App) -> Self {
            let conn =
                rusqlite::Connection::open(app.dir.path().join("elevgennemgang.sqlite")).unwrap();
            conn.execute_batch(
                "CREATE TRIGGER fail_insert BEFORE INSERT ON students
                     BEGIN SELECT RAISE(ABORT, 'writes fail in this test'); END;
                 CREATE TRIGGER fail_update BEFORE UPDATE ON students
                     BEGIN SELECT RAISE(ABORT, 'writes fail in this test'); END;",
            )
            .unwrap();
            Self { conn }
        }
    }

    impl Drop for FailingWrites {
        fn drop(&mut self) {
            let _ = self
                .conn
                .execute_batch("DROP TRIGGER fail_insert; DROP TRIGGER fail_update;");
        }
    }

    #[test]
    fn a_failed_save_is_reported_and_changes_nothing() {
        let app = app_with_new_file();
        app.add("Mads Hansen", august(2025));

        let failing = FailingWrites::start(&app);
        let result = add(
            &app.state,
            &input("Peter Jensen", august(2025)),
            false,
            TODAY,
        );
        drop(failing);

        assert_eq!(result, Err(AppError::CannotWrite));
        assert_eq!(App::names(&app.list().current), ["Mads Hansen"]);
    }

    #[test]
    fn no_student_name_reaches_the_log() {
        test_log::capture();
        let app = app_with_new_file();
        let name = "Zebulon Ærøskøbing";
        let renamed = "Zebulon Ærøskøbing-Ølgod";

        app.add(name, august(2025));
        update(&app.state, 1, &input(renamed, august(2025)), false, TODAY).unwrap();
        archive(&app.state, 1, TODAY).unwrap();
        restore(&app.state, 1, TODAY).unwrap();
        {
            let _failing = FailingWrites::start(&app);
            add(&app.state, &input(name, august(2025)), true, TODAY).unwrap_err();
            update(&app.state, 1, &input(name, august(2025)), true, TODAY).unwrap_err();
            archive(&app.state, 1, TODAY).unwrap_err();
        }

        let lines = test_log::lines_from_this_test();
        assert!(!lines.is_empty(), "the failed saves were logged");
        for line in lines {
            assert!(
                !line.contains("Zebulon") && !line.contains("Ærøskøbing"),
                "a student name reached the log: {line}"
            );
        }
    }

    #[cfg(unix)]
    mod locked_folder {
        use std::fs;
        use std::os::unix::fs::PermissionsExt;
        use std::path::{Path, PathBuf};

        use super::*;

        /// Locks the folder until dropped, so it is unlocked again even when
        /// the test fails and TempDir can remove it.
        struct LockedFolder(PathBuf);

        impl LockedFolder {
            fn lock(path: &Path) -> Self {
                fs::set_permissions(path, fs::Permissions::from_mode(0o555)).unwrap();
                Self(path.to_path_buf())
            }
        }

        impl Drop for LockedFolder {
            fn drop(&mut self) {
                let _ = fs::set_permissions(&self.0, fs::Permissions::from_mode(0o755));
            }
        }

        /// The rollback journal cannot be created next to the file, as on a
        /// folder that became read-only while the app was open.
        #[test]
        fn a_save_in_a_folder_that_became_read_only_is_reported() {
            let app = app_with_new_file();
            app.add("Mads Hansen", august(2025));

            let locked = LockedFolder::lock(app.dir.path());
            let result = add(
                &app.state,
                &input("Peter Jensen", august(2025)),
                false,
                TODAY,
            );
            drop(locked);

            assert_eq!(result, Err(AppError::CannotWrite));
            assert_eq!(App::names(&app.list().current), ["Mads Hansen"]);
        }
    }
}
