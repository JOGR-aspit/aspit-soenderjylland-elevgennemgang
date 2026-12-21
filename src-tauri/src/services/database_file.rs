//! Which database file the app uses: opening the remembered file at startup,
//! and creating or opening a file the user picked.

use std::path::{Path, PathBuf};

use chrono::NaiveDateTime;
use serde::Serialize;

use crate::error::AppError;
use crate::services::backup;
use crate::state::AppState;
use crate::storage::backups::BackupProblem;
use crate::storage::database::{Database, OpenMode};

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DatabaseInfo {
    pub path: String,
    pub file_name: String,
    /// The backup made before the file was migrated failed. The file opened
    /// anyway; the interface shows the backup warning.
    pub backup_problem: Option<BackupProblem>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum DatabaseStatus {
    /// No file is remembered: the user has not chosen one yet.
    None,
    Open(DatabaseInfo),
    /// The remembered file could not be opened.
    Failed {
        path: String,
        error: AppError,
    },
}

/// Opens the remembered file, unless a file is already open. A file that
/// cannot be opened is reported, never created.
pub fn open_remembered(state: &AppState, now: NaiveDateTime) -> DatabaseStatus {
    if let Some(path) = state.open_path() {
        return DatabaseStatus::Open(DatabaseInfo::of(&path, None));
    }
    let Some(path) = state.config().database_path.clone() else {
        return DatabaseStatus::None;
    };
    match open_checked(state, &path, OpenMode::Existing, now) {
        Ok((database, problem)) => DatabaseStatus::Open(keep_open(state, path, database, problem)),
        Err(error) => {
            log::warn!("could not open the remembered file: {error}");
            DatabaseStatus::Failed {
                path: display(&path),
                error,
            }
        }
    }
}

/// Opens or creates the file at `path` and remembers it. If that fails, the
/// previous file stays open and remembered.
pub fn open(
    state: &AppState,
    path: &Path,
    mode: OpenMode,
    now: NaiveDateTime,
) -> Result<DatabaseInfo, AppError> {
    let (database, problem) = open_checked(state, path, mode, now).inspect_err(|error| {
        log::warn!("could not open the chosen file ({mode:?}): {error}");
    })?;
    let info = keep_open(state, path.to_path_buf(), database, problem);
    state.update_config(|config| config.database_path = Some(path.to_path_buf()));
    Ok(info)
}

/// Opens the file, backing it up first if it is about to be migrated.
fn open_checked(
    state: &AppState,
    path: &Path,
    mode: OpenMode,
    now: NaiveDateTime,
) -> Result<(Database, Option<BackupProblem>), AppError> {
    let mut problem = None;
    let database = Database::open(path, mode, |old| {
        problem = backup::make(state, old, path, now);
    })?;
    Ok((database, problem))
}

/// Makes `database` the open file, closing the previous one, and starts a
/// session that has no backup yet.
fn keep_open(
    state: &AppState,
    path: PathBuf,
    database: Database,
    problem: Option<BackupProblem>,
) -> DatabaseInfo {
    let info = DatabaseInfo::of(&path, problem);
    state.open_file(path, database);
    info
}

impl DatabaseInfo {
    fn of(path: &Path, backup_problem: Option<BackupProblem>) -> Self {
        Self {
            path: display(path),
            file_name: path
                .file_name()
                .map_or_else(|| display(path), |name| name.to_string_lossy().into_owned()),
            backup_problem,
        }
    }
}

fn display(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

#[cfg(test)]
mod tests {
    use std::fs;

    use super::*;
    use crate::services::test_support::NOW;
    use crate::storage::backups::BackupFailure;
    use crate::storage::migrations::{MIGRATIONS, latest_version};
    use crate::storage::test_support::{file_at_version, schema_version_of};

    struct Fixture {
        dir: tempfile::TempDir,
    }

    impl Fixture {
        fn new() -> Self {
            Self {
                dir: tempfile::tempdir().unwrap(),
            }
        }

        /// A fresh `AppState`, as after a restart of the app.
        fn start_app(&self) -> AppState {
            AppState::load(&self.dir.path().join("config"))
        }

        fn file(&self, name: &str) -> PathBuf {
            self.dir.path().join(name)
        }
    }

    fn info(path: &Path) -> DatabaseInfo {
        DatabaseInfo {
            path: path.to_string_lossy().into_owned(),
            file_name: path.file_name().unwrap().to_string_lossy().into_owned(),
            backup_problem: None,
        }
    }

    #[test]
    fn starts_without_a_file_when_none_is_remembered() {
        let app = Fixture::new();

        assert_eq!(open_remembered(&app.start_app(), NOW), DatabaseStatus::None);
    }

    #[test]
    fn a_created_file_is_opened_again_after_a_restart() {
        let app = Fixture::new();
        let path = app.file("elevgennemgang.sqlite");

        let created = open(&app.start_app(), &path, OpenMode::Create, NOW).unwrap();

        assert_eq!(created, info(&path));
        assert_eq!(
            open_remembered(&app.start_app(), NOW),
            DatabaseStatus::Open(info(&path))
        );
    }

    #[test]
    fn an_opened_file_is_remembered_instead_of_the_previous_one() {
        let app = Fixture::new();
        let first = app.file("første.sqlite");
        let second = app.file("anden.sqlite");
        let state = app.start_app();
        open(&state, &first, OpenMode::Create, NOW).unwrap();
        open(&state, &second, OpenMode::Create, NOW).unwrap();

        open(&state, &first, OpenMode::Existing, NOW).unwrap();

        assert_eq!(
            open_remembered(&state, NOW),
            DatabaseStatus::Open(info(&first))
        );
        assert_eq!(
            open_remembered(&app.start_app(), NOW),
            DatabaseStatus::Open(info(&first))
        );
    }

    #[test]
    fn a_missing_remembered_file_is_reported_and_not_created() {
        let app = Fixture::new();
        let path = app.file("elevgennemgang.sqlite");
        open(&app.start_app(), &path, OpenMode::Create, NOW).unwrap();
        fs::remove_file(&path).unwrap();

        let status = open_remembered(&app.start_app(), NOW);

        assert_eq!(
            status,
            DatabaseStatus::Failed {
                path: path.to_string_lossy().into_owned(),
                error: AppError::NotFound,
            }
        );
        assert!(!path.exists());
    }

    #[test]
    fn a_failed_open_keeps_the_previous_file_open_and_remembered() {
        let app = Fixture::new();
        let good = app.file("elevgennemgang.sqlite");
        let missing = app.file("findes-ikke.sqlite");
        let state = app.start_app();
        open(&state, &good, OpenMode::Create, NOW).unwrap();

        let result = open(&state, &missing, OpenMode::Existing, NOW);

        assert_eq!(result, Err(AppError::NotFound));
        assert_eq!(
            open_remembered(&state, NOW),
            DatabaseStatus::Open(info(&good))
        );
        assert_eq!(
            open_remembered(&app.start_app(), NOW),
            DatabaseStatus::Open(info(&good))
        );
    }

    #[test]
    fn an_older_file_is_backed_up_before_it_is_migrated() {
        let app = Fixture::new();
        let path = app.file("elevgennemgang.sqlite");
        file_at_version(&path, 1);

        let opened = open(&app.start_app(), &path, OpenMode::Existing, NOW).unwrap();

        assert_eq!(opened.backup_problem, None);
        let copy = app
            .file("elevgennemgang-sikkerhedskopier")
            .join("elevgennemgang-2026-12-09-140512.sqlite");
        assert_eq!(schema_version_of(&copy), 1, "the file as it was");
        assert_eq!(schema_version_of(&path), latest_version(MIGRATIONS));
    }

    #[test]
    fn a_file_from_before_staff_is_backed_up_before_it_gets_the_staff_tables() {
        let app = Fixture::new();
        let path = app.file("elevgennemgang.sqlite");
        file_at_version(&path, 3);

        open(&app.start_app(), &path, OpenMode::Existing, NOW).unwrap();

        let copy = app
            .file("elevgennemgang-sikkerhedskopier")
            .join("elevgennemgang-2026-12-09-140512.sqlite");
        assert_eq!(schema_version_of(&copy), 3, "the file as it was");
        assert_eq!(schema_version_of(&path), latest_version(MIGRATIONS));
    }

    #[test]
    fn a_file_from_before_individual_reviews_is_backed_up_with_its_reviews() {
        let app = Fixture::new();
        let path = app.file("elevgennemgang.sqlite");
        file_at_version(&path, 4);
        rusqlite::Connection::open(&path)
            .unwrap()
            .execute_batch(
                "INSERT INTO students (name, start_month) VALUES ('Mads Hansen', '2025-08-01');
                 INSERT INTO reviews (held_on) VALUES ('2026-12-09');
                 INSERT INTO review_participants (review_id, student_id) VALUES (1, 1);
                 INSERT INTO entries (review_id, student_id, wellbeing_colour, wellbeing_text)
                     VALUES (1, 1, 'green', 'Trives.');",
            )
            .unwrap();

        open(&app.start_app(), &path, OpenMode::Existing, NOW).unwrap();

        let copy = app
            .file("elevgennemgang-sikkerhedskopier")
            .join("elevgennemgang-2026-12-09-140512.sqlite");
        let reviews_in = |file: &Path| -> rusqlite::Result<i64> {
            rusqlite::Connection::open(file)?
                .query_row("SELECT count(*) FROM reviews", [], |row| row.get(0))
        };
        assert_eq!(reviews_in(&copy), Ok(1), "the copy holds the review");
        assert!(reviews_in(&path).is_err(), "the file has none");
        let held_on: String = rusqlite::Connection::open(&path)
            .unwrap()
            .query_row("SELECT held_on FROM entries", [], |row| row.get(0))
            .unwrap();
        assert_eq!(held_on, "2026-12-09");
    }

    #[test]
    fn a_failed_backup_before_a_migration_comes_with_the_opened_file() {
        let app = Fixture::new();
        let path = app.file("elevgennemgang.sqlite");
        file_at_version(&path, 1);
        let folder = app.file("elevgennemgang-sikkerhedskopier");
        fs::write(&folder, "a file where the folder should be").unwrap();

        let opened = open(&app.start_app(), &path, OpenMode::Existing, NOW).unwrap();

        assert_eq!(
            opened.backup_problem,
            Some(BackupProblem {
                folder: folder.to_string_lossy().into_owned(),
                reason: BackupFailure::Failed,
            })
        );
        assert_eq!(
            schema_version_of(&path),
            latest_version(MIGRATIONS),
            "migrated anyway"
        );
    }

    #[test]
    fn opening_a_file_that_needs_no_migration_makes_no_backup() {
        let app = Fixture::new();
        let path = app.file("elevgennemgang.sqlite");
        open(&app.start_app(), &path, OpenMode::Create, NOW).unwrap();

        open(&app.start_app(), &path, OpenMode::Existing, NOW).unwrap();

        assert!(!app.file("elevgennemgang-sikkerhedskopier").exists());
    }

    #[test]
    fn an_opened_file_reaches_the_interface_with_any_backup_problem() {
        let info = DatabaseInfo::of(
            Path::new("/data/elevgennemgang.sqlite"),
            Some(BackupProblem {
                folder: "C:\\Data\\elevgennemgang-sikkerhedskopier".into(),
                reason: BackupFailure::Failed,
            }),
        );

        assert_eq!(
            serde_json::to_value(DatabaseStatus::Open(info)).unwrap(),
            serde_json::json!({
                "status": "open",
                "path": "/data/elevgennemgang.sqlite",
                "fileName": "elevgennemgang.sqlite",
                "backupProblem": {
                    "folder": "C:\\Data\\elevgennemgang-sikkerhedskopier",
                    "reason": "failed",
                },
            })
        );
    }
}
