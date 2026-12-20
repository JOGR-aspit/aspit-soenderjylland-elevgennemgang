//! The staff (features/staff.md), the staff with Fokus on each student and
//! the staff responsible for each action point. Each write that touches
//! more than one row runs in one transaction.

use chrono::NaiveDate;
use rusqlite::params;

use crate::error::AppError;
use crate::storage::database::Database;
use crate::storage::sqlite_errors;

/// A staff member as stored.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StaffRecord {
    pub id: i64,
    pub name: String,
    /// In capitals.
    pub initials: String,
    /// JPEG bytes, or `None` without a photo.
    pub photo: Option<Vec<u8>>,
}

/// A student a staff member has Fokus on, as stored.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FocusTieRecord {
    pub student_id: i64,
    pub student_name: String,
    pub archived_on: Option<NaiveDate>,
}

/// An action point a staff member is responsible for, as stored.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ResponsibilityRecord {
    pub review_id: i64,
    pub student_id: i64,
    pub student_name: String,
    pub archived_on: Option<NaiveDate>,
    pub text: String,
}

impl Database {
    /// Every staff member, in the order they were added.
    pub fn staff(&self) -> Result<Vec<StaffRecord>, AppError> {
        let mut statement = self
            .conn
            .prepare("SELECT id, name, initials, photo FROM staff ORDER BY id")
            .map_err(on_read)?;
        let rows = statement
            .query_map([], |row| {
                Ok(StaffRecord {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    initials: row.get(2)?,
                    photo: row.get(3)?,
                })
            })
            .map_err(on_read)?;
        rows.map(|row| row.map_err(on_read)).collect()
    }

    /// The IDs of every staff member, without their photos.
    pub fn staff_ids(&self) -> Result<Vec<i64>, AppError> {
        let mut statement = self
            .conn
            .prepare("SELECT id FROM staff ORDER BY id")
            .map_err(on_read)?;
        let rows = statement.query_map([], |row| row.get(0)).map_err(on_read)?;
        rows.map(|row| row.map_err(on_read)).collect()
    }

    pub fn insert_staff(&mut self, name: &str, initials: &str) -> Result<(), AppError> {
        self.conn
            .execute(
                "INSERT INTO staff (name, initials) VALUES (?1, ?2)",
                [name, initials],
            )
            .map_err(on_write)?;
        Ok(())
    }

    pub fn update_staff(&mut self, id: i64, name: &str, initials: &str) -> Result<(), AppError> {
        let changed = self
            .conn
            .execute(
                "UPDATE staff SET name = ?2, initials = ?3 WHERE id = ?1",
                params![id, name, initials],
            )
            .map_err(on_write)?;
        found(changed)
    }

    /// Every Fokus pair, as (student, staff member), by student and staff
    /// member.
    pub fn focus(&self) -> Result<Vec<(i64, i64)>, AppError> {
        let mut statement = self
            .conn
            .prepare("SELECT student_id, staff_id FROM focus ORDER BY student_id, staff_id")
            .map_err(on_read)?;
        let rows = statement
            .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))
            .map_err(on_read)?;
        rows.map(|row| row.map_err(on_read)).collect()
    }

    /// Replaces a student's Fokus with `staff_ids`, in one transaction.
    pub fn set_focus(&mut self, student_id: i64, staff_ids: &[i64]) -> Result<(), AppError> {
        let transaction = self.conn.transaction().map_err(on_write)?;
        transaction
            .execute("DELETE FROM focus WHERE student_id = ?1", [student_id])
            .map_err(on_write)?;
        for staff_id in staff_ids {
            transaction
                .execute(
                    "INSERT INTO focus (student_id, staff_id) VALUES (?1, ?2)",
                    [student_id, *staff_id],
                )
                .map_err(on_write)?;
        }
        transaction.commit().map_err(on_write)
    }

    /// The students a staff member has Fokus on and the action points they
    /// are responsible for, by student and in the order typed.
    pub fn staff_ties(
        &self,
        staff_id: i64,
    ) -> Result<(Vec<FocusTieRecord>, Vec<ResponsibilityRecord>), AppError> {
        let mut statement = self
            .conn
            .prepare(
                "SELECT s.id, s.name, s.archived_on
                 FROM focus f JOIN students s ON s.id = f.student_id
                 WHERE f.staff_id = ?1 ORDER BY s.id",
            )
            .map_err(on_read)?;
        let focus = statement
            .query_map([staff_id], |row| {
                Ok(FocusTieRecord {
                    student_id: row.get(0)?,
                    student_name: row.get(1)?,
                    archived_on: row.get(2)?,
                })
            })
            .map_err(on_read)?
            .collect::<Result<Vec<_>, _>>()
            .map_err(on_read)?;
        let mut statement = self
            .conn
            .prepare(
                "SELECT e.review_id, s.id, s.name, s.archived_on, a.text
                 FROM responsible_staff r
                 JOIN action_points a ON a.entry_id = r.entry_id AND a.position = r.position
                 JOIN entries e ON e.id = r.entry_id
                 JOIN students s ON s.id = e.student_id
                 WHERE r.staff_id = ?1
                 ORDER BY e.review_id, s.id, a.position",
            )
            .map_err(on_read)?;
        let responsibilities = statement
            .query_map([staff_id], |row| {
                Ok(ResponsibilityRecord {
                    review_id: row.get(0)?,
                    student_id: row.get(1)?,
                    student_name: row.get(2)?,
                    archived_on: row.get(3)?,
                    text: row.get(4)?,
                })
            })
            .map_err(on_read)?
            .collect::<Result<Vec<_>, _>>()
            .map_err(on_read)?;
        Ok((focus, responsibilities))
    }

    /// Deletes a staff member and, through the foreign keys, their Fokus
    /// and responsibilities, in one transaction. The students and action
    /// points stay. With `secure_delete` on, SQLite overwrites the deleted
    /// name and photo.
    pub fn delete_staff(&mut self, id: i64) -> Result<(), AppError> {
        let transaction = self.conn.transaction().map_err(on_write)?;
        let deleted = transaction
            .execute("DELETE FROM staff WHERE id = ?1", [id])
            .map_err(on_write)?;
        found(deleted)?;
        transaction.commit().map_err(on_write)
    }

    /// Gives a staff member the photo, or takes theirs away with `None`.
    pub fn set_staff_photo(&mut self, id: i64, photo: Option<&[u8]>) -> Result<(), AppError> {
        let changed = self
            .conn
            .execute(
                "UPDATE staff SET photo = ?2 WHERE id = ?1",
                params![id, photo],
            )
            .map_err(on_write)?;
        found(changed)
    }
}

