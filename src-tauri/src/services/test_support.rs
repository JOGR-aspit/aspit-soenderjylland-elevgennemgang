//! Setup shared by the service tests.

use std::path::{Path, PathBuf};

use crate::services::database_file;
use crate::state::AppState;
use crate::storage::database::OpenMode;

/// The app with a new, empty file open, in a folder that is removed when
/// the returned `TempDir` is dropped.
pub fn app_with_new_file() -> (tempfile::TempDir, AppState) {
    let dir = tempfile::tempdir().unwrap();
    let state = AppState::load(&config_dir(dir.path()));
    database_file::open(&state, &database_path(dir.path()), OpenMode::Create).unwrap();
    (dir, state)
}

/// Where `app_with_new_file` keeps the app configuration.
pub fn config_dir(dir: &Path) -> PathBuf {
    dir.join("config")
}

fn database_path(dir: &Path) -> PathBuf {
    dir.join("elevgennemgang.sqlite")
}

/// Makes every insert, update and delete on `tables` fail until dropped,
/// with triggers added through a second connection. Works on every
/// platform, so the tests that use it also run in CI on Windows.
pub struct FailingWrites {
    conn: rusqlite::Connection,
    triggers: Vec<String>,
}

impl FailingWrites {
    pub fn start(dir: &Path, tables: &[&str]) -> Self {
        let conn = rusqlite::Connection::open(database_path(dir)).unwrap();
        let mut triggers = Vec::new();
        for table in tables {
            for action in ["INSERT", "UPDATE", "DELETE"] {
                let trigger = format!("fail_{action}_{table}");
                conn.execute_batch(&format!(
                    "CREATE TRIGGER {trigger} BEFORE {action} ON {table}
                         BEGIN SELECT RAISE(ABORT, 'writes fail in this test'); END;"
                ))
                .unwrap();
                triggers.push(trigger);
            }
        }
        Self { conn, triggers }
    }
}

impl Drop for FailingWrites {
    fn drop(&mut self) {
        for trigger in &self.triggers {
            let _ = self.conn.execute_batch(&format!("DROP TRIGGER {trigger};"));
        }
    }
}
