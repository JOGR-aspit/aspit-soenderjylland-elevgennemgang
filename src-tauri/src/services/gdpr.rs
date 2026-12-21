//! A student's GDPR rights (features/gdpr.md): handing over everything the
//! app holds about a student as a PDF, and deleting all of it, including
//! the backups.

use std::path::Path;

use chrono::NaiveDateTime;

use crate::error::AppError;
use crate::services::backup;
use crate::state::AppState;
use crate::storage::pdf::{self, PdfDocument};

/// Writes the PDF of a student's data that the interface made from their
/// history to the path the user chose (FR-006). Gives the path written.
/// Nothing in the database file is read or changed, so no backup is made.
pub fn save_pdf(path: &Path, document: &PdfDocument) -> Result<String, AppError> {
    pdf::write(path, document).map(|written| written.to_string_lossy().into_owned())
}

/// Deletes the student and everything that belongs to them, so no copy the
/// app controls holds them afterwards (FR-007, FR-008, NFR-04): first every
/// backup in every known backup folder, then the student in one
/// transaction, then one new backup. If a backup cannot be deleted, the
/// student is left untouched.
pub fn delete_student(state: &AppState, id: i64, now: NaiveDateTime) -> Result<(), AppError> {
    state.with_open_file(|open| {
        open.database.student(id)?;
        backup::delete_every_copy(state, open)?;
        open.database.delete_student(id)?;
        backup::make_sessions_backup(state, open, now);
        Ok(())
    })
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::{Path, PathBuf};

    use super::*;
    use crate::domain::reviews::Colour::{Green, Red, Yellow};
    use crate::domain::reviews::Entry;
    use crate::domain::semester::test_terms::august;
    use crate::services::test_support::{
        App, FailingWrites, NOW, TODAY, app_with_new_file, config_dir, date, entry, files_in,
        rating,
    };
    use crate::services::{database_file, history, reviews, staff, students};
    use crate::storage::backups::{BackupFailure, BackupProblem};
    use crate::storage::database::OpenMode;
    use crate::test_log;

    const NAME: &str = "Mads Bøgh-Hansen";
    const SUMMARY: &str = "Har det svært med de andre på holdet.";
    const READINESS: &str = "Søger praktik hos Vestas i Lem.";
    const ACTION_POINT: &str = "Aftal møde med Mads' mor";

    impl App {
        /// Mads, who is deleted, and Åse, who stays, both with entries in
        /// two reviews. Gives the database file.
        fn with_mads_and_ase(&self) -> PathBuf {
            self.add_student(NAME, august(2025));
            self.add_student("Åse Jensen", august(2025));
            self.save(
                1,
                date(2026, 8, 12),
                entry(Some(Green), "Trives.", &["Ros arbejdet"]),
            );
            self.save(
                2,
                date(2026, 8, 12),
                entry(Some(Green), "Godt i gang.", &[]),
            );
            self.save(
                1,
                TODAY,
                Entry {
                    readiness: rating(Some(Yellow), READINESS),
                    ..entry(Some(Red), SUMMARY, &[ACTION_POINT])
                },
            );
            self.save(2, TODAY, entry(None, "Ny i klassen.", &["Følg op"]));
            self.database_file()
        }

        fn delete(&self, id: i64) -> Result<(), AppError> {
            delete_student(&self.state, id, NOW)
        }
    }

    /// Whether the bytes of the file hold `text`, as SQLite stores it.
    fn holds(path: &Path, text: &str) -> bool {
        fs::read(path)
            .unwrap()
            .windows(text.len())
            .any(|window| window == text.as_bytes())
    }

    fn holds_any_of_mads(path: &Path) -> bool {
        [NAME, SUMMARY, READINESS, ACTION_POINT, "Ros arbejdet"]
            .iter()
            .any(|text| holds(path, text))
    }

    #[test]
    fn saving_a_pdf_changes_nothing_in_the_file_and_makes_no_backup() {
        let app = app_with_new_file();
        let file = app.database_file();
        let before = fs::read(&file).unwrap();
        let document = PdfDocument {
            title: NAME.into(),
            blocks: Vec::new(),
        };

        let written = save_pdf(&app.dir.path().join("Mads"), &document).unwrap();

        assert_eq!(written, app.dir.path().join("Mads.pdf").to_string_lossy());
        assert_eq!(fs::read(&file).unwrap(), before);
        assert!(!app.backup_dir().exists());
    }

    #[test]
    fn deletes_the_student_from_every_list() {
        let app = app_with_new_file();
        app.with_mads_and_ase();

        app.delete(1).unwrap();

        let list = students::list(&app.state, TODAY).unwrap();
        assert_eq!(list.current.len(), 1);
        assert_eq!(list.current[0].name, "Åse Jensen");
        let page = reviews::page(&app.state, TODAY).unwrap();
        assert_eq!(page.list.students.len(), 1, "gone from the review screen");
        assert_eq!(page.list.progress.total, 1);
        assert_eq!(
            history::history(&app.state, 1, TODAY),
            Err(AppError::StudentNotFound)
        );
        assert_eq!(
            history::history(&app.state, 2, TODAY)
                .unwrap()
                .entries
                .len(),
            2
        );
    }

    #[test]
    fn deleting_a_student_takes_their_fokus_and_responsible_staff_and_leaves_the_staff() {
        let app = app_with_new_file();
        app.with_mads_and_ase();
        let karen = staff::StaffInput {
            name: "Karen Søgaard".into(),
            initials: "KASØ".into(),
        };
        staff::add(&app.state, &karen, NOW).unwrap();
        staff::set_focus(&app.state, 1, &[1], NOW).unwrap();
        staff::set_focus(&app.state, 2, &[1], NOW).unwrap();
        let mut typed = entry(Some(Red), SUMMARY, &[ACTION_POINT]);
        typed.action_points[0].staff = vec![1];
        app.save(1, TODAY, typed);
        let mut kept = entry(None, "Ny i klassen.", &["Følg op"]);
        kept.action_points[0].staff = vec![1];
        app.save(2, TODAY, kept);
        let pairs = |table: &str| -> i64 {
            rusqlite::Connection::open(app.database_file())
                .unwrap()
                .query_row(&format!("SELECT count(*) FROM {table}"), [], |row| {
                    row.get(0)
                })
                .unwrap()
        };
        assert_eq!((pairs("focus"), pairs("responsible_staff")), (2, 2));

        app.delete(1).unwrap();

        assert_eq!(
            (pairs("focus"), pairs("responsible_staff")),
            (1, 1),
            "only Åse's are left"
        );
        assert_eq!(staff::list(&app.state).unwrap().len(), 1, "Karen stays");
        assert_eq!(
            staff::deletion_warning(&app.state, 1).unwrap().focus[0].name,
            "Åse Jensen"
        );
    }

    #[test]
    fn the_file_holds_no_trace_of_the_student() {
        let app = app_with_new_file();
        let file = app.with_mads_and_ase();
        assert!(holds(&file, NAME), "the search finds the student before");

        app.delete(1).unwrap();

        assert!(!holds_any_of_mads(&file));
        assert!(holds(&file, "Åse Jensen"));
    }

    #[test]
    fn the_backups_are_replaced_by_one_without_the_student() {
        let app = app_with_new_file();
        app.with_mads_and_ase();
        app.reopen_and_change();
        assert_eq!(app.copies().len(), 2);

        app.delete(1).unwrap();

        let copies = app.copies();
        assert_eq!(copies.len(), 1);
        assert!(!holds_any_of_mads(&copies[0]));
        assert!(holds(&copies[0], "Åse Jensen"));
    }

    #[test]
    fn the_new_backup_is_the_sessions_backup() {
        let app = app_with_new_file();
        app.with_mads_and_ase();
        app.delete(1).unwrap();

        app.save(2, TODAY, entry(None, "Ny i klassen. Trives.", &[]));

        assert_eq!(app.copies().len(), 1);
    }

    #[test]
    fn backups_next_to_an_earlier_file_are_deleted_too() {
        let app = app_with_new_file();
        let earlier = app.with_mads_and_ase();
        let moved_dir = app.dir.path().join("flyttet");
        fs::create_dir(&moved_dir).unwrap();
        let moved = moved_dir.join("elevgennemgang.sqlite");
        fs::copy(&earlier, &moved).unwrap();
        database_file::open(&app.state, &moved, OpenMode::Existing, NOW).unwrap();

        app.delete(1).unwrap();

        assert!(app.copies().is_empty(), "the earlier folder is empty");
        let new_copies = files_in(&moved_dir.join("elevgennemgang-sikkerhedskopier"));
        assert_eq!(new_copies.len(), 1);
    }

    #[test]
    fn a_known_folder_that_is_gone_is_forgotten() {
        let app = app_with_new_file();
        app.with_mads_and_ase();
        let gone = app.dir.path().join("andet-sikkerhedskopier");
        app.state
            .update_config(|config| config.backup_folders.push(gone.clone()));

        app.delete(1).unwrap();

        let restarted = AppState::load(&config_dir(app.dir.path()));
        assert_eq!(restarted.config().backup_folders, [app.backup_dir()]);
    }

    #[test]
    fn a_failed_deletion_in_the_file_leaves_the_student_and_the_next_change_is_backed_up() {
        let app = app_with_new_file();
        app.with_mads_and_ase();
        let failing = FailingWrites::start(app.dir.path(), &["students"]);

        assert!(app.delete(1).is_err());

        drop(failing);
        assert_eq!(
            history::history(&app.state, 1, TODAY)
                .unwrap()
                .entries
                .len(),
            2
        );
        assert!(app.copies().is_empty(), "the backups were deleted first");
        app.save(2, TODAY, entry(None, "Ny i klassen. Trives.", &[]));
        assert_eq!(app.copies().len(), 1, "a new backup for the session");
    }

    #[test]
    fn running_a_failed_deletion_again_completes_it() {
        let app = app_with_new_file();
        let file = app.with_mads_and_ase();
        let failing = FailingWrites::start(app.dir.path(), &["students"]);
        assert!(app.delete(1).is_err());
        drop(failing);

        app.delete(1).unwrap();

        assert_eq!(
            history::history(&app.state, 1, TODAY),
            Err(AppError::StudentNotFound)
        );
        assert!(!holds_any_of_mads(&file));
        let copies = app.copies();
        assert_eq!(copies.len(), 1, "the session's new backup");
        assert!(!holds_any_of_mads(&copies[0]));
    }

    #[test]
    fn a_former_student_is_deleted_too() {
        let app = app_with_new_file();
        let file = app.with_mads_and_ase();
        students::archive(&app.state, 1, NOW).unwrap();

        app.delete(1).unwrap();

        let list = students::list(&app.state, TODAY).unwrap();
        assert!(list.former.is_empty());
        assert_eq!(
            history::history(&app.state, 1, TODAY),
            Err(AppError::StudentNotFound)
        );
        assert!(!holds_any_of_mads(&file));
    }

    #[test]
    fn a_failed_backup_after_the_deletion_is_reported_and_the_deletion_stands() {
        let app = app_with_new_file();
        fs::write(app.backup_dir(), "a file where the folder should be").unwrap();
        app.with_mads_and_ase();

        app.delete(1).unwrap();

        assert_eq!(
            history::history(&app.state, 1, TODAY),
            Err(AppError::StudentNotFound)
        );
        let problem = BackupProblem {
            folder: app.backup_dir().to_string_lossy().into_owned(),
            reason: BackupFailure::Failed,
        };
        assert_eq!(app.reported(), [problem.clone(), problem]);
    }

    #[test]
    fn deleting_a_student_who_does_not_exist_touches_no_backup() {
        let app = app_with_new_file();
        app.with_mads_and_ase();

        assert_eq!(app.delete(7), Err(AppError::StudentNotFound));

        assert_eq!(app.copies().len(), 1);
    }

    #[test]
    fn the_log_holds_none_of_the_students_text() {
        test_log::capture();
        let app = app_with_new_file();
        fs::write(app.backup_dir(), "a file where the folder should be").unwrap();
        app.with_mads_and_ase();
        let failing = FailingWrites::start(app.dir.path(), &["students"]);
        app.delete(1).unwrap_err();
        drop(failing);

        app.delete(1).unwrap();

        let lines = test_log::lines_from_this_test();
        assert!(!lines.is_empty(), "the failures were logged");
        for line in lines {
            for text in [NAME, "Mads", SUMMARY, READINESS, ACTION_POINT] {
                assert!(!line.contains(text), "{line:?} holds {text:?}");
            }
        }
    }

    #[cfg(unix)]
    #[test]
    fn a_backup_that_cannot_be_deleted_stops_the_deletion_and_is_named() {
        use std::os::unix::fs::PermissionsExt;

        let app = app_with_new_file();
        app.with_mads_and_ase();
        let folder = app.backup_dir();
        fs::set_permissions(&folder, fs::Permissions::from_mode(0o555)).unwrap();

        let result = app.delete(1);

        fs::set_permissions(&folder, fs::Permissions::from_mode(0o755)).unwrap();
        assert_eq!(
            result,
            Err(AppError::BackupNotDeleted {
                path: app.copies()[0].to_string_lossy().into_owned(),
            })
        );
        assert_eq!(
            history::history(&app.state, 1, TODAY)
                .unwrap()
                .entries
                .len(),
            2
        );
    }

    /// On Windows, where the app runs and CI tests the core: a copy another
    /// program holds open without sharing, as a sync service or a viewer
    /// can, cannot be deleted.
    #[cfg(windows)]
    #[test]
    fn a_backup_another_program_holds_stops_the_deletion_and_is_named() {
        use std::os::windows::fs::OpenOptionsExt;

        let app = app_with_new_file();
        app.with_mads_and_ase();
        let copy = app.copies()[0].clone();
        let held = fs::OpenOptions::new()
            .read(true)
            .share_mode(0)
            .open(&copy)
            .unwrap();

        let result = app.delete(1);

        drop(held);
        assert_eq!(
            result,
            Err(AppError::BackupNotDeleted {
                path: copy.to_string_lossy().into_owned(),
            })
        );
        assert_eq!(
            history::history(&app.state, 1, TODAY)
                .unwrap()
                .entries
                .len(),
            2
        );
    }

    #[cfg(unix)]
    #[test]
    fn a_known_folder_that_cannot_be_reached_stops_the_deletion_and_is_kept() {
        use std::os::unix::fs::PermissionsExt;

        let app = app_with_new_file();
        app.with_mads_and_ase();
        let drive = app.dir.path().join("usb");
        let earlier = drive.join("elevgennemgang-sikkerhedskopier");
        fs::create_dir_all(&earlier).unwrap();
        app.state
            .update_config(|config| config.backup_folders.push(earlier.clone()));
        fs::set_permissions(&drive, fs::Permissions::from_mode(0o000)).unwrap();

        let result = app.delete(1);

        fs::set_permissions(&drive, fs::Permissions::from_mode(0o755)).unwrap();
        assert_eq!(
            result,
            Err(AppError::BackupNotDeleted {
                path: earlier.to_string_lossy().into_owned(),
            })
        );
        assert_eq!(
            history::history(&app.state, 1, TODAY)
                .unwrap()
                .entries
                .len(),
            2
        );
        let restarted = AppState::load(&config_dir(app.dir.path()));
        assert!(
            restarted.config().backup_folders.contains(&earlier),
            "still known"
        );
    }

    impl App {
        /// A new session on the same file, with a change, so its folder
        /// holds a second copy.
        fn reopen_and_change(&self) {
            database_file::open(&self.state, &self.database_file(), OpenMode::Existing, NOW)
                .unwrap();
            self.save(2, TODAY, entry(None, "Ny i klassen.", &["Følg op", "Ring"]));
        }
    }
}