fn on_read(error: rusqlite::Error) -> AppError {
    sqlite_errors::on_read(&error)
}

fn on_write(error: rusqlite::Error) -> AppError {
    sqlite_errors::on_write(&error, AppError::CannotWrite)
}

fn found(changed_rows: usize) -> Result<(), AppError> {
    if changed_rows == 0 {
        Err(AppError::StaffNotFound)
    } else {
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use rusqlite::Connection;

    use super::*;
    use crate::storage::database::OpenMode;

    fn new_database() -> (tempfile::TempDir, Database) {
        let dir = tempfile::tempdir().unwrap();
        let database =
            Database::open(&dir.path().join("test.sqlite"), OpenMode::Create, |_| {}).unwrap();
        (dir, database)
    }

    fn count(conn: &Connection, table: &str) -> i64 {
        conn.query_row(&format!("SELECT count(*) FROM {table}"), [], |row| {
            row.get(0)
        })
        .unwrap()
    }

    /// The first bytes of every JPEG file.
    const JPEG_START: &[u8] = &[0xFF, 0xD8, 0xFF, 0xE0];

    #[test]
    fn keeps_what_was_added_and_changed() {
        let (_dir, mut database) = new_database();
        database.insert_staff("Karen Søgaard", "KASØ").unwrap();
        database.insert_staff("Bo Berg", "BB").unwrap();

        database
            .update_staff(1, "Karen Søgaard-Møller", "KASM")
            .unwrap();

        assert_eq!(
            database.staff().unwrap(),
            [
                StaffRecord {
                    id: 1,
                    name: "Karen Søgaard-Møller".into(),
                    initials: "KASM".into(),
                    photo: None,
                },
                StaffRecord {
                    id: 2,
                    name: "Bo Berg".into(),
                    initials: "BB".into(),
                    photo: None,
                },
            ]
        );
        assert_eq!(
            database.update_staff(7, "Bo", "BO"),
            Err(AppError::StaffNotFound)
        );
    }

    #[test]
    fn keeps_a_photo_until_it_is_taken_away() {
        let (_dir, mut database) = new_database();
        database.insert_staff("Karen Søgaard", "KASØ").unwrap();

        database.set_staff_photo(1, Some(JPEG_START)).unwrap();
        assert_eq!(
            database.staff().unwrap()[0].photo.as_deref(),
            Some(JPEG_START)
        );

        database.set_staff_photo(1, None).unwrap();
        assert_eq!(database.staff().unwrap()[0].photo, None);
        assert_eq!(
            database.set_staff_photo(7, None),
            Err(AppError::StaffNotFound)
        );
    }

    #[test]
    fn the_staff_table_refuses_data_the_rules_do_not_allow() {
        let (_dir, database) = new_database();
        let conn = &database.conn;
        let insert = |name: &str, initials: &str| {
            conn.execute(
                "INSERT INTO staff (name, initials) VALUES (?1, ?2)",
                [name, initials],
            )
        };

        assert!(insert("", "KASØ").is_err(), "empty name");
        assert!(insert(&"x".repeat(101), "KASØ").is_err(), "long name");
        assert!(insert("Karen", "K").is_err(), "one letter");
        assert!(insert("Karen", "KASØR").is_err(), "five letters");
        assert!(insert("Karen", "kasø").is_err(), "small letters");
        assert!(insert("Karen", "KA1").is_err(), "a digit");
        assert!(insert("Karen", "KA S").is_err(), "a space");
        assert!(insert("Karen Søgaard", "KASØ").is_ok());
        assert!(
            insert("Karin Sørensen", "KASØ").is_err(),
            "the same initials"
        );
        assert!(insert("Åse Æbelø", "ÅÆ").is_ok(), "æ, ø and å are letters");
        assert!(insert(&"æ".repeat(100), "ABCD").is_ok(), "100 characters");
    }

    #[test]
    fn a_photo_is_a_jpeg_or_nothing() {
        let (_dir, database) = new_database();
        let conn = &database.conn;
        let insert = |initials: &str, photo: Option<&[u8]>| {
            conn.execute(
                "INSERT INTO staff (name, initials, photo) VALUES ('Karen', ?1, ?2)",
                params![initials, photo],
            )
        };

        assert!(insert("AA", None).is_ok());
        assert!(insert("BB", Some(JPEG_START)).is_ok());
        assert!(insert("CC", Some(b"\x89PNG\r\n")).is_err(), "a PNG");
        assert!(insert("DD", Some(&[])).is_err(), "empty bytes");
    }

    /// Two students, a review with an entry for the first that has two
    /// action points, and two staff members.
    fn database_with_staff() -> (tempfile::TempDir, Database) {
        let (dir, database) = new_database();
        database
            .conn
            .execute_batch(
                "INSERT INTO students (name, start_month) VALUES ('Mads Hansen', '2025-08-01');
                 INSERT INTO students (name, start_month) VALUES ('Åse Bøgh', '2025-08-01');
                 INSERT INTO reviews (held_on) VALUES ('2026-12-09');
                 INSERT INTO review_participants (review_id, student_id) VALUES (1, 1), (1, 2);
                 INSERT INTO entries (review_id, student_id, wellbeing_text) VALUES (1, 1, '');
                 INSERT INTO action_points (entry_id, position, text)
                     VALUES (1, 0, 'Ring til mor'), (1, 1, 'Følg op');
                 INSERT INTO staff (name, initials) VALUES ('Karen Søgaard', 'KASØ');
                 INSERT INTO staff (name, initials) VALUES ('Bo Berg', 'BB');",
            )
            .unwrap();
        (dir, database)
    }

    #[test]
    fn each_pair_is_kept_once_and_names_what_exists() {
        let (_dir, database) = database_with_staff();
        let conn = &database.conn;
        let focus = |student: i64, staff: i64| {
            conn.execute(
                "INSERT INTO focus (student_id, staff_id) VALUES (?1, ?2)",
                [student, staff],
            )
        };
        let responsible = |position: i64, staff: i64| {
            conn.execute(
                "INSERT INTO responsible_staff (entry_id, position, staff_id) VALUES (1, ?1, ?2)",
                [position, staff],
            )
        };

        assert!(focus(1, 1).is_ok());
        assert!(focus(1, 2).is_ok());
        assert!(focus(1, 1).is_err(), "the same pair twice");
        assert!(focus(3, 1).is_err(), "no such student");
        assert!(focus(1, 3).is_err(), "no such staff member");

        assert!(responsible(0, 1).is_ok());
        assert!(responsible(0, 2).is_ok());
        assert!(responsible(0, 1).is_err(), "the same pair twice");
        assert!(responsible(2, 1).is_err(), "no such action point");
        assert!(responsible(1, 3).is_err(), "no such staff member");
    }

    #[test]
    fn deleting_a_staff_member_deletes_their_pairs_and_keeps_the_rest() {
        let (_dir, database) = database_with_staff();
        let conn = &database.conn;
        conn.execute_batch(
            "INSERT INTO focus (student_id, staff_id) VALUES (1, 1), (2, 1), (2, 2);
             INSERT INTO responsible_staff (entry_id, position, staff_id)
                 VALUES (1, 0, 1), (1, 0, 2), (1, 1, 1);",
        )
        .unwrap();

        conn.execute("DELETE FROM staff WHERE id = 1", []).unwrap();

        assert_eq!(count(conn, "focus"), 1);
        assert_eq!(count(conn, "responsible_staff"), 1);
        assert_eq!(count(conn, "action_points"), 2, "the action points stay");
        assert_eq!(count(conn, "students"), 2);
    }

    #[test]
    fn deleting_a_student_or_an_action_point_deletes_their_pairs_and_keeps_the_staff() {
        let (_dir, database) = database_with_staff();
        let conn = &database.conn;
        conn.execute_batch(
            "INSERT INTO focus (student_id, staff_id) VALUES (1, 1), (2, 2);
             INSERT INTO responsible_staff (entry_id, position, staff_id)
                 VALUES (1, 0, 1), (1, 1, 2);",
        )
        .unwrap();

        conn.execute("DELETE FROM action_points WHERE position = 1", [])
            .unwrap();
        assert_eq!(count(conn, "responsible_staff"), 1);

        conn.execute("DELETE FROM students WHERE id = 1", [])
            .unwrap();
        assert_eq!(count(conn, "focus"), 1, "Åse's Fokus stays");
        assert_eq!(count(conn, "responsible_staff"), 0);
        assert_eq!(count(conn, "staff"), 2, "the staff stay");
    }
}
