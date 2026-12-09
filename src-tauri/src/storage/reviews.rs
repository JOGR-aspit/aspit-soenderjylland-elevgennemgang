//! The reviews, their participants, entries and action points. A write that
//! touches more than one row runs in one transaction.

use std::collections::HashMap;

use chrono::NaiveDate;
use rusqlite::types::{FromSql, FromSqlError, FromSqlResult, ToSql, ToSqlOutput, ValueRef};
use rusqlite::{Connection, params};

use crate::domain::reviews::{Colour, Entry};
use crate::error::AppError;
use crate::storage::database::Database;
use crate::storage::sqlite_errors;
use crate::storage::students::StudentRecord;

/// A review as stored. The ID is also its creation sequence.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ReviewRecord {
    pub id: i64,
    pub held_on: NaiveDate,
}

/// A student's most recent entry from before a given review.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PreviousEntryRecord {
    pub student_id: i64,
    /// The date of the review the entry is from.
    pub held_on: NaiveDate,
    pub entry: Entry,
}

impl Database {
    /// Every review, oldest first: by date, and by creation for reviews on
    /// the same date.
    pub fn reviews(&self) -> Result<Vec<ReviewRecord>, AppError> {
        let mut statement = self
            .conn
            .prepare("SELECT id, held_on FROM reviews ORDER BY held_on, id")
            .map_err(on_read)?;
        let rows = statement
            .query_map([], |row| {
                Ok(ReviewRecord {
                    id: row.get(0)?,
                    held_on: row.get(1)?,
                })
            })
            .map_err(on_read)?;
        rows.map(|row| row.map_err(on_read)).collect()
    }

    /// Starts a review on `held_on` with the given students. Gives the new
    /// review's ID.
    pub fn insert_review(&self, held_on: NaiveDate, participants: &[i64]) -> Result<i64, AppError> {
        let transaction = self.conn.unchecked_transaction().map_err(on_write)?;
        transaction
            .execute("INSERT INTO reviews (held_on) VALUES (?1)", [held_on])
            .map_err(on_write)?;
        let id = transaction.last_insert_rowid();
        for student_id in participants {
            transaction
                .execute(
                    "INSERT INTO review_participants (review_id, student_id) VALUES (?1, ?2)",
                    [id, *student_id],
                )
                .map_err(on_write)?;
        }
        transaction.commit().map_err(on_write)?;
        Ok(id)
    }

    pub fn set_review_date(&self, id: i64, held_on: NaiveDate) -> Result<(), AppError> {
        let changed = self
            .conn
            .execute(
                "UPDATE reviews SET held_on = ?2 WHERE id = ?1",
                params![id, held_on],
            )
            .map_err(on_write)?;
        if changed == 0 {
            Err(AppError::ReviewClosed)
        } else {
            Ok(())
        }
    }

    /// The students in a review, in the order they were added.
    pub fn participants(&self, review_id: i64) -> Result<Vec<StudentRecord>, AppError> {
        self.query_students(
            "SELECT s.id, s.name, s.start_month, s.archived_on
             FROM review_participants p JOIN students s ON s.id = p.student_id
             WHERE p.review_id = ?1
             ORDER BY s.id",
            [review_id],
        )
    }

