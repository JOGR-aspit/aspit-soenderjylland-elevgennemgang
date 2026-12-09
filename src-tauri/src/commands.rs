//! The commands the interface calls. Each one parses its input, calls one
//! service function and returns the result or a typed error.

use std::path::PathBuf;

use chrono::NaiveDate;
use tauri::State;

use crate::error::AppError;
use crate::services::database_file::{self, DatabaseInfo, DatabaseStatus};
use crate::services::settings;
use crate::services::students::{self, SaveOutcome, StudentInput, StudentList};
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

#[tauri::command(async)]
pub fn list_students(state: State<'_, AppState>) -> Result<StudentList, AppError> {
    students::list(&state, today())
}

#[tauri::command(async)]
pub fn add_student(
    state: State<'_, AppState>,
    student: StudentInput,
    allow_same_name: bool,
) -> Result<SaveOutcome, AppError> {
    students::add(&state, &student, allow_same_name, today())
}

#[tauri::command(async)]
pub fn update_student(
    state: State<'_, AppState>,
    id: i64,
    student: StudentInput,
    allow_same_name: bool,
) -> Result<SaveOutcome, AppError> {
    students::update(&state, id, &student, allow_same_name, today())
}

#[tauri::command(async)]
pub fn archive_student(state: State<'_, AppState>, id: i64) -> Result<StudentList, AppError> {
    students::archive(&state, id, today())
}

#[tauri::command(async)]
pub fn restore_student(state: State<'_, AppState>, id: i64) -> Result<StudentList, AppError> {
    students::restore(&state, id, today())
}

/// Today on the computer's calendar. Semesters and the day a student became
/// a former student follow the local date, not UTC.
fn today() -> NaiveDate {
    chrono::Local::now().date_naive()
}
