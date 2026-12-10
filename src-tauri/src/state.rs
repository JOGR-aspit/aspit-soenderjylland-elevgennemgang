use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, PoisonError};

use crate::error::AppError;
use crate::storage::config::{AppConfig, ConfigFile};
use crate::storage::database::Database;

/// Everything the core holds while the app runs: the open database file, if
/// any, and the app configuration.
#[derive(Debug)]
pub struct AppState {
    database: Mutex<Option<OpenDatabase>>,
    config: Mutex<AppConfig>,
    config_file: ConfigFile,
}

#[derive(Debug)]
pub struct OpenDatabase {
    pub path: PathBuf,
    pub database: Database,
}

impl AppState {
    pub fn load(config_dir: &Path) -> Self {
        let config_file = ConfigFile::in_dir(config_dir);
        Self {
            database: Mutex::new(None),
            config: Mutex::new(config_file.load()),
            config_file,
        }
    }

    pub fn database(&self) -> MutexGuard<'_, Option<OpenDatabase>> {
        self.database.lock().unwrap_or_else(PoisonError::into_inner)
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

    /// Runs `work` with the open file to change it, holding it for the whole
    /// call so a check and the write that follows it see the same data. The
    /// storage methods that write need the mutable borrow, so no change can
    /// go through `with_database`.
    pub fn change<T>(
        &self,
        work: impl FnOnce(&mut Database) -> Result<T, AppError>,
    ) -> Result<T, AppError> {
        let mut open = self.database();
        let open = open.as_mut().ok_or(AppError::NoFileOpen)?;
        work(&mut open.database)
    }

    pub fn config(&self) -> MutexGuard<'_, AppConfig> {
        self.config.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Changes the configuration and writes it to disk. A failed write is
    /// logged and otherwise ignored: the change still applies for this run,
    /// and there is nothing the user could do about an unwritable app folder.
    pub fn update_config(&self, change: impl FnOnce(&mut AppConfig)) {
        let mut config = self.config();
        change(&mut config);
        if let Err(error) = self.config_file.save(&config) {
            log::error!("could not save the app configuration: {:?}", error.kind());
        }
    }
}