    /// The entries in a review, by student ID.
    pub fn entries(&self, review_id: i64) -> Result<HashMap<i64, Entry>, AppError> {
        let mut statement = self
            .conn
            .prepare("SELECT id, student_id, colour, summary FROM entries WHERE review_id = ?1")
            .map_err(on_read)?;
        let rows = statement
            .query_map([review_id], |row| {
                Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?))
            })
            .map_err(on_read)?;
        rows.map(|row| {
            let (entry_id, student_id, colour, summary) = row.map_err(on_read)?;
            let entry = entry_with_action_points(&self.conn, entry_id, colour, summary)?;
            Ok((student_id, entry))
        })
        .collect()
    }

    /// For each participant in `review`, their most recent entry from a
    /// review before it: the latest date, and for reviews on the same date
    /// the one created last. A review they had no entry in is skipped.
    pub fn previous_entries(
        &self,
        review: ReviewRecord,
    ) -> Result<Vec<PreviousEntryRecord>, AppError> {
        let mut statement = self
            .conn
            .prepare(
                "SELECT entry_id, student_id, held_on, colour, summary FROM (
                     SELECT e.id AS entry_id, e.student_id, r.held_on, e.colour, e.summary,
                            row_number() OVER (
                                PARTITION BY e.student_id ORDER BY r.held_on DESC, r.id DESC
                            ) AS newest
                     FROM entries e JOIN reviews r ON r.id = e.review_id
                     WHERE (r.held_on, r.id) < (?1, ?2)
                       AND e.student_id IN (
                           SELECT student_id FROM review_participants WHERE review_id = ?2
                       )
                 )
                 WHERE newest = 1",
            )
            .map_err(on_read)?;
        let rows = statement
            .query_map(params![review.held_on, review.id], |row| {
                Ok((
                    row.get(0)?,
                    row.get(1)?,
                    row.get(2)?,
                    row.get(3)?,
                    row.get(4)?,
                ))
            })
            .map_err(on_read)?;
        rows.map(|row| {
            let (entry_id, student_id, held_on, colour, summary) = row.map_err(on_read)?;
            Ok(PreviousEntryRecord {
                student_id,
                held_on,
                entry: entry_with_action_points(&self.conn, entry_id, colour, summary)?,
            })
        })
        .collect()
    }

    /// Replaces a student's entry in a review with `entry`, or deletes it
    /// when `None`. The student must take part in the review.
    pub fn save_entry(
        &self,
        review_id: i64,
        student_id: i64,
        entry: Option<&Entry>,
    ) -> Result<(), AppError> {
        let transaction = self.conn.unchecked_transaction().map_err(on_write)?;
        match entry {
            None => {
                transaction
                    .execute(
                        "DELETE FROM entries WHERE review_id = ?1 AND student_id = ?2",
                        [review_id, student_id],
                    )
                    .map_err(on_write)?;
            }
            Some(entry) => {
                let entry_id: i64 = transaction
                    .query_row(
                        "INSERT INTO entries (review_id, student_id, colour, summary)
                         VALUES (?1, ?2, ?3, ?4)
                         ON CONFLICT (review_id, student_id)
                         DO UPDATE SET colour = excluded.colour, summary = excluded.summary
                         RETURNING id",
                        params![review_id, student_id, entry.colour, entry.summary],
                        |row| row.get(0),
                    )
                    .map_err(on_write)?;
                transaction
                    .execute("DELETE FROM action_points WHERE entry_id = ?1", [entry_id])
                    .map_err(on_write)?;
                for (position, text) in (0_i64..).zip(&entry.action_points) {
                    transaction
                        .execute(
                            "INSERT INTO action_points (entry_id, position, text)
                             VALUES (?1, ?2, ?3)",
                            params![entry_id, position, text],
                        )
                        .map_err(on_write)?;
                }
            }
        }
        transaction.commit().map_err(on_write)
    }
}

fn entry_with_action_points(
    conn: &Connection,
    entry_id: i64,
    colour: Option<Colour>,
    summary: String,
) -> Result<Entry, AppError> {
    let mut statement = conn
        .prepare_cached("SELECT text FROM action_points WHERE entry_id = ?1 ORDER BY position")
        .map_err(on_read)?;
    let action_points = statement
        .query_map([entry_id], |row| row.get(0))
        .map_err(on_read)?
        .collect::<Result<_, _>>()
        .map_err(on_read)?;
    Ok(Entry {
        colour,
        summary,
        action_points,
    })
}

impl ToSql for Colour {
    fn to_sql(&self) -> rusqlite::Result<ToSqlOutput<'_>> {
        Ok(ToSqlOutput::from(match self {
            Self::Green => "green",
            Self::Yellow => "yellow",
            Self::Red => "red",
        }))
    }
}

impl FromSql for Colour {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        match value.as_str()? {
            "green" => Ok(Self::Green),
            "yellow" => Ok(Self::Yellow),
            "red" => Ok(Self::Red),
            _ => Err(FromSqlError::InvalidType),
        }
    }
}

fn on_read(error: rusqlite::Error) -> AppError {
    sqlite_errors::on_read(&error)
}

