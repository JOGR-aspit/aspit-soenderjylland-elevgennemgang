//! Opening the database file: identity and version checks, connection
//! settings and migrations.

use std::path::Path;

use rusqlite::{Connection, MAIN_DB, OpenFlags, TransactionBehavior};

use crate::error::AppError;
use crate::storage::migrations::{self, MIGRATIONS, latest_version, schema_version};
use crate::storage::sqlite_errors;

/// Marks a SQLite file as an Elevgennemgang file: the ASCII letters "ELVG".
pub const APPLICATION_ID: i32 = 0x454C_5647;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum OpenMode {
    /// Open a file that must already exist.
    Existing,
    /// Create the file if it does not exist. An existing file is opened under
    /// the same rules as `Existing`, never overwritten.
    Create,
}

/// An open, checked and migrated Elevgennemgang database file.
#[derive(Debug)]
pub struct Database {
    /// Used by the table modules next to this one, such as `storage::students`.
    pub(super) conn: Connection,
}

impl Database {
    /// Opens, checks and migrates the file. `before_migrating` runs once
    /// the file is checked, only when a file that has data is about to be
    /// migrated, so a backup can be made of it first (ARCHITECTURE.md).
    pub fn open(
        path: &Path,
        mode: OpenMode,
        before_migrating: impl FnOnce(&Self),
    ) -> Result<Self, AppError> {
        Self::open_with_migrations(path, mode, MIGRATIONS, before_migrating)
    }

    /// Every check that can refuse the file runs before anything is written,
    /// so a refused file is left exactly as it was.
    pub(super) fn open_with_migrations(
        path: &Path,
        mode: OpenMode,
        migrations: &[&str],
        before_migrating: impl FnOnce(&Self),
    ) -> Result<Self, AppError> {
        if mode == OpenMode::Existing && !path.is_file() {
            return Err(AppError::NotFound);
        }
        let mut conn = connect(path, mode)?;
        let kind = identify(&conn, latest_version(migrations))?;
        configure(&mut conn)?;
        if kind == FileKind::New {
            conn.pragma_update(None, "application_id", APPLICATION_ID)
                .map_err(|error| sqlite_errors::on_write(&error, AppError::CannotOpen))?;
        }
        let mut database = Self { conn };
        let version =
            schema_version(&database.conn).map_err(|error| sqlite_errors::on_read(&error))?;
        if kind == FileKind::Elevgennemgang && version < latest_version(migrations) {
            before_migrating(&database);
        }
        migrations::run_pending(&mut database.conn, migrations)?;
        Ok(database)
    }

    #[cfg(test)]
    fn connection(&self) -> &Connection {
        &self.conn
    }
}

#[derive(Debug, PartialEq, Eq)]
enum FileKind {
    /// An empty file: no application ID, no schema version and no tables.
    New,
    Elevgennemgang,
}

fn connect(path: &Path, mode: OpenMode) -> Result<Connection, AppError> {
    let mut flags = OpenFlags::SQLITE_OPEN_READ_WRITE | OpenFlags::SQLITE_OPEN_NO_MUTEX;
    if mode == OpenMode::Create {
        flags |= OpenFlags::SQLITE_OPEN_CREATE;
    }
    Connection::open_with_flags(path, flags).map_err(|error| match mode {
        OpenMode::Create => sqlite_errors::on_write(&error, AppError::CannotOpen),
        OpenMode::Existing => sqlite_errors::on_read(&error),
    })
}

fn identify(conn: &Connection, latest: i64) -> Result<FileKind, AppError> {
    let read = |error| sqlite_errors::on_read(&error);
    let application_id: i32 = conn
        .pragma_query_value(None, "application_id", |row| row.get(0))
        .map_err(read)?;
    let version = schema_version(conn).map_err(read)?;

    if application_id == APPLICATION_ID {
        return if version > latest {
            Err(AppError::NewerVersion)
        } else {
            Ok(FileKind::Elevgennemgang)
        };
    }
    let schema_objects: i64 = conn
        .query_row("SELECT count(*) FROM sqlite_schema", [], |row| row.get(0))
        .map_err(read)?;
    if application_id == 0 && version == 0 && schema_objects == 0 {
        Ok(FileKind::New)
    } else {
        Err(AppError::NotElevgennemgang)
    }
}

