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
    #[error("the student does not exist or does not take part in the review")]
    StudentNotFound,
    #[error("the review does not exist or a newer review has started")]
    ReviewClosed,
    #[error("the entry is longer than the limits allow")]
    InvalidEntry,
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
}
