//! Turns SQLite errors into the error kinds the interface understands.
//!
//! Only SQLite's numeric error codes are logged, never its messages, so no
//! text from the file can reach the log.

use rusqlite::ErrorCode;

use crate::error::AppError;

/// For a failure while reading the file's header or schema.
pub fn on_read(error: &rusqlite::Error) -> AppError {
    log_code("reading the file", error);
    match error.sqlite_error_code() {
        Some(ErrorCode::NotADatabase) => AppError::NotElevgennemgang,
        _ => AppError::CannotOpen,
    }
}

/// For a failure while changing the file. Gives `CannotWrite` when the file
/// or its folder cannot be written, and `otherwise` for any other failure.
pub fn on_write(error: &rusqlite::Error, otherwise: AppError) -> AppError {
    log_code("writing the file", error);
    match error.sqlite_error_code() {
        Some(ErrorCode::ReadOnly | ErrorCode::CannotOpen | ErrorCode::PermissionDenied) => {
            AppError::CannotWrite
        }
        _ => otherwise,
    }
}

fn log_code(step: &str, error: &rusqlite::Error) {
    match error.sqlite_error() {
        Some(sqlite) => log::warn!("SQLite error {} while {step}", sqlite.extended_code),
        None => log::warn!("non-SQLite database error while {step}"),
    }
}