/// Applies the connection settings the architecture requires, after checking
/// that the file and its folder can be written.
fn configure(conn: &mut Connection) -> Result<(), AppError> {
    let read_only = conn
        .is_readonly(MAIN_DB)
        .map_err(|error| sqlite_errors::on_read(&error))?;
    if read_only {
        return Err(AppError::CannotWrite);
    }
    let write = |error| sqlite_errors::on_write(&error, AppError::CannotOpen);
    probe_write(conn).map_err(write)?;
    conn.pragma_update(None, "foreign_keys", true)
        .map_err(write)?;
    conn.pragma_update(None, "secure_delete", true)
        .map_err(write)?;
    conn.pragma_update(None, "journal_mode", "DELETE")
        .map_err(write)?;
    // SQLite's default, set so no build setting can weaken it: a save is on
    // the disk before the core answers it, also if the power fails (NFR-02).
    conn.pragma_update(None, "synchronous", "FULL")
        .map_err(write)?;
    // Sorting or a statement journal can otherwise spill student data into
    // a temporary file in the system's temp folder, which secure_delete
    // does not reach (NFR-04).
    conn.pragma_update(None, "temp_store", "MEMORY")
        .map_err(write)?;
    Ok(())
}

/// Writes the schema version back unchanged and rolls back. This creates the
/// rollback journal next to the file, so a folder that cannot be written is
/// found now instead of at the first save.
fn probe_write(conn: &mut Connection) -> rusqlite::Result<()> {
    let transaction = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let version = schema_version(&transaction)?;
    transaction.pragma_update(None, "user_version", version)?;
    transaction.rollback()
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::PathBuf;

    use super::*;
    use crate::storage::migrations::latest_version;
    use crate::storage::test_support::{schema_version, table_exists};

    const ONE_MIGRATION: &[&str] = &["CREATE TABLE first (id INTEGER PRIMARY KEY);"];
    const TWO_MIGRATIONS: &[&str] = &[
        "CREATE TABLE first (id INTEGER PRIMARY KEY);",
        "CREATE TABLE second (id INTEGER PRIMARY KEY);",
    ];

    fn temp_path(name: &str) -> (tempfile::TempDir, PathBuf) {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(name);
        (dir, path)
    }

    fn application_id(conn: &Connection) -> i32 {
        conn.pragma_query_value(None, "application_id", |row| row.get(0))
            .unwrap()
    }

    /// The file's bytes and the names of every file in its folder, to show
    /// that a refused file was not touched and no journal was left behind.
    fn snapshot(path: &Path) -> (Vec<u8>, Vec<String>) {
        let mut names: Vec<String> = fs::read_dir(path.parent().unwrap())
            .unwrap()
            .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
            .collect();
        names.sort();
        (fs::read(path).unwrap(), names)
    }

    fn create_foreign_sqlite_file(path: &Path) {
        let conn = Connection::open(path).unwrap();
        conn.execute_batch("CREATE TABLE notes (text TEXT); INSERT INTO notes VALUES ('x');")
            .unwrap();
    }

    #[test]
    fn creates_a_new_file_marked_as_an_elevgennemgang_file() {
        let (_dir, path) = temp_path("elevgennemgang.sqlite");

        let database = Database::open(&path, OpenMode::Create, |_| {}).unwrap();

        assert!(path.is_file());
        let conn = database.connection();
        assert_eq!(application_id(conn), APPLICATION_ID);
        assert_eq!(schema_version(conn), latest_version(MIGRATIONS));
    }

    #[test]
    fn a_new_file_gets_all_migrations() {
        let (_dir, path) = temp_path("elevgennemgang.sqlite");

        let database =
            Database::open_with_migrations(&path, OpenMode::Create, TWO_MIGRATIONS, |_| {})
                .unwrap();

        assert_eq!(schema_version(database.connection()), 2);
        assert!(table_exists(database.connection(), "second"));
    }

    #[test]
    fn every_connection_uses_the_required_settings() {
        let (_dir, path) = temp_path("elevgennemgang.sqlite");
        drop(Database::open(&path, OpenMode::Create, |_| {}).unwrap());

        for database in [
            Database::open(&path, OpenMode::Existing, |_| {}).unwrap(),
            Database::open(&path, OpenMode::Create, |_| {}).unwrap(),
        ] {
            let conn = database.connection();
            let foreign_keys: i64 = conn
                .pragma_query_value(None, "foreign_keys", |row| row.get(0))
                .unwrap();
            let secure_delete: i64 = conn
                .pragma_query_value(None, "secure_delete", |row| row.get(0))
                .unwrap();
            let journal_mode: String = conn
                .pragma_query_value(None, "journal_mode", |row| row.get(0))
                .unwrap();
            let synchronous: i64 = conn
                .pragma_query_value(None, "synchronous", |row| row.get(0))
                .unwrap();
            let temp_store: i64 = conn
                .pragma_query_value(None, "temp_store", |row| row.get(0))
                .unwrap();
            assert_eq!(foreign_keys, 1);
            assert_eq!(secure_delete, 1);
            assert_eq!(journal_mode, "delete");
            assert_eq!(synchronous, 2, "synchronous=FULL");
            assert_eq!(temp_store, 2, "temp_store=MEMORY");
        }
    }

    #[test]
    fn reopens_a_file_it_created_and_keeps_its_content() {
        let (_dir, path) = temp_path("elevgennemgang.sqlite");
        let database =
            Database::open_with_migrations(&path, OpenMode::Create, ONE_MIGRATION, |_| {}).unwrap();
        database
            .connection()
            .execute("INSERT INTO first (id) VALUES (7)", [])
            .unwrap();
        drop(database);

        for mode in [OpenMode::Existing, OpenMode::Create] {
            let database =
                Database::open_with_migrations(&path, mode, ONE_MIGRATION, |_| {}).unwrap();
            let count: i64 = database
                .connection()
                .query_row("SELECT count(*) FROM first", [], |row| row.get(0))
                .unwrap();
            assert_eq!(count, 1, "opening with {mode:?} kept the content");
        }
    }

    #[test]
    fn runs_pending_migrations_when_an_older_file_is_opened() {
        let (_dir, path) = temp_path("elevgennemgang.sqlite");
        drop(
            Database::open_with_migrations(&path, OpenMode::Create, ONE_MIGRATION, |_| {}).unwrap(),
        );

        let database =
            Database::open_with_migrations(&path, OpenMode::Existing, TWO_MIGRATIONS, |_| {})
                .unwrap();

        assert_eq!(schema_version(database.connection()), 2);
        assert!(table_exists(database.connection(), "second"));
    }

    #[test]
    fn calls_before_migrating_with_the_file_as_it_was() {
        let (_dir, path) = temp_path("elevgennemgang.sqlite");
        drop(
            Database::open_with_migrations(&path, OpenMode::Create, ONE_MIGRATION, |_| {}).unwrap(),
        );
        let mut seen = None;

        let database =
            Database::open_with_migrations(&path, OpenMode::Existing, TWO_MIGRATIONS, |before| {
                seen = Some((
                    schema_version(before.connection()),
                    table_exists(before.connection(), "second"),
                ));
            })
            .unwrap();

        assert_eq!(seen, Some((1, false)), "called before the migration");
        assert_eq!(schema_version(database.connection()), 2);
    }

    #[test]
    fn does_not_call_before_migrating_for_a_new_or_current_file() {
        let (_dir, path) = temp_path("elevgennemgang.sqlite");
        let mut calls = 0;

        drop(Database::open(&path, OpenMode::Create, |_| calls += 1).unwrap());
        drop(Database::open(&path, OpenMode::Existing, |_| calls += 1).unwrap());

        assert_eq!(calls, 0);
    }

    #[test]
    fn a_file_from_milestone_1_gets_every_table() {
        let (_dir, path) = temp_path("elevgennemgang.sqlite");
        // Milestone 1 shipped without migrations.
        drop(Database::open_with_migrations(&path, OpenMode::Create, &[], |_| {}).unwrap());

        let database = Database::open(&path, OpenMode::Existing, |_| {}).unwrap();

        assert_eq!(
            schema_version(database.connection()),
            latest_version(MIGRATIONS)
        );
        assert!(table_exists(database.connection(), "students"));
        assert!(table_exists(database.connection(), "entries"));
    }

    #[test]
    fn a_file_from_v0_1_0_keeps_its_colours_and_summaries_as_trivsel() {
        let (_dir, path) = temp_path("elevgennemgang.sqlite");
        let database =
            Database::open_with_migrations(&path, OpenMode::Create, &MIGRATIONS[..2], |_| {})
                .unwrap();
        database
            .connection()
            .execute_batch(
                "INSERT INTO students (name, start_month) VALUES ('Mads Hansen', '2025-08-01');
                 INSERT INTO reviews (held_on) VALUES ('2026-12-09');
                 INSERT INTO review_participants (review_id, student_id) VALUES (1, 1);
                 INSERT INTO entries (review_id, student_id, colour, summary)
                     VALUES (1, 1, 'yellow', 'Sover dårligt.');",
            )
            .unwrap();
        drop(database);

        let database = Database::open(&path, OpenMode::Existing, |_| {}).unwrap();

        let conn = database.connection();
        let kept: (String, String, Option<String>, String) = conn
            .query_row(
                "SELECT wellbeing_colour, wellbeing_text, readiness_colour, readiness_text
                 FROM entries",
                [],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?)),
            )
            .unwrap();
        assert_eq!(
            kept,
            (
                "yellow".into(),
                "Sover dårligt.".into(),
                None,
                String::new()
            )
        );
        let refused = |sql: &str| conn.execute(sql, []).is_err();
        assert!(
            refused("UPDATE entries SET wellbeing_colour = 'blue'"),
            "the renamed column keeps its check"
        );
        assert!(refused("UPDATE entries SET readiness_colour = 'blue'"));
        assert!(refused(
            "UPDATE entries SET readiness_text = printf('%.2001c', 'x')"
        ));
        assert!(refused(
            "UPDATE entries SET wellbeing_text = printf('%.2001c', 'x')"
        ));
    }

    #[test]
    fn a_file_from_before_staff_keeps_its_reviews_and_gets_the_staff_tables() {
        let (_dir, path) = temp_path("elevgennemgang.sqlite");
        let database =
            Database::open_with_migrations(&path, OpenMode::Create, &MIGRATIONS[..3], |_| {})
                .unwrap();
        let review =
            "INSERT INTO students (name, start_month) VALUES ('Mads Hansen', '2025-08-01');
             INSERT INTO reviews (held_on) VALUES ('2026-12-09');
             INSERT INTO review_participants (review_id, student_id) VALUES (1, 1);
             INSERT INTO entries (review_id, student_id, wellbeing_colour, wellbeing_text,
                     readiness_colour, readiness_text)
                 VALUES (1, 1, 'yellow', 'Sover dårligt.', 'green', 'Klar til praktik.');
             INSERT INTO action_points (entry_id, position, text) VALUES (1, 0, 'Ring til mor');";
        database.connection().execute_batch(review).unwrap();
        let before = rows_of(database.connection());
        drop(database);

        // Up to the staff migration only: the next one removes the reviews.
        let database =
            Database::open_with_migrations(&path, OpenMode::Existing, &MIGRATIONS[..4], |_| {})
                .unwrap();

        let conn = database.connection();
        assert_eq!(schema_version(conn), 4);
        for table in ["staff", "focus", "responsible_staff"] {
            assert!(table_exists(conn, table), "{table} exists");
        }
        assert_eq!(rows_of(conn), before, "every review unchanged");
    }

    /// Three students and two staff; reviews in August and twice on 9
    /// December, the second started later. Mads has an entry in each, with
    /// action points and responsible staff in August; Åse has one on 9
    /// December; Bo took part in the first December review without one.
    const BEFORE_INDIVIDUAL_REVIEWS: &str = "
        INSERT INTO students (name, start_month) VALUES
            ('Mads Hansen', '2025-08-01'), ('Åse Bøgh', '2025-08-01'), ('Bo Berg', '2026-08-01');
        INSERT INTO staff (name, initials) VALUES ('Karen Søgaard', 'KASØ'), ('Bo Ravn', 'BORA');
        INSERT INTO reviews (held_on) VALUES ('2026-08-12'), ('2026-12-09'), ('2026-12-09');
        INSERT INTO review_participants (review_id, student_id) VALUES
            (1, 1), (1, 2), (2, 1), (2, 2), (2, 3), (3, 1);
        INSERT INTO entries (review_id, student_id, wellbeing_colour, wellbeing_text,
                readiness_colour, readiness_text) VALUES
            (1, 1, 'yellow', 'Sover dårligt.', 'green', 'Klar til praktik.'),
            (2, 1, 'red', 'Første.', NULL, ''),
            (2, 2, NULL, 'Trives.', 'red', 'Ikke klar.'),
            (3, 1, 'green', 'Anden.', NULL, '');
        INSERT INTO action_points (entry_id, position, text) VALUES
            (1, 0, 'Ring til mor'), (1, 1, 'Følg op'), (3, 0, 'Tal med UU');
        INSERT INTO responsible_staff (entry_id, position, staff_id) VALUES
            (1, 0, 1), (1, 0, 2), (1, 1, 2), (3, 0, 1);";

    /// The rows of `sql`, as text.
    fn rows(conn: &Connection, sql: &str) -> Vec<String> {
        let mut statement = conn.prepare(sql).unwrap();
        let columns = statement.column_count();
        statement
            .query_map([], |row| {
                (0..columns)
                    .map(|column| row.get::<_, rusqlite::types::Value>(column))
                    .collect::<rusqlite::Result<Vec<_>>>()
                    .map(|values| format!("{values:?}"))
            })
            .unwrap()
            .collect::<rusqlite::Result<Vec<_>>>()
            .unwrap()
    }

    const ACTION_POINTS: &str = "SELECT * FROM action_points ORDER BY entry_id, position";
    const RESPONSIBLE: &str =
        "SELECT * FROM responsible_staff ORDER BY entry_id, position, staff_id";

    #[test]
    fn a_file_from_before_individual_reviews_keeps_every_entry_with_its_reviews_date() {
        let (_dir, path) = temp_path("elevgennemgang.sqlite");
        let database =
            Database::open_with_migrations(&path, OpenMode::Create, &MIGRATIONS[..4], |_| {})
                .unwrap();
        database
            .connection()
            .execute_batch(BEFORE_INDIVIDUAL_REVIEWS)
            .unwrap();
        let action_points = rows(database.connection(), ACTION_POINTS);
        let responsible = rows(database.connection(), RESPONSIBLE);
        drop(database);

        let database = Database::open(&path, OpenMode::Existing, |_| {}).unwrap();

        let conn = database.connection();
        assert_eq!(schema_version(conn), latest_version(MIGRATIONS));
        assert!(!table_exists(conn, "reviews"));
        assert!(!table_exists(conn, "review_participants"));
        assert_eq!(
            rows(
                conn,
                "SELECT id, student_id, held_on, wellbeing_colour, wellbeing_text,
                        readiness_colour, readiness_text
                 FROM entries ORDER BY id"
            ),
            [
                r#"[Integer(1), Integer(1), Text("2026-08-12"), Text("yellow"), Text("Sover dårligt."), Text("green"), Text("Klar til praktik.")]"#,
                r#"[Integer(2), Integer(1), Text("2026-12-09"), Text("red"), Text("Første."), Null, Text("")]"#,
                r#"[Integer(3), Integer(2), Text("2026-12-09"), Null, Text("Trives."), Text("red"), Text("Ikke klar.")]"#,
                r#"[Integer(4), Integer(1), Text("2026-12-09"), Text("green"), Text("Anden."), Null, Text("")]"#,
            ],
            "every entry with its ID, ratings and its review's date; nothing of Bo's"
        );
        assert_eq!(rows(conn, ACTION_POINTS), action_points);
        assert_eq!(rows(conn, RESPONSIBLE), responsible);
        assert!(rows(conn, "PRAGMA foreign_key_check").is_empty());
    }

    #[test]
    fn after_individual_reviews_the_foreign_keys_still_cascade() {
        let (_dir, path) = temp_path("elevgennemgang.sqlite");
        let database =
            Database::open_with_migrations(&path, OpenMode::Create, &MIGRATIONS[..4], |_| {})
                .unwrap();
        database
            .connection()
            .execute_batch(BEFORE_INDIVIDUAL_REVIEWS)
            .unwrap();
        drop(database);
        let database = Database::open(&path, OpenMode::Existing, |_| {}).unwrap();
        let conn = database.connection();
        let count = |table: &str| -> i64 {
            conn.query_row(&format!("SELECT count(*) FROM {table}"), [], |row| {
                row.get(0)
            })
            .unwrap()
        };

        conn.execute("DELETE FROM staff WHERE id = 2", []).unwrap();
        assert_eq!(count("responsible_staff"), 2, "Bo Ravn's pairs go");
        conn.execute("DELETE FROM entries WHERE id = 3", [])
            .unwrap();
        assert_eq!(count("action_points"), 2, "the entry's action point goes");
        assert_eq!(count("responsible_staff"), 1, "with its responsible staff");
        assert_eq!(count("entries"), 3, "Mads's three are left");
        conn.execute("DELETE FROM students WHERE id = 1", [])
            .unwrap();
        assert_eq!(count("entries"), 0, "Mads's entries go");
        assert_eq!(count("action_points"), 0);
        assert_eq!(count("responsible_staff"), 0);
        assert!(
            conn.execute(
                "INSERT INTO entries (student_id, held_on, wellbeing_text) VALUES (9, '2026-12-09', '')",
                []
            )
            .is_err(),
            "an entry needs its student"
        );
    }

    /// The rows of the tables a review is kept in, as text.
    fn rows_of(conn: &Connection) -> Vec<String> {
        [
            "SELECT id, name, start_month FROM students",
            "SELECT * FROM reviews",
            "SELECT * FROM review_participants",
            "SELECT * FROM entries",
            "SELECT * FROM action_points",
        ]
        .iter()
        .flat_map(|sql| rows(conn, sql))
        .collect()
    }

    #[test]
    fn a_file_from_milestone_2_gets_the_entry_tables_and_keeps_its_students() {
        let (_dir, path) = temp_path("elevgennemgang.sqlite");
        let database =
            Database::open_with_migrations(&path, OpenMode::Create, &MIGRATIONS[..1], |_| {})
                .unwrap();
        database
            .connection()
            .execute(
                "INSERT INTO students (name, start_month) VALUES ('Mads Hansen', '2025-08-01')",
                [],
            )
            .unwrap();
        drop(database);

        let database = Database::open(&path, OpenMode::Existing, |_| {}).unwrap();

        let conn = database.connection();
        assert_eq!(schema_version(conn), latest_version(MIGRATIONS));
        for table in ["entries", "action_points", "responsible_staff"] {
            assert!(table_exists(conn, table), "{table} exists");
        }
        let students: i64 = conn
            .query_row("SELECT count(*) FROM students", [], |row| row.get(0))
            .unwrap();
        assert_eq!(students, 1);
    }

    #[test]
    fn opening_a_missing_file_fails_without_creating_it() {
        let (_dir, path) = temp_path("elevgennemgang.sqlite");

        let result = Database::open(&path, OpenMode::Existing, |_| {});

        assert_eq!(result.unwrap_err(), AppError::NotFound);
        assert!(!path.exists());
    }

    #[test]
    fn an_empty_file_is_set_up_as_a_new_file() {
        let (_dir, path) = temp_path("elevgennemgang.sqlite");
        fs::write(&path, b"").unwrap();

        let database = Database::open(&path, OpenMode::Existing, |_| {}).unwrap();

        assert_eq!(application_id(database.connection()), APPLICATION_ID);
    }

    #[test]
    fn refuses_a_sqlite_file_from_another_program_and_leaves_it_unchanged() {
        let (_dir, path) = temp_path("other.sqlite");
        create_foreign_sqlite_file(&path);
        let before = snapshot(&path);

        for mode in [OpenMode::Existing, OpenMode::Create] {
            let result = Database::open(&path, mode, |_| {});
            assert_eq!(result.unwrap_err(), AppError::NotElevgennemgang);
            assert_eq!(snapshot(&path), before);
        }
    }

    #[test]
    fn refuses_a_file_with_another_application_id_and_leaves_it_unchanged() {
        let (_dir, path) = temp_path("other.sqlite");
        let conn = Connection::open(&path).unwrap();
        conn.pragma_update(None, "application_id", 1234).unwrap();
        drop(conn);
        let before = snapshot(&path);

        let result = Database::open(&path, OpenMode::Existing, |_| {});

        assert_eq!(result.unwrap_err(), AppError::NotElevgennemgang);
        assert_eq!(snapshot(&path), before);
    }

    #[test]
    fn refuses_a_file_that_is_not_a_database_and_leaves_it_unchanged() {
        let (_dir, path) = temp_path("notes.sqlite");
        fs::write(
            &path,
            "Dette er ikke en database, men en tekst på mere end 100 tegn. ".repeat(4),
        )
        .unwrap();
        let before = snapshot(&path);

        let result = Database::open(&path, OpenMode::Existing, |_| {});

        assert_eq!(result.unwrap_err(), AppError::NotElevgennemgang);
        assert_eq!(snapshot(&path), before);
    }

    #[test]
    fn refuses_a_file_from_a_newer_version_and_leaves_it_unchanged() {
        let (_dir, path) = temp_path("elevgennemgang.sqlite");
        drop(
            Database::open_with_migrations(&path, OpenMode::Create, TWO_MIGRATIONS, |_| {})
                .unwrap(),
        );
        let before = snapshot(&path);

        let result =
            Database::open_with_migrations(&path, OpenMode::Existing, ONE_MIGRATION, |_| {});

        assert_eq!(result.unwrap_err(), AppError::NewerVersion);
        assert_eq!(snapshot(&path), before);
    }

    #[test]
    fn handles_paths_with_danish_letters_and_spaces() {
        let dir = tempfile::tempdir().unwrap();
        let folder = dir.path().join("Gennemgange på Sønderjylland");
        fs::create_dir(&folder).unwrap();
        let path = folder.join("elever æøå ÆØÅ.sqlite");

        drop(Database::open(&path, OpenMode::Create, |_| {}).unwrap());
        let database = Database::open(&path, OpenMode::Existing, |_| {}).unwrap();

        assert_eq!(application_id(database.connection()), APPLICATION_ID);
    }

    #[test]
    fn refuses_a_read_only_file_and_leaves_it_unchanged() {
        let (_dir, path) = temp_path("elevgennemgang.sqlite");
        drop(Database::open(&path, OpenMode::Create, |_| {}).unwrap());
        set_read_only(&path, true);
        let before = snapshot(&path);

        let result = Database::open(&path, OpenMode::Existing, |_| {});

        assert_eq!(result.unwrap_err(), AppError::CannotWrite);
        assert_eq!(snapshot(&path), before);
        set_read_only(&path, false);
    }

    fn set_read_only(path: &Path, read_only: bool) {
        let mut permissions = fs::metadata(path).unwrap().permissions();
        permissions.set_readonly(read_only);
        fs::set_permissions(path, permissions).unwrap();
    }

    #[cfg(unix)]
    mod locked_folder {
        use std::os::unix::fs::PermissionsExt;

        use super::*;

        fn set_folder_mode(path: &Path, mode: u32) {
            fs::set_permissions(path, fs::Permissions::from_mode(mode)).unwrap();
        }

        #[test]
        fn refuses_a_file_in_a_folder_that_cannot_be_written() {
            let (dir, path) = temp_path("elevgennemgang.sqlite");
            drop(Database::open(&path, OpenMode::Create, |_| {}).unwrap());
            set_folder_mode(dir.path(), 0o555);

            let result = Database::open(&path, OpenMode::Existing, |_| {});

            set_folder_mode(dir.path(), 0o755);
            assert_eq!(result.unwrap_err(), AppError::CannotWrite);
        }

        #[test]
        fn cannot_create_a_file_in_a_folder_that_cannot_be_written() {
            let (dir, path) = temp_path("elevgennemgang.sqlite");
            set_folder_mode(dir.path(), 0o555);

            let result = Database::open(&path, OpenMode::Create, |_| {});

            set_folder_mode(dir.path(), 0o755);
            assert_eq!(result.unwrap_err(), AppError::CannotWrite);
            assert!(!path.exists());
        }
    }
}
