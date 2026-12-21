//! Numbered schema migrations, tracked with `PRAGMA user_version`.

use rusqlite::Connection;

use crate::error::AppError;
use crate::storage::sqlite_errors;

/// The schema migrations, oldest first. Migration number `n` (counting from 1)
/// brings a file to schema version `n`. A feature adds its tables by appending
/// a migration; a migration that has shipped is never edited. Migrations must
/// not contain transaction statements, because each one runs in a transaction.
pub const MIGRATIONS: &[&str] = &[
    include_str!("migrations/0001_students.sql"),
    include_str!("migrations/0002_reviews.sql"),
    include_str!("migrations/0003_ratings.sql"),
    include_str!("migrations/0004_staff.sql"),
    include_str!("migrations/0005_individual_entries.sql"),
];

/// The schema version a file has after all `migrations` have run.
pub fn latest_version(migrations: &[&str]) -> i64 {
    i64::try_from(migrations.len()).expect("fewer migrations than i64::MAX")
}

pub fn schema_version(conn: &Connection) -> rusqlite::Result<i64> {
    conn.pragma_query_value(None, "user_version", |row| row.get(0))
}

/// Runs the migrations the file has not had yet, in order, each in its own
/// transaction. Stops at the first failure, so the file stays at the last
/// version that succeeded.
pub fn run_pending(conn: &mut Connection, migrations: &[&str]) -> Result<(), AppError> {
    let current = schema_version(conn).map_err(|error| sqlite_errors::on_read(&error))?;
    for (version, sql) in (1..).zip(migrations) {
        if version > current {
            run_one(conn, version, sql).map_err(|error| {
                sqlite_errors::on_write(&error, AppError::MigrationFailed { version })
            })?;
        }
    }
    Ok(())
}

fn run_one(conn: &mut Connection, version: i64, sql: &str) -> rusqlite::Result<()> {
    let transaction = conn.transaction()?;
    transaction.execute_batch(sql)?;
    transaction.pragma_update(None, "user_version", version)?;
    transaction.commit()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::test_support::{schema_version, table_exists};

    const TWO_MIGRATIONS: &[&str] = &[
        "CREATE TABLE first (id INTEGER PRIMARY KEY);",
        "CREATE TABLE second (id INTEGER PRIMARY KEY);",
    ];

    fn open_temp_database() -> (tempfile::TempDir, std::path::PathBuf, Connection) {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("test.sqlite");
        let conn = Connection::open(&path).unwrap();
        (dir, path, conn)
    }

    #[test]
    fn migrates_an_empty_database_to_the_newest_version() {
        let (_dir, _path, mut conn) = open_temp_database();

        run_pending(&mut conn, TWO_MIGRATIONS).unwrap();

        assert_eq!(schema_version(&conn), 2);
        assert!(table_exists(&conn, "first"));
        assert!(table_exists(&conn, "second"));
    }

    #[test]
    fn runs_only_the_migrations_the_file_has_not_had() {
        let (_dir, _path, mut conn) = open_temp_database();
        run_pending(&mut conn, &TWO_MIGRATIONS[..1]).unwrap();

        // Running the first migration again would fail, because its table exists.
        run_pending(&mut conn, TWO_MIGRATIONS).unwrap();

        assert_eq!(schema_version(&conn), 2);
        assert!(table_exists(&conn, "second"));
    }

    #[test]
    fn a_failing_migration_leaves_the_file_at_the_previous_version() {
        let (_dir, path, mut conn) = open_temp_database();
        let migrations = [
            "CREATE TABLE first (id INTEGER PRIMARY KEY);",
            "CREATE TABLE second (id INTEGER PRIMARY KEY); THIS IS NOT SQL;",
            "CREATE TABLE third (id INTEGER PRIMARY KEY);",
        ];

        let result = run_pending(&mut conn, &migrations);
        drop(conn);

        assert_eq!(result, Err(AppError::MigrationFailed { version: 2 }));
        let reopened = Connection::open(&path).unwrap();
        assert_eq!(schema_version(&reopened), 1);
        assert!(table_exists(&reopened, "first"));
        assert!(
            !table_exists(&reopened, "second"),
            "the failed migration was rolled back"
        );
        assert!(
            !table_exists(&reopened, "third"),
            "later migrations did not run"
        );
    }

    #[test]
    fn the_newest_version_is_the_number_of_migrations() {
        assert_eq!(latest_version(&[]), 0);
        assert_eq!(latest_version(TWO_MIGRATIONS), 2);
    }
}
