use std::io;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, PoisonError};

use crate::error::AppError;
use crate::storage::backups::BackupProblem;
use crate::storage::config::{AppConfig, ConfigFile};
use crate::storage::database::Database;

/// Everything the core holds while the app runs: the open database file, if
/// any, and the app configuration.
pub struct AppState {
    database: Mutex<Option<OpenDatabase>>,
    config: Mutex<AppConfig>,
    config_file: ConfigFile,
    report_backup_problem: Box<dyn Fn(&BackupProblem) + Send + Sync>,
}

/// The open file and its session, which lasts until the app closes or
/// another file is opened.
#[derive(Debug)]
pub struct OpenDatabase {
    pub path: PathBuf,
    pub database: Database,
    /// The session's backup has been made, or tried: a failed backup is
    /// tried again in the next session, not at every change.
    pub backed_up: bool,
}

impl AppState {
    pub fn load(config_dir: &Path) -> Self {
        let config_file = ConfigFile::in_dir(config_dir);
        Self {
            database: Mutex::new(None),
            config: Mutex::new(config_file.load()),
            config_file,
            report_backup_problem: Box::new(|_| {}),
        }
    }

    /// Where a backup that failed during a change is reported: in the app,
    /// to the interface, which has no answer of its own to carry it.
    #[must_use]
    pub fn reporting_backup_problems_to(
        self,
        report: impl Fn(&BackupProblem) + Send + Sync + 'static,
    ) -> Self {
        Self {
            report_backup_problem: Box::new(report),
            ..self
        }
    }

    pub fn report_backup_problem(&self, problem: &BackupProblem) {
        (self.report_backup_problem)(problem);
    }

    fn database(&self) -> MutexGuard<'_, Option<OpenDatabase>> {
        self.database.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Where the open file is, if one is open.
    pub fn open_path(&self) -> Option<PathBuf> {
        self.database().as_ref().map(|open| open.path.clone())
    }

    /// Makes `database` the open file, in place of any other, and starts its
    /// session: no backup has been made in it yet.
    pub fn open_file(&self, path: PathBuf, database: Database) {
        *self.database() = Some(OpenDatabase {
            path,
            database,
            backed_up: false,
        });
    }

    /// Runs `work` with the open file to read it.
    pub fn with_database<T>(
        &self,
        work: impl FnOnce(&Database) -> Result<T, AppError>,
    ) -> Result<T, AppError> {
        let open = self.database();
        let open = open.as_ref().ok_or(AppError::NoFileOpen)?;
        work(&open.database)
    }

    /// Runs `work` with the open file and its session, to change the file:
    /// held for the whole call, so a check and the write that follows it
    /// see the same data. The storage methods that write need the mutable
    /// borrow, so no change can go through `with_database`. Changes go
    /// through `services::backup::change_file`, which makes the session's
    /// backup first.
    pub fn with_open_file<T>(
        &self,
        work: impl FnOnce(&mut OpenDatabase) -> Result<T, AppError>,
    ) -> Result<T, AppError> {
        let mut open = self.database();
        work(open.as_mut().ok_or(AppError::NoFileOpen)?)
    }

    pub fn config(&self) -> MutexGuard<'_, AppConfig> {
        self.config.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Changes the configuration and writes it to disk. A failed write is
    /// logged and otherwise ignored: the change still applies for this run,
    /// and there is nothing the user could do about an unwritable app folder.
    pub fn update_config(&self, change: impl FnOnce(&mut AppConfig)) {
        if let Err(error) = self.save_config(change) {
            log::error!("could not save the app configuration: {:?}", error.kind());
        }
    }

    /// Changes the configuration as `update_config` does, for a caller that
    /// must not go on when it could not be written.
    pub fn save_config(&self, change: impl FnOnce(&mut AppConfig)) -> io::Result<()> {
        let mut config = self.config();
        change(&mut config);
        self.config_file.save(&config)
    }
}
