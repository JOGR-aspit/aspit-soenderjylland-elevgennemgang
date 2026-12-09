//! Which database file the app uses: opening the remembered file at startup,
//! and creating or opening a file the user picked.

use std::path::{Path, PathBuf};

use serde::Serialize;

use crate::error::AppError;
use crate::state::{AppState, OpenDatabase};
use crate::storage::database::{Database, OpenMode};

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DatabaseInfo {
    pub path: String,
    pub file_name: String,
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
pub fn open_remembered(state: &AppState) -> DatabaseStatus {
    if let Some(open) = state.database().as_ref() {
        return DatabaseStatus::Open(DatabaseInfo::of(&open.path));
    }
    let Some(path) = state.config().database_path.clone() else {
        return DatabaseStatus::None;
    };
    match Database::open(&path, OpenMode::Existing) {
        Ok(database) => DatabaseStatus::Open(keep_open(state, path, database)),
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
pub fn open(state: &AppState, path: &Path, mode: OpenMode) -> Result<DatabaseInfo, AppError> {
    let database = Database::open(path, mode).inspect_err(|error| {
        log::warn!("could not open the chosen file ({mode:?}): {error}");
    })?;
    let info = keep_open(state, path.to_path_buf(), database);
    state.update_config(|config| config.database_path = Some(path.to_path_buf()));
    Ok(info)
}

/// Makes `database` the open file, closing the previous one.
fn keep_open(state: &AppState, path: PathBuf, database: Database) -> DatabaseInfo {
    let info = DatabaseInfo::of(&path);
    *state.database() = Some(OpenDatabase { path, database });
    info
}

impl DatabaseInfo {
    fn of(path: &Path) -> Self {
        Self {
            path: display(path),
            file_name: path
                .file_name()
                .map_or_else(|| display(path), |name| name.to_string_lossy().into_owned()),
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
        }
    }

    #[test]
    fn starts_without_a_file_when_none_is_remembered() {
        let app = Fixture::new();

        assert_eq!(open_remembered(&app.start_app()), DatabaseStatus::None);
    }

    #[test]
    fn a_created_file_is_opened_again_after_a_restart() {
        let app = Fixture::new();
        let path = app.file("elevgennemgang.sqlite");

        let created = open(&app.start_app(), &path, OpenMode::Create).unwrap();

        assert_eq!(created, info(&path));
        assert_eq!(
            open_remembered(&app.start_app()),
            DatabaseStatus::Open(info(&path))
        );
    }

    #[test]
    fn an_opened_file_is_remembered_instead_of_the_previous_one() {
        let app = Fixture::new();
        let first = app.file("første.sqlite");
        let second = app.file("anden.sqlite");
        let state = app.start_app();
        open(&state, &first, OpenMode::Create).unwrap();
        open(&state, &second, OpenMode::Create).unwrap();

        open(&state, &first, OpenMode::Existing).unwrap();

        assert_eq!(open_remembered(&state), DatabaseStatus::Open(info(&first)));
        assert_eq!(
            open_remembered(&app.start_app()),
            DatabaseStatus::Open(info(&first))
        );
    }

    #[test]
    fn a_missing_remembered_file_is_reported_and_not_created() {
        let app = Fixture::new();
        let path = app.file("elevgennemgang.sqlite");
        open(&app.start_app(), &path, OpenMode::Create).unwrap();
        fs::remove_file(&path).unwrap();

        let status = open_remembered(&app.start_app());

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
        open(&state, &good, OpenMode::Create).unwrap();

        let result = open(&state, &missing, OpenMode::Existing);

        assert_eq!(result, Err(AppError::NotFound));
        assert_eq!(open_remembered(&state), DatabaseStatus::Open(info(&good)));
        assert_eq!(
            open_remembered(&app.start_app()),
            DatabaseStatus::Open(info(&good))
        );
    }
}
