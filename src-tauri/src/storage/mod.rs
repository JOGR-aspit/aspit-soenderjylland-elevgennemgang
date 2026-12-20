//! Persistence: the database file, its migrations and backups, the app
//! configuration file and the PDF export.

pub mod backups;
pub mod config;
pub mod database;
pub mod migrations;
pub mod pdf;
pub mod photos;
pub mod reviews;
mod sqlite_errors;
pub mod staff;
pub mod students;

#[cfg(test)]
pub mod test_support {
    use std::path::Path;

    use rusqlite::Connection;

    use crate::storage::database::{Database, OpenMode};
    use crate::storage::migrations::MIGRATIONS;

    /// Creates an Elevgennemgang file at `path` as an older version of the
    /// app left it: with the first `version` migrations.
    pub fn file_at_version(path: &Path, version: usize) {
        drop(
            Database::open_with_migrations(path, OpenMode::Create, &MIGRATIONS[..version], |_| {})
                .unwrap(),
        );
    }

    pub fn schema_version_of(path: &Path) -> i64 {
        schema_version(&Connection::open(path).unwrap())
    }

    pub fn schema_version(conn: &Connection) -> i64 {
        crate::storage::migrations::schema_version(conn).unwrap()
    }

    pub fn table_exists(conn: &Connection, name: &str) -> bool {
        conn.query_row(
            "SELECT count(*) FROM sqlite_schema WHERE type = 'table' AND name = ?1",
            [name],
            |row| row.get::<_, i64>(0),
        )
        .unwrap()
            == 1
    }
}