fn on_write(error: rusqlite::Error) -> AppError {
    sqlite_errors::on_write(&error, AppError::CannotWrite)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::semester::test_terms::august;
    use crate::storage::database::OpenMode;

    fn new_database() -> (tempfile::TempDir, Database) {
        let dir = tempfile::tempdir().unwrap();
        let database = Database::open(&dir.path().join("test.sqlite"), OpenMode::Create).unwrap();
        (dir, database)
    }

    fn date(year: i32, month: u32, day: u32) -> NaiveDate {
        NaiveDate::from_ymd_opt(year, month, day).unwrap()
    }

    fn entry(colour: Option<Colour>, summary: &str, action_points: &[&str]) -> Entry {
        Entry {
            colour,
            summary: summary.into(),
            action_points: action_points.iter().map(|&point| point.into()).collect(),
        }
    }

    fn count(database: &Database, table: &str) -> i64 {
        database
            .conn
            .query_row(&format!("SELECT count(*) FROM {table}"), [], |row| {
                row.get(0)
            })
            .unwrap()
    }

    /// A file with two students and a review they both take part in.
    fn database_with_review() -> (tempfile::TempDir, Database, i64) {
        let (dir, database) = new_database();
        database
            .insert_student("Mads Hansen", august(2025))
            .unwrap();
        database
            .insert_student("Peter Jensen", august(2025))
            .unwrap();
        let review = database.insert_review(date(2026, 12, 9), &[1, 2]).unwrap();
        (dir, database, review)
    }

    #[test]
    fn keeps_a_review_and_its_participants() {
        let (_dir, database, review) = database_with_review();

        assert_eq!(
            database.reviews().unwrap(),
            [ReviewRecord {
                id: review,
                held_on: date(2026, 12, 9),
            }]
        );
        let names: Vec<_> = database
            .participants(review)
            .unwrap()
            .into_iter()
            .map(|student| student.name)
            .collect();
        assert_eq!(names, ["Mads Hansen", "Peter Jensen"]);
    }

    #[test]
    fn lists_reviews_by_date_and_then_by_creation() {
        let (_dir, database) = new_database();
        database.insert_review(date(2026, 12, 9), &[]).unwrap();
        database.insert_review(date(2026, 8, 12), &[]).unwrap();
        database.insert_review(date(2026, 8, 12), &[]).unwrap();

        let ids: Vec<_> = database.reviews().unwrap().iter().map(|r| r.id).collect();

        assert_eq!(ids, [2, 3, 1]);
    }

    #[test]
    fn replaces_an_entry_and_its_action_points() {
        let (_dir, database, review) = database_with_review();
        let first = entry(
            Some(Colour::Red),
            "Sover dårligt.",
            &["Ring til mor", "Tal med Søren"],
        );
        let second = entry(None, "Sover bedre.", &["Følg op"]);

        database.save_entry(review, 1, Some(&first)).unwrap();
        assert_eq!(database.entries(review).unwrap()[&1], first);

        database.save_entry(review, 1, Some(&second)).unwrap();
        assert_eq!(database.entries(review).unwrap()[&1], second);
        assert_eq!(count(&database, "entries"), 1);
        assert_eq!(count(&database, "action_points"), 1);
    }

    #[test]
    fn deletes_an_entry_with_its_action_points() {
        let (_dir, database, review) = database_with_review();
        let kept = entry(Some(Colour::Green), "", &["Følg op"]);
        database.save_entry(review, 1, Some(&kept)).unwrap();

        database.save_entry(review, 1, None).unwrap();

        assert!(database.entries(review).unwrap().is_empty());
        assert_eq!(count(&database, "action_points"), 0);
    }

    #[test]
    fn only_a_participant_can_have_an_entry() {
        let (_dir, database) = new_database();
        database
            .insert_student("Mads Hansen", august(2025))
            .unwrap();
        let review = database.insert_review(date(2026, 12, 9), &[]).unwrap();

        let saved = database.save_entry(review, 1, Some(&entry(Some(Colour::Red), "", &[])));

        assert!(saved.is_err());
        assert_eq!(count(&database, "entries"), 0);
    }

    #[test]
    fn a_changed_date_is_kept() {
        let (_dir, database, review) = database_with_review();

        database.set_review_date(review, date(2026, 12, 1)).unwrap();

        assert_eq!(database.reviews().unwrap()[0].held_on, date(2026, 12, 1));
        assert_eq!(
            database.set_review_date(99, date(2026, 12, 1)),
            Err(AppError::ReviewClosed)
        );
    }

    #[test]
    fn deleting_a_student_or_a_review_removes_what_belongs_to_it() {
        let (_dir, database, review) = database_with_review();
        let full = entry(Some(Colour::Yellow), "Trives.", &["Følg op"]);
        database.save_entry(review, 1, Some(&full)).unwrap();
        database.save_entry(review, 2, Some(&full)).unwrap();

        database
            .conn
            .execute("DELETE FROM students WHERE id = 1", [])
            .unwrap();
        assert_eq!(count(&database, "review_participants"), 1);
        assert_eq!(count(&database, "entries"), 1);
        assert_eq!(count(&database, "action_points"), 1);

        database.conn.execute("DELETE FROM reviews", []).unwrap();
        assert_eq!(count(&database, "review_participants"), 0);
        assert_eq!(count(&database, "entries"), 0);
        assert_eq!(count(&database, "action_points"), 0);
    }

    #[test]
    fn the_tables_refuse_data_the_rules_do_not_allow() {
        let (_dir, database, review) = database_with_review();
        let conn = &database.conn;
        let insert_entry = |student: i64, colour: &str, summary: &str| {
            conn.execute(
                "INSERT INTO entries (review_id, student_id, colour, summary)
                 VALUES (?1, ?2, ?3, ?4)",
                params![review, student, colour, summary],
            )
        };

        assert!(insert_entry(1, "blue", "").is_err(), "not a colour");
        assert!(
            insert_entry(1, "red", &"x".repeat(2001)).is_err(),
            "long summary"
        );
        assert!(insert_entry(1, "red", "").is_ok());
        let insert_point = |text: &str| {
            conn.execute(
                "INSERT INTO action_points (entry_id, position, text) VALUES (1, 0, ?1)",
                [text],
            )
        };
        assert!(insert_point("").is_err(), "empty action point");
        assert!(insert_point(&"x".repeat(301)).is_err(), "long action point");
        assert!(insert_point("Følg op").is_ok());
        assert!(
            conn.execute("INSERT INTO reviews (held_on) VALUES ('9-12-2026')", [])
                .is_err(),
            "not a stored date"
        );
    }
}
