//! The entries, each one student's vurdering with its date, and their
//! action points with the staff responsible for them
//! (features/individual-reviews.md). A write that touches more than one row
//! runs in one transaction.

use std::collections::HashSet;

use chrono::NaiveDate;
use rusqlite::types::{FromSql, FromSqlError, FromSqlResult, ToSql, ToSqlOutput, ValueRef};
use rusqlite::{Connection, Row, Transaction, params};

use crate::domain::reviews::{ActionPoint, ByScale, Colour, Colours, Entry, Rating};
use crate::error::AppError;
use crate::storage::database::Database;
use crate::storage::sqlite_errors;

/// One of a student's entries, with its date.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EntryRecord {
    pub id: i64,
    pub student_id: i64,
    pub held_on: NaiveDate,
    pub entry: Entry,
}

/// The colours of one of a student's entries, with its date.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct EntryColoursRecord {
    pub student_id: i64,
    pub held_on: NaiveDate,
    /// `None` on a scale without a colour.
    pub colours: Colours,
}

/// One of a student's entries, by its ID and date.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct EntryDateRecord {
    pub id: i64,
    pub held_on: NaiveDate,
}

/// The columns of an entry's two ratings, in the order `ratings` reads them.
const RATING_COLUMNS: &str = "wellbeing_colour, wellbeing_text, readiness_colour, readiness_text";

/// A student's entries, newest first: by date, and of two on one date the
/// one stored later, which has the higher ID (features/individual-reviews.md
/// Previous vurdering). Every read orders entries this way or turned round.
const NEWEST_FIRST: &str = "held_on DESC, id DESC";

/// The same, oldest first.
const OLDEST_FIRST: &str = "held_on, id";

impl Database {
    /// The colours of every entry with its date, oldest first.
    pub fn entry_colours(&self) -> Result<Vec<EntryColoursRecord>, AppError> {
        let mut statement = self
            .conn
            .prepare(&format!(
                "SELECT student_id, held_on, wellbeing_colour, readiness_colour
                 FROM entries ORDER BY {OLDEST_FIRST}"
            ))
            .map_err(on_read)?;
        let rows = statement
            .query_map([], |row| {
                Ok(EntryColoursRecord {
                    student_id: row.get(0)?,
                    held_on: row.get(1)?,
                    colours: ByScale {
                        wellbeing: row.get(2)?,
                        readiness: row.get(3)?,
                    },
                })
            })
            .map_err(on_read)?;
        rows.map(|row| row.map_err(on_read)).collect()
    }

    /// The entries of `student_id`, oldest first.
    pub fn student_entries(&self, student_id: i64) -> Result<Vec<EntryRecord>, AppError> {
        self.query_entries(
            &format!(
                "SELECT id, student_id, held_on, {RATING_COLUMNS}
                 FROM entries WHERE student_id = ?1 ORDER BY {OLDEST_FIRST}"
            ),
            [student_id],
        )
    }

    /// Each student's `count` latest entries, current or former, by student
    /// ID and newest first.
    pub fn latest_entries(&self, count: usize) -> Result<Vec<EntryRecord>, AppError> {
        let count = i64::try_from(count).unwrap_or(i64::MAX);
        self.query_entries(
            &format!(
                "SELECT id, student_id, held_on, {RATING_COLUMNS}
                 FROM (
                     SELECT *, row_number() OVER (
                         PARTITION BY student_id ORDER BY {NEWEST_FIRST}
                     ) AS newest
                     FROM entries
                 )
                 WHERE newest <= ?1
                 ORDER BY student_id, newest"
            ),
            [count],
        )
    }

