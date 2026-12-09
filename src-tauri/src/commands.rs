//! The commands the interface calls. Each one parses its input, calls one
//! service function and returns the result or a typed error.

use std::path::PathBuf;

use tauri::State;

use crate::error::AppError;
use crate::services::database_file::{self, DatabaseInfo, DatabaseStatus};
use crate::services::settings;
use crate::state::AppState;
use crate::storage::config::Theme;
use crate::storage::database::OpenMode;

#[tauri::command(async)]
pub fn open_remembered_database(state: State<'_, AppState>) -> DatabaseStatus {
    database_file::open_remembered(&state)
}

#[tauri::command(async)]
pub fn create_database(
    state: State<'_, AppState>,
    path: PathBuf,
) -> Result<DatabaseInfo, AppError> {
    database_file::open(&state, &path, OpenMode::Create)
}

#[tauri::command(async)]
pub fn open_database(state: State<'_, AppState>, path: PathBuf) -> Result<DatabaseInfo, AppError> {
    database_file::open(&state, &path, OpenMode::Existing)
}

#[tauri::command(async)]
pub fn set_theme(state: State<'_, AppState>, theme: Theme) {
    settings::set_theme(&state, theme);
}
