use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, PoisonError};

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
    #[expect(
        dead_code,
        reason = "read by the features that add data, from milestone 2; held now so the file stays open"
    )]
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
