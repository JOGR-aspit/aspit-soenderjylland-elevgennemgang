//! The students table. Each write is one statement, so it is its own
//! transaction.

use chrono::NaiveDate;
use rusqlite::params;

use crate::domain::semester::StartTerm;
use crate::error::AppError;
use crate::storage::database::Database;
use crate::storage::sqlite_errors;

/// A student as stored.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StudentRecord {
    pub id: i64,
    pub name: String,
    pub start: StartTerm,
    pub archived_on: Option<NaiveDate>,
}

impl Database {
    /// Every student, current and former, in the order they were added.
    pub fn students(&self) -> Result<Vec<StudentRecord>, AppError> {
        self.query_students(
            "SELECT id, name, start_month, archived_on FROM students ORDER BY id",
            [],
        )
    }

    /// The students a query selects. It must select `id`, `name`,
    /// `start_month` and `archived_on` from `students`, in that order.
    pub(super) fn query_students(
        &self,
        sql: &str,
        params: impl rusqlite::Params,
    ) -> Result<Vec<StudentRecord>, AppError> {
        let read = |error| sqlite_errors::on_read(&error);
        let mut statement = self.conn.prepare(sql).map_err(read)?;
        let rows = statement
            .query_map(params, |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, NaiveDate>(2)?,
                    row.get::<_, Option<NaiveDate>>(3)?,
                ))
            })
            .map_err(read)?;
        rows.map(|row| {
            let (id, name, start_month, archived_on) = row.map_err(read)?;
            let start = StartTerm::from_first_day(start_month).ok_or_else(|| {
                log::warn!("student {id} has a start month that is not a term start");
                AppError::CannotOpen
            })?;
            Ok(StudentRecord {
                id,
                name,
                start,
                archived_on,
            })
        })
        .collect()
    }

    /// The student with `id`, current or former.
    pub fn student(&self, id: i64) -> Result<StudentRecord, AppError> {
        self.query_students(
            "SELECT id, name, start_month, archived_on FROM students WHERE id = ?1",
            [id],
        )?
        .pop()
        .ok_or(AppError::StudentNotFound)
    }

    pub fn insert_student(&mut self, name: &str, start: StartTerm) -> Result<(), AppError> {
        self.conn
            .execute(
                "INSERT INTO students (name, start_month) VALUES (?1, ?2)",
                params![name, start.first_day()],
            )
            .map_err(on_write)?;
        Ok(())
    }

    pub fn update_student(
        &mut self,
        id: i64,
        name: &str,
        start: StartTerm,
    ) -> Result<(), AppError> {
        let changed = self
            .conn
            .execute(
                "UPDATE students SET name = ?2, start_month = ?3 WHERE id = ?1",
                params![id, name, start.first_day()],
            )
            .map_err(on_write)?;
        found(changed)
    }

    /// Moves a student to the former students on `archived_on`, or back to
    /// the current students with `None`.
    pub fn set_archived_on(
        &mut self,
        id: i64,
        archived_on: Option<NaiveDate>,
    ) -> Result<(), AppError> {
        let changed = self
            .conn
            .execute(
                "UPDATE students SET archived_on = ?2 WHERE id = ?1",
                params![id, archived_on],
            )
            .map_err(on_write)?;
        found(changed)
    }
}

impl Database {
    /// Deletes a student and, through the foreign keys, their place in
    /// every review, their entries and their action points, in one
    /// transaction. With `secure_delete` on, SQLite overwrites the deleted
    /// text (NFR-04).
    pub fn delete_student(&mut self, id: i64) -> Result<(), AppError> {
        let transaction = self.conn.transaction().map_err(on_write)?;
        let deleted = transaction
            .execute("DELETE FROM students WHERE id = ?1", [id])
            .map_err(on_write)?;
        found(deleted)?;
        transaction.commit().map_err(on_write)
    }
}

fn on_write(error: rusqlite::Error) -> AppError {
    sqlite_errors::on_write(&error, AppError::CannotWrite)
}

