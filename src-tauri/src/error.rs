use serde::Serialize;

/// Every error the core reports to the interface.
///
/// The interface receives only the `kind` and turns it into Danish text, so
/// the messages here are for the log and never contain student data.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum AppError {
    #[error("the file does not exist")]
    NotFound,
    #[error("the file is not an Elevgennemgang database")]
    NotElevgennemgang,
    #[error("the file was made by a newer version of the app")]
    NewerVersion,
    #[error("migration to schema version {version} failed")]
    MigrationFailed {
        #[serde(skip)]
        version: i64,
    },
    #[error("the file or its folder cannot be written")]
    CannotWrite,
    #[error("the file cannot be opened")]
    CannotOpen,
    #[error("no file is open")]
    NoFileOpen,
    #[error("the student does not exist")]
    StudentNotFound,
    #[error("the staff member does not exist")]
    StaffNotFound,
    /// A change to an entry that is not the student's latest, which only a
    /// mistake in the interface can send (features/individual-reviews.md).
    #[error("the entry is not the student's latest")]
    EntryClosed,
    #[error("the entry is longer than the limits allow")]
    InvalidEntry,
    /// The path is the copy's, so the user can see which program holds it.
    #[error("a backup copy could not be deleted")]
    BackupNotDeleted { path: String },
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serialises_as_kind_only() {
        let json = serde_json::to_value(AppError::MigrationFailed { version: 3 }).unwrap();
        assert_eq!(json, serde_json::json!({ "kind": "migrationFailed" }));

        let json = serde_json::to_value(AppError::NotElevgennemgang).unwrap();
        assert_eq!(json, serde_json::json!({ "kind": "notElevgennemgang" }));
    }

    #[test]
    fn a_backup_that_was_not_deleted_is_named() {
        let error = AppError::BackupNotDeleted {
            path: "C:\\Data\\kopi.sqlite".into(),
        };

        assert_eq!(
            serde_json::to_value(error).unwrap(),
            serde_json::json!({ "kind": "backupNotDeleted", "path": "C:\\Data\\kopi.sqlite" })
        );
    }
}