    /// The IDs of each student's latest entry.
    pub fn latest_entry_ids(&self) -> Result<HashSet<i64>, AppError> {
        let mut statement = self
            .conn
            .prepare(&format!(
                "SELECT id FROM (
                     SELECT id, row_number() OVER (
                         PARTITION BY student_id ORDER BY {NEWEST_FIRST}
                     ) AS newest
                     FROM entries
                 )
                 WHERE newest = 1"
            ))
            .map_err(on_read)?;
        let rows = statement.query_map([], |row| row.get(0)).map_err(on_read)?;
        rows.map(|row| row.map_err(on_read)).collect()
    }

    /// The student's latest entry; `None` without one.
    pub fn latest_entry_of(&self, student_id: i64) -> Result<Option<EntryDateRecord>, AppError> {
        Ok(self.newest_entry_dates(student_id, 1)?.into_iter().next())
    }

    /// The student's `count` newest entries, newest first.
    pub fn newest_entry_dates(
        &self,
        student_id: i64,
        count: usize,
    ) -> Result<Vec<EntryDateRecord>, AppError> {
        let count = i64::try_from(count).unwrap_or(i64::MAX);
        let mut statement = self
            .conn
            .prepare_cached(&format!(
                "SELECT id, held_on FROM entries WHERE student_id = ?1
                 ORDER BY {NEWEST_FIRST} LIMIT ?2"
            ))
            .map_err(on_read)?;
        let rows = statement
            .query_map(params![student_id, count], |row| {
                Ok(EntryDateRecord {
                    id: row.get(0)?,
                    held_on: row.get(1)?,
                })
            })
            .map_err(on_read)?;
        rows.map(|row| row.map_err(on_read)).collect()
    }

    /// Moves an entry to `held_on`; everything in it stays.
    pub fn set_entry_date(&mut self, id: i64, held_on: NaiveDate) -> Result<(), AppError> {
        let changed = self
            .conn
            .execute(
                "UPDATE entries SET held_on = ?2 WHERE id = ?1",
                params![id, held_on],
            )
            .map_err(on_write)?;
        if changed == 0 {
            Err(AppError::EntryClosed)
        } else {
            Ok(())
        }
    }

    /// Stores a new entry for the student on `held_on`, with its action
    /// points and their staff. Gives its ID.
    pub fn insert_entry(
        &mut self,
        student_id: i64,
        held_on: NaiveDate,
        entry: &Entry,
    ) -> Result<i64, AppError> {
        let transaction = self.conn.transaction().map_err(on_write)?;
        let id: i64 = transaction
            .query_row(
                "INSERT INTO entries (student_id, held_on,
                     wellbeing_colour, wellbeing_text, readiness_colour, readiness_text)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                 RETURNING id",
                params![
                    student_id,
                    held_on,
                    entry.wellbeing.colour,
                    entry.wellbeing.text,
                    entry.readiness.colour,
                    entry.readiness.text,
                ],
                |row| row.get(0),
            )
            .map_err(on_write)?;
        write_action_points(&transaction, id, entry)?;
        transaction.commit().map_err(on_write)?;
        Ok(id)
    }

    /// Replaces an entry's ratings, action points and their staff; its
    /// student and date stay.
    pub fn update_entry(&mut self, id: i64, entry: &Entry) -> Result<(), AppError> {
        let transaction = self.conn.transaction().map_err(on_write)?;
        let changed = transaction
            .execute(
                "UPDATE entries SET wellbeing_colour = ?2, wellbeing_text = ?3,
                     readiness_colour = ?4, readiness_text = ?5
                 WHERE id = ?1",
                params![
                    id,
                    entry.wellbeing.colour,
                    entry.wellbeing.text,
                    entry.readiness.colour,
                    entry.readiness.text,
                ],
            )
            .map_err(on_write)?;
        if changed == 0 {
            return Err(AppError::EntryClosed);
        }
        transaction
            .execute("DELETE FROM action_points WHERE entry_id = ?1", [id])
            .map_err(on_write)?;
        write_action_points(&transaction, id, entry)?;
        transaction.commit().map_err(on_write)
    }

    /// Deletes an entry with its action points and their staff.
    pub fn delete_entry(&mut self, id: i64) -> Result<(), AppError> {
        self.conn
            .execute("DELETE FROM entries WHERE id = ?1", [id])
            .map_err(on_write)?;
        Ok(())
    }

    /// The entries a query gives in the columns `id, student_id, held_on`
    /// and the four of `RATING_COLUMNS`, with their action points.
    fn query_entries(
        &self,
        sql: &str,
        params: impl rusqlite::Params,
    ) -> Result<Vec<EntryRecord>, AppError> {
        let mut statement = self.conn.prepare(sql).map_err(on_read)?;
        let rows = statement
            .query_map(params, |row| {
                Ok((row.get(0)?, row.get(1)?, row.get(2)?, ratings(row, 3)?))
            })
            .map_err(on_read)?;
        rows.map(|row| {
            let (id, student_id, held_on, ratings) = row.map_err(on_read)?;
            Ok(EntryRecord {
                id,
                student_id,
                held_on,
                entry: entry_with_action_points(&self.conn, id, ratings)?,
            })
        })
        .collect()
    }
}

