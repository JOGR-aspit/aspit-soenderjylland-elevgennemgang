//! The backups of the open file (features/gdpr.md): one before the first
//! change in a session and one before a migration, in the folder next to
//! the file. A failed backup never stops the work: it is reported, and the
//! next session tries again.

use std::path::{Path, PathBuf};

use chrono::NaiveDateTime;

use crate::error::AppError;
use crate::state::{AppState, OpenDatabase};
use crate::storage::backups::{BackupFolder, BackupProblem};
use crate::storage::database::Database;

/// Runs a change to the open file, making the session's backup first if
/// this is the session's first change. A failed backup is reported, and the
/// change goes ahead.
pub fn change_file<T>(
    state: &AppState,
    now: NaiveDateTime,
    work: impl FnOnce(&mut Database) -> Result<T, AppError>,
) -> Result<T, AppError> {
    state.with_open_file(|open| {
        if !open.backed_up {
            make_sessions_backup(state, open, now);
        }
        work(&mut open.database)
    })
}

/// Makes the open file's backup for its session, reporting a failure to
/// the interface; the next session tries again.
pub fn make_sessions_backup(state: &AppState, open: &mut OpenDatabase, now: NaiveDateTime) {
    open.backed_up = true;
    if let Some(problem) = make(state, &open.database, &open.path, now) {
        state.report_backup_problem(&problem);
    }
}

/// Deletes every copy in every backup folder: the known ones and the one
/// next to the open file, which holds the session's backup even if the
/// configuration could not be saved. Stops at the first copy that cannot
/// be deleted. Known folders that are gone are forgotten. Any copy deleted
/// may be the session's, so the next change makes one again.
pub fn delete_every_copy(state: &AppState, open: &mut OpenDatabase) -> Result<(), AppError> {
    open.backed_up = false;
    for folder in backup_folders(state, &open.path) {
        folder.delete_all()?;
    }
    Ok(())
}

fn backup_folders(state: &AppState, open_file: &Path) -> Vec<BackupFolder> {
    let known = state.config().backup_folders.clone();
    // Only a folder known not to exist is gone. One that cannot be reached
    // may hold copies and stays, so deleting from it fails and says so.
    let (gone, kept): (Vec<PathBuf>, Vec<PathBuf>) = known
        .into_iter()
        .partition(|path| matches!(path.try_exists(), Ok(false)));
    if !gone.is_empty() {
        state.update_config(|config| config.backup_folders.retain(|path| !gone.contains(path)));
    }
    let current = BackupFolder::next_to(open_file);
    let mut folders: Vec<BackupFolder> = kept
        .iter()
        .filter_map(|path| BackupFolder::at(path))
        .filter(|folder| *folder != current)
        .collect();
    folders.push(current);
    folders
}

/// Copies `database`, the file at `path`, into its backup folder. The
/// folder is added to the known backup folders first, so a copy is never
/// made where deleting a student would not look.
pub fn make(
    state: &AppState,
    database: &Database,
    path: &Path,
    now: NaiveDateTime,
) -> Option<BackupProblem> {
    let folder = BackupFolder::next_to(path);
    remember(state, &folder);
    folder.copy(database, now).err()
}

fn remember(state: &AppState, folder: &BackupFolder) {
    let known = state
        .config()
        .backup_folders
        .iter()
        .any(|known| known == folder.path());
    if !known {
        state.update_config(|config| config.backup_folders.push(folder.path().to_path_buf()));
    }
}

/// Deletes the copies that interrupted backups left in the known folders.
/// Runs when the app starts, before any backup is made.
pub fn delete_unfinished(state: &AppState) {
    let known = state.config().backup_folders.clone();
    for folder in known.iter().filter_map(|path| BackupFolder::at(path)) {
        folder.delete_unfinished();
    }
}

#[cfg(test)]
mod tests {
    use std::fs;

    use super::*;
    use crate::domain::semester::test_terms::august;
    use crate::services::test_support::{App, NOW, TODAY, app_with_new_file, config_dir, entry};
    use crate::services::{database_file, history, reviews, students};
    use crate::storage::backups::BackupFailure;
    use crate::storage::database::OpenMode;

    impl App {
        /// Opens the same file again: a new session.
        fn reopen(&self) {
            database_file::open(&self.state, &self.database_file(), OpenMode::Existing, NOW)
                .unwrap();
        }
    }

    #[test]
    fn the_first_change_in_a_session_is_backed_up_before_it_is_written() {
        let app = app_with_new_file();

        app.add_student("Mads Hansen", august(2025));

        let copies = app.copies();
        assert_eq!(copies.len(), 1);
        let copy = Database::open(&copies[0], OpenMode::Existing, |_| {}).unwrap();
        assert!(
            copy.students().unwrap().is_empty(),
            "made before the change"
        );

        app.add_student("Åse Bøgh", august(2025));
        app.start(TODAY);
        app.save(1, 1, entry(None, "Trives.", &[]));
        assert_eq!(app.copies().len(), 1, "once a session");
        assert!(app.reported().is_empty());
    }

    #[test]
    fn reading_makes_no_backup() {
        let app = app_with_new_file();

        students::list(&app.state, TODAY).unwrap();
        reviews::page(&app.state, TODAY).unwrap();
        history::history(&app.state, 1, TODAY).unwrap_err();

        assert!(!app.backup_dir().exists());
    }

    #[test]
    fn each_session_makes_its_own_backup() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));

        app.reopen();
        app.add_student("Åse Bøgh", august(2025));

        assert_eq!(app.copies().len(), 2);
    }

    #[test]
    fn the_backup_folder_is_remembered_after_a_restart() {
        let app = app_with_new_file();

        app.add_student("Mads Hansen", august(2025));

        let restarted = AppState::load(&config_dir(app.dir.path()));
        assert_eq!(restarted.config().backup_folders, [app.backup_dir()]);
    }

    #[test]
    fn a_failed_backup_is_reported_once_and_the_changes_are_saved() {
        let app = app_with_new_file();
        fs::write(app.backup_dir(), "a file where the folder should be").unwrap();

        app.add_student("Mads Hansen", august(2025));
        app.add_student("Åse Bøgh", august(2025));

        let list = students::list(&app.state, TODAY).unwrap();
        assert_eq!(list.current.len(), 2);
        assert_eq!(
            app.reported(),
            [BackupProblem {
                folder: app.backup_dir().to_string_lossy().into_owned(),
                reason: BackupFailure::Failed,
            }]
        );
    }

    #[test]
    fn unfinished_copies_in_known_folders_are_deleted() {
        let app = app_with_new_file();
        app.add_student("Mads Hansen", august(2025));
        let unfinished = app
            .backup_dir()
            .join("elevgennemgang-2026-12-09-140512-2.sqlite.ufaerdig");
        fs::write(&unfinished, "x").unwrap();

        delete_unfinished(&AppState::load(&config_dir(app.dir.path())));

        assert!(!unfinished.exists());
        assert_eq!(app.copies().len(), 1, "the complete copy is kept");
    }

    #[test]
    fn a_problem_reaches_the_interface_as_the_folder_and_the_reason() {
        let problem = BackupProblem {
            folder: "C:\\Data\\elevgennemgang-sikkerhedskopier".into(),
            reason: BackupFailure::CannotWrite,
        };

        assert_eq!(
            serde_json::to_value(problem).unwrap(),
            serde_json::json!({
                "folder": "C:\\Data\\elevgennemgang-sikkerhedskopier",
                "reason": "cannotWrite",
            })
        );
    }
}
