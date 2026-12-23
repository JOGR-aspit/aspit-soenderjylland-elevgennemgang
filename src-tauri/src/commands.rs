//! The commands the interface calls. Each one parses its input, calls one
//! service function and returns the result or a typed error.

use std::path::PathBuf;

use chrono::{NaiveDate, NaiveDateTime};
use tauri::State;

use crate::domain::reviews::Entry;
use crate::error::AppError;
use crate::services::action_points::{self, ActionPointList};
use crate::services::database_file::{self, DatabaseInfo, DatabaseStatus};
use crate::services::gdpr;
use crate::services::history::{self, History};
use crate::services::overview::{self, Overview};
use crate::services::reviews::{self, DateOutcome, ReviewPage, SaveAnswer};
use crate::services::settings;
use crate::services::staff::{
    self, PhotoOutcome, StaffDeletionWarning, StaffInput, StaffMember, StaffSaveOutcome,
};
use crate::services::students::{self, SaveOutcome, StudentInput, StudentList};
use crate::services::updates;
use crate::state::AppState;
use crate::storage::config::Theme;
use crate::storage::database::OpenMode;
use crate::storage::pdf::PdfDocument;
use crate::updater::GithubReleases;

/// The version of an update to install now, before any file is opened.
#[tauri::command(async)]
pub fn find_update(
    state: State<'_, AppState>,
    releases: State<'_, GithubReleases>,
) -> Option<String> {
    updates::find(&state, releases.inner(), today())
}

/// Installs the update `find_update` found. Answers only if the app is still
/// open, because it was not installed.
#[tauri::command(async)]
pub fn install_update(state: State<'_, AppState>, releases: State<'_, GithubReleases>) {
    updates::install(&state, releases.inner(), today());
}

#[tauri::command(async)]
pub fn open_remembered_database(state: State<'_, AppState>) -> DatabaseStatus {
    database_file::open_remembered(&state, now())
}

#[tauri::command(async)]
pub fn create_database(
    state: State<'_, AppState>,
    path: PathBuf,
) -> Result<DatabaseInfo, AppError> {
    database_file::open(&state, &path, OpenMode::Create, now())
}

#[tauri::command(async)]
pub fn open_database(state: State<'_, AppState>, path: PathBuf) -> Result<DatabaseInfo, AppError> {
    database_file::open(&state, &path, OpenMode::Existing, now())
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
    students::add(&state, &student, allow_same_name, now())
}

#[tauri::command(async)]
pub fn update_student(
    state: State<'_, AppState>,
    id: i64,
    student: StudentInput,
    allow_same_name: bool,
) -> Result<SaveOutcome, AppError> {
    students::update(&state, id, &student, allow_same_name, now())
}

#[tauri::command(async)]
pub fn archive_student(state: State<'_, AppState>, id: i64) -> Result<StudentList, AppError> {
    students::archive(&state, id, now())
}

#[tauri::command(async)]
pub fn restore_student(state: State<'_, AppState>, id: i64) -> Result<StudentList, AppError> {
    students::restore(&state, id, now())
}

#[tauri::command(async)]
pub fn list_staff(state: State<'_, AppState>) -> Result<Vec<StaffMember>, AppError> {
    staff::list(&state)
}

#[tauri::command(async)]
pub fn add_staff(
    state: State<'_, AppState>,
    staff: StaffInput,
) -> Result<StaffSaveOutcome, AppError> {
    staff::add(&state, &staff, now())
}

#[tauri::command(async)]
pub fn update_staff(
    state: State<'_, AppState>,
    id: i64,
    staff: StaffInput,
) -> Result<StaffSaveOutcome, AppError> {
    staff::update(&state, id, &staff, now())
}

#[tauri::command(async)]
pub fn set_staff_photo(
    state: State<'_, AppState>,
    id: i64,
    path: PathBuf,
) -> Result<PhotoOutcome, AppError> {
    staff::set_photo(&state, id, &path, now())
}

#[tauri::command(async)]
pub fn remove_staff_photo(
    state: State<'_, AppState>,
    id: i64,
) -> Result<Vec<StaffMember>, AppError> {
    staff::remove_photo(&state, id, now())
}

#[tauri::command(async)]
pub fn staff_deletion_warning(
    state: State<'_, AppState>,
    id: i64,
) -> Result<StaffDeletionWarning, AppError> {
    staff::deletion_warning(&state, id)
}

#[tauri::command(async)]
pub fn delete_staff(state: State<'_, AppState>, id: i64) -> Result<Vec<StaffMember>, AppError> {
    staff::delete(&state, id, now())
}

#[tauri::command(async)]
pub fn set_focus(
    state: State<'_, AppState>,
    student_id: i64,
    staff_ids: Vec<i64>,
) -> Result<(), AppError> {
    staff::set_focus(&state, student_id, &staff_ids, now())
}

#[tauri::command(async)]
pub fn review_page(state: State<'_, AppState>) -> Result<ReviewPage, AppError> {
    reviews::page(&state, today())
}

/// `today` is the date the review screen was read on, which the answer's
/// student list is for; the core gave it with the page.
#[tauri::command(async)]
pub fn save_entry(
    state: State<'_, AppState>,
    student_id: i64,
    held_on: NaiveDate,
    stored: bool,
    entry: Entry,
    today: NaiveDate,
) -> Result<SaveAnswer, AppError> {
    reviews::save_entry(&state, student_id, held_on, stored, entry, today, now())
}

/// `today` is the date the review screen was read on, as for `save_entry`.
#[tauri::command(async)]
pub fn change_entry_date(
    state: State<'_, AppState>,
    student_id: i64,
    held_on: NaiveDate,
    date: NaiveDate,
    today: NaiveDate,
) -> Result<DateOutcome, AppError> {
    reviews::change_entry_date(&state, student_id, held_on, date, today, now())
}

#[tauri::command(async)]
pub fn overview(state: State<'_, AppState>) -> Result<Overview, AppError> {
    overview::overview(&state, today())
}

#[tauri::command(async)]
pub fn student_history(state: State<'_, AppState>, student_id: i64) -> Result<History, AppError> {
    history::history(&state, student_id, today())
}

#[tauri::command(async)]
pub fn action_point_list(state: State<'_, AppState>) -> Result<Option<ActionPointList>, AppError> {
    action_points::action_point_list(&state, today())
}

#[tauri::command(async)]
pub fn delete_student(state: State<'_, AppState>, id: i64) -> Result<(), AppError> {
    gdpr::delete_student(&state, id, now())
}

#[tauri::command(async)]
pub fn save_pdf(path: PathBuf, document: PdfDocument) -> Result<String, AppError> {
    gdpr::save_pdf(&path, &document)
}

/// The name of the event that tells the interface a backup failed during a
/// change (`AppState::report_backup_problem`).
pub const BACKUP_FAILED_EVENT: &str = "backup-failed";

/// Today on the computer's calendar. Semesters, the day a student became a
/// former student and the latest review date follow the local date, not UTC.
fn today() -> NaiveDate {
    now().date()
}

/// The local date and time, for changes: their date is today, and a backup
/// made before them is named after the time.
fn now() -> NaiveDateTime {
    chrono::Local::now().naive_local()
}