/// Writes the entry's action points, in the order typed, and their staff.
fn write_action_points(
    transaction: &Transaction<'_>,
    entry_id: i64,
    entry: &Entry,
) -> Result<(), AppError> {
    for (position, point) in (0_i64..).zip(&entry.action_points) {
        transaction
            .execute(
                "INSERT INTO action_points (entry_id, position, text) VALUES (?1, ?2, ?3)",
                params![entry_id, position, point.text],
            )
            .map_err(on_write)?;
        for staff_id in &point.staff {
            transaction
                .execute(
                    "INSERT INTO responsible_staff (entry_id, position, staff_id)
                     VALUES (?1, ?2, ?3)",
                    params![entry_id, position, staff_id],
                )
                .map_err(on_write)?;
        }
    }
    Ok(())
}

/// The two ratings in the four columns from `first` on, as `RATING_COLUMNS`
/// names them.
fn ratings(row: &Row<'_>, first: usize) -> rusqlite::Result<ByScale<Rating>> {
    let rating = |colour, text| -> rusqlite::Result<Rating> {
        Ok(Rating {
            colour: row.get(colour)?,
            text: row.get(text)?,
        })
    };
    Ok(ByScale {
        wellbeing: rating(first, first + 1)?,
        readiness: rating(first + 2, first + 3)?,
    })
}