fn found(changed_rows: usize) -> Result<(), AppError> {
    if changed_rows == 0 {
        Err(AppError::StudentNotFound)
    } else {
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::semester::test_terms::{august, january};
    use crate::storage::database::OpenMode;

    fn new_database() -> (tempfile::TempDir, Database) {
        let dir = tempfile::tempdir().unwrap();
        let database =
            Database::open(&dir.path().join("test.sqlite"), OpenMode::Create, |_| {}).unwrap();
        (dir, database)
    }

    fn date(year: i32, month: u32, day: u32) -> NaiveDate {
        NaiveDate::from_ymd_opt(year, month, day).unwrap()
    }

    #[test]
    fn keeps_what_was_added_and_changed() {
        let (_dir, mut database) = new_database();

        database
            .insert_student("Ærø Østergård", august(2025))
            .unwrap();
        database
            .insert_student("Mads Hansen", january(2026))
            .unwrap();
        database
            .update_student(2, "Mads Hansen-Bø", august(2026))
            .unwrap();
        database
            .set_archived_on(1, Some(date(2026, 12, 9)))
            .unwrap();

        assert_eq!(
            database.students().unwrap(),
            [
                StudentRecord {
                    id: 1,
                    name: "Ærø Østergård".into(),
                    start: august(2025),
                    archived_on: Some(date(2026, 12, 9)),
                },
                StudentRecord {
                    id: 2,
                    name: "Mads Hansen-Bø".into(),
                    start: august(2026),
                    archived_on: None,
                },
            ]
        );

        database.set_archived_on(1, None).unwrap();
        assert_eq!(database.students().unwrap()[0].archived_on, None);
    }

    #[test]
    fn stores_the_start_term_as_its_first_day() {
        let (_dir, mut database) = new_database();

        database
            .insert_student("Mads Hansen", august(2025))
            .unwrap();

        let stored: String = database
            .conn
            .query_row("SELECT start_month FROM students", [], |row| row.get(0))
            .unwrap();
        assert_eq!(stored, "2025-08-01");
    }

    #[test]
    fn finds_one_student_current_or_former() {
        let (_dir, mut database) = new_database();
        database
            .insert_student("Mads Hansen", august(2025))
            .unwrap();
        database.insert_student("Åse Bøgh", january(2026)).unwrap();
        database
            .set_archived_on(2, Some(date(2026, 12, 9)))
            .unwrap();

        assert_eq!(database.student(1).unwrap().name, "Mads Hansen");
        assert_eq!(
            database.student(2).unwrap(),
            StudentRecord {
                id: 2,
                name: "Åse Bøgh".into(),
                start: january(2026),
                archived_on: Some(date(2026, 12, 9)),
            }
        );
    }

    #[test]
    fn reports_a_student_that_does_not_exist() {
        let (_dir, mut database) = new_database();

        assert_eq!(database.student(7), Err(AppError::StudentNotFound));

        assert_eq!(
            database.update_student(7, "Mads Hansen", august(2025)),
            Err(AppError::StudentNotFound)
        );
        assert_eq!(
            database.set_archived_on(7, None),
            Err(AppError::StudentNotFound)
        );
    }

    #[test]
    fn the_table_refuses_data_the_rules_do_not_allow() {
        let (_dir, database) = new_database();
        let insert = |name: &str, start_month: &str| {
            database.conn.execute(
                "INSERT INTO students (name, start_month) VALUES (?1, ?2)",
                [name, start_month],
            )
        };

        assert!(insert("", "2025-08-01").is_err(), "empty name");
        assert!(insert(&"x".repeat(101), "2025-08-01").is_err(), "long name");
        assert!(insert("Mads", "2025-03-01").is_err(), "not a term start");
        assert!(insert("Mads", "2025-08-02").is_err(), "not the first day");
        assert!(insert("Mads", "2025-08-01").is_ok());
    }
}