fn entry_with_action_points(
    conn: &Connection,
    entry_id: i64,
    ratings: ByScale<Rating>,
) -> Result<Entry, AppError> {
    let mut statement = conn
        .prepare_cached("SELECT text FROM action_points WHERE entry_id = ?1 ORDER BY position")
        .map_err(on_read)?;
    let mut action_points: Vec<ActionPoint> = statement
        .query_map([entry_id], |row| {
            row.get::<_, String>(0).map(ActionPoint::new)
        })
        .map_err(on_read)?
        .collect::<Result<_, _>>()
        .map_err(on_read)?;
    let mut responsible = conn
        .prepare_cached(
            "SELECT position, staff_id FROM responsible_staff
             WHERE entry_id = ?1 ORDER BY position, staff_id",
        )
        .map_err(on_read)?;
    let pairs = responsible
        .query_map([entry_id], |row| {
            Ok((row.get::<_, i64>(0)?, row.get::<_, i64>(1)?))
        })
        .map_err(on_read)?;
    for pair in pairs {
        let (position, staff_id) = pair.map_err(on_read)?;
        let point = usize::try_from(position)
            .ok()
            .and_then(|position| action_points.get_mut(position));
        if let Some(point) = point {
            point.staff.push(staff_id);
        }
    }
    Ok(Entry {
        wellbeing: ratings.wellbeing,
        readiness: ratings.readiness,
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

    /// A file with two students, Mads (1) and Peter (2).
    fn new_database() -> (tempfile::TempDir, Database) {
        let dir = tempfile::tempdir().unwrap();
        let mut database =
            Database::open(&dir.path().join("test.sqlite"), OpenMode::Create, |_| {}).unwrap();
        database
            .insert_student("Mads Hansen", august(2025))
            .unwrap();
        database
            .insert_student("Peter Jensen", august(2025))
            .unwrap();
        (dir, database)
    }

    fn date(year: i32, month: u32, day: u32) -> NaiveDate {
        NaiveDate::from_ymd_opt(year, month, day).unwrap()
    }

    /// An entry with a Trivsel colour and text.
    fn entry(colour: Option<Colour>, text: &str, action_points: &[&str]) -> Entry {
        Entry {
            wellbeing: rating(colour, text),
            readiness: Rating::default(),
            action_points: action_points
                .iter()
                .map(|&point| ActionPoint::new(point))
                .collect(),
        }
    }

    fn rating(colour: Option<Colour>, text: &str) -> Rating {
        Rating {
            colour,
            text: text.into(),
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

    fn dated(records: Vec<EntryRecord>) -> Vec<(i64, NaiveDate, Entry)> {
        records
            .into_iter()
            .map(|record| (record.student_id, record.held_on, record.entry))
            .collect()
    }

    #[test]
    fn keeps_an_entry_with_its_date_ratings_and_action_points() {
        let (_dir, mut database) = new_database();
        let both = Entry {
            readiness: rating(Some(Colour::Green), "Klar til praktik."),
            ..entry(Some(Colour::Yellow), "Sover dårligt.", &["Ring til mor"])
        };

        let id = database.insert_entry(1, date(2026, 12, 9), &both).unwrap();

        let kept = database.student_entries(1).unwrap();
        assert_eq!(kept[0].id, id);
        assert_eq!(dated(kept), [(1, date(2026, 12, 9), both)]);
        assert!(database.student_entries(2).unwrap().is_empty());
    }

    #[test]
    fn lists_entries_oldest_first_and_of_two_on_one_date_the_one_stored_later_last() {
        let (_dir, mut database) = new_database();
        let december = entry(Some(Colour::Green), "December.", &[]);
        let first = entry(Some(Colour::Red), "Første.", &[]);
        let second = entry(None, "Anden.", &[]);
        database
            .insert_entry(1, date(2026, 12, 9), &december)
            .unwrap();
        database.insert_entry(1, date(2026, 8, 12), &first).unwrap();
        database
            .insert_entry(1, date(2026, 8, 12), &second)
            .unwrap();
        database.insert_entry(2, date(2026, 10, 1), &first).unwrap();

        assert_eq!(
            dated(database.student_entries(1).unwrap()),
            [
                (1, date(2026, 8, 12), first.clone()),
                (1, date(2026, 8, 12), second),
                (1, date(2026, 12, 9), december),
            ]
        );
        let colours: Vec<_> = database
            .entry_colours()
            .unwrap()
            .into_iter()
            .map(|each| (each.student_id, each.held_on, each.colours.wellbeing))
            .collect();
        assert_eq!(
            colours,
            [
                (1, date(2026, 8, 12), Some(Colour::Red)),
                (1, date(2026, 8, 12), None),
                (2, date(2026, 10, 1), Some(Colour::Red)),
                (1, date(2026, 12, 9), Some(Colour::Green)),
            ]
        );
    }

    #[test]
    fn finds_each_students_latest_entries_newest_first() {
        let (_dir, mut database) = new_database();
        database.insert_student("Åse Bøgh", august(2026)).unwrap();
        let first = entry(Some(Colour::Red), "Første.", &["Ring til mor"]);
        let second = entry(Some(Colour::Green), "Anden.", &[]);
        let august = entry(Some(Colour::Yellow), "August.", &[]);
        database.insert_entry(1, date(2026, 12, 9), &first).unwrap();
        let latest = database
            .insert_entry(1, date(2026, 12, 9), &second)
            .unwrap();
        database
            .insert_entry(1, date(2026, 8, 12), &august)
            .unwrap();
        let peter = database.insert_entry(2, date(2026, 8, 12), &first).unwrap();

        assert_eq!(
            dated(database.latest_entries(2).unwrap()),
            [
                (1, date(2026, 12, 9), second.clone()),
                (1, date(2026, 12, 9), first.clone()),
                (2, date(2026, 8, 12), first.clone()),
            ],
            "none for Åse"
        );
        assert_eq!(
            dated(database.latest_entries(1).unwrap()),
            [
                (1, date(2026, 12, 9), second),
                (2, date(2026, 8, 12), first)
            ]
        );
        assert_eq!(
            database.latest_entry_ids().unwrap(),
            HashSet::from([latest, peter])
        );
        assert_eq!(
            database.latest_entry_of(1).unwrap(),
            Some(EntryDateRecord {
                id: latest,
                held_on: date(2026, 12, 9),
            })
        );
        assert_eq!(
            database
                .newest_entry_dates(1, 2)
                .unwrap()
                .iter()
                .map(|each| each.held_on)
                .collect::<Vec<_>>(),
            [date(2026, 12, 9), date(2026, 12, 9)]
        );
        assert_eq!(database.latest_entry_of(3).unwrap(), None);
    }

    #[test]
    fn replaces_an_entry_and_its_action_points_and_keeps_its_date() {
        let (_dir, mut database) = new_database();
        let first = entry(
            Some(Colour::Red),
            "Sover dårligt.",
            &["Ring til mor", "Tal med Søren"],
        );
        let second = entry(None, "Sover bedre.", &["Følg op"]);
        let id = database.insert_entry(1, date(2026, 8, 12), &first).unwrap();

        database.update_entry(id, &second).unwrap();

        assert_eq!(
            dated(database.student_entries(1).unwrap()),
            [(1, date(2026, 8, 12), second)]
        );
        assert_eq!(count(&database, "entries"), 1);
        assert_eq!(count(&database, "action_points"), 1);
        assert_eq!(
            database.update_entry(99, &first),
            Err(AppError::EntryClosed),
            "no such entry"
        );
    }

    #[test]
    fn keeps_each_action_points_responsible_staff_and_replaces_them_with_the_entry() {
        let (_dir, mut database) = new_database();
        database
            .conn
            .execute_batch(
                "INSERT INTO staff (name, initials) VALUES ('Karen Søgaard', 'KASØ');
                 INSERT INTO staff (name, initials) VALUES ('Bo Ravn', 'BORA');",
            )
            .unwrap();
        let mut typed = entry(None, "", &["Ring til mor", "Følg op", "Tal med Søren"]);
        typed.action_points[0].staff = vec![1, 2];
        typed.action_points[2].staff = vec![2];
        let id = database.insert_entry(1, date(2026, 12, 9), &typed).unwrap();

        assert_eq!(database.student_entries(1).unwrap()[0].entry, typed);
        assert_eq!(count(&database, "responsible_staff"), 3);

        let mut changed = entry(None, "", &["Ring til mor"]);
        changed.action_points[0].staff = vec![2];
        database.update_entry(id, &changed).unwrap();

        assert_eq!(database.student_entries(1).unwrap()[0].entry, changed);
        assert_eq!(count(&database, "responsible_staff"), 1);
        database.delete_entry(id).unwrap();
        assert_eq!(count(&database, "responsible_staff"), 0);
    }

    #[test]
    fn moves_an_entry_to_another_date_with_everything_in_it() {
        let (_dir, mut database) = new_database();
        let kept = entry(Some(Colour::Green), "Trives.", &["Følg op"]);
        let id = database.insert_entry(1, date(2026, 12, 9), &kept).unwrap();

        database.set_entry_date(id, date(2026, 12, 4)).unwrap();

        assert_eq!(
            dated(database.student_entries(1).unwrap()),
            [(1, date(2026, 12, 4), kept)]
        );
        assert_eq!(
            database.set_entry_date(99, date(2026, 12, 4)),
            Err(AppError::EntryClosed)
        );
    }

    #[test]
    fn deletes_an_entry_with_its_action_points() {
        let (_dir, mut database) = new_database();
        let id = database
            .insert_entry(
                1,
                date(2026, 12, 9),
                &entry(Some(Colour::Green), "", &["Følg op"]),
            )
            .unwrap();

        database.delete_entry(id).unwrap();

        assert!(database.student_entries(1).unwrap().is_empty());
        assert_eq!(count(&database, "action_points"), 0);
    }

    #[test]
    fn only_a_student_in_the_file_can_have_an_entry() {
        let (_dir, mut database) = new_database();

        let saved = database.insert_entry(7, date(2026, 12, 9), &entry(Some(Colour::Red), "", &[]));

        assert!(saved.is_err());
        assert_eq!(count(&database, "entries"), 0);
    }

    #[test]
    fn the_tables_refuse_data_the_rules_do_not_allow() {
        let (_dir, database) = new_database();
        let conn = &database.conn;
        let insert_entry = |held_on: &str, colours: [&str; 2], texts: [&str; 2]| {
            conn.execute(
                "INSERT INTO entries (student_id, held_on,
                     wellbeing_colour, wellbeing_text, readiness_colour, readiness_text)
                 VALUES (1, ?1, ?2, ?3, ?4, ?5)",
                params![held_on, colours[0], texts[0], colours[1], texts[1]],
            )
        };
        let long = "x".repeat(2001);
        let day = "2026-12-09";

        assert!(
            insert_entry(day, ["blue", "red"], ["", ""]).is_err(),
            "not a colour"
        );
        assert!(
            insert_entry(day, ["red", "blue"], ["", ""]).is_err(),
            "not a colour"
        );
        assert!(
            insert_entry(day, ["red", "red"], [&long, ""]).is_err(),
            "long Trivsel text"
        );
        assert!(
            insert_entry(day, ["red", "red"], ["", &long]).is_err(),
            "long Parathed text"
        );
        assert!(
            insert_entry("9-12-2026", ["red", "red"], ["", ""]).is_err(),
            "not a stored date"
        );
        assert!(insert_entry(day, ["red", "green"], ["", ""]).is_ok());
        let insert_point = |text: &str| {
            conn.execute(
                "INSERT INTO action_points (entry_id, position, text) VALUES (1, 0, ?1)",
                [text],
            )
        };
        assert!(insert_point("").is_err(), "empty action point");
        assert!(insert_point(&"x".repeat(301)).is_err(), "long action point");
        assert!(insert_point("Følg op").is_ok());
    }

    #[test]
    fn deleting_a_student_deletes_everything_that_is_theirs() {
        let (_dir, mut database) = new_database();
        database
            .insert_entry(
                1,
                date(2026, 12, 9),
                &entry(Some(Colour::Red), "Sover dårligt.", &["Ring hjem"]),
            )
            .unwrap();
        database
            .insert_entry(2, date(2026, 12, 9), &entry(None, "Trives.", &["Ros ham"]))
            .unwrap();

        database.delete_student(1).unwrap();

        assert_eq!(count(&database, "students"), 1);
        assert_eq!(count(&database, "entries"), 1);
        assert_eq!(count(&database, "action_points"), 1);
        assert_eq!(database.delete_student(1), Err(AppError::StudentNotFound));
    }
}
