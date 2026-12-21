//! The reviews, their participants, entries and action points. A write that
//! touches more than one row runs in one transaction.

use std::collections::{HashMap, HashSet};

use chrono::NaiveDate;
use rusqlite::types::{FromSql, FromSqlError, FromSqlResult, ToSql, ToSqlOutput, ValueRef};
use rusqlite::{Connection, Row, params};

use crate::domain::reviews::{ActionPoint, ByScale, Colour, Colours, Entry, Rating};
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

/// The colours of one student's entry, with the date it is from.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct EntryColoursRecord {
    pub student_id: i64,
    /// The review the entry is in.
    pub review_id: i64,
    pub held_on: NaiveDate,
    /// `None` on a scale without a colour.
    pub colours: Colours,
}

/// The columns of an entry's two ratings, in the order `ratings` reads them.
const RATING_COLUMNS: &str =
    "e.wellbeing_colour, e.wellbeing_text, e.readiness_colour, e.readiness_text";

/// One of a student's entries, with the date it is from.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StudentEntryRecord {
    pub id: i64,
    pub student_id: i64,
    pub held_on: NaiveDate,
    pub entry: Entry,
}

/// Each student's entries, newest first: by date, and of entries on one
/// date the one in the review created later, which is how
/// `entry_colours` orders them, turned round.
const NEWEST_ENTRY_FIRST: &str = "row_number() OVER (
    PARTITION BY e.student_id ORDER BY r.held_on DESC, r.id DESC, e.id DESC
)";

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
    pub fn insert_review(
        &mut self,
        held_on: NaiveDate,
        participants: &[i64],
    ) -> Result<i64, AppError> {
        let transaction = self.conn.transaction().map_err(on_write)?;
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

    pub fn set_review_date(&mut self, id: i64, held_on: NaiveDate) -> Result<(), AppError> {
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
            .prepare(&format!(
                "SELECT e.id, e.student_id, {RATING_COLUMNS} FROM entries e WHERE review_id = ?1"
            ))
            .map_err(on_read)?;
        let rows = statement
            .query_map([review_id], |row| {
                Ok((row.get(0)?, row.get(1)?, ratings(row, 2)?))
            })
            .map_err(on_read)?;
        rows.map(|row| {
            let (entry_id, student_id, ratings) = row.map_err(on_read)?;
            let entry = entry_with_action_points(&self.conn, entry_id, ratings)?;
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
            .prepare(&format!(
                "SELECT * FROM (
                     SELECT e.id, e.student_id, r.held_on, {RATING_COLUMNS},
                            row_number() OVER (
                                PARTITION BY e.student_id ORDER BY r.held_on DESC, r.id DESC
                            ) AS newest
                     FROM entries e JOIN reviews r ON r.id = e.review_id
                     WHERE (r.held_on, r.id) < (?1, ?2)
                       AND e.student_id IN (
                           SELECT student_id FROM review_participants WHERE review_id = ?2
                       )
                 )
                 WHERE newest = 1"
            ))
            .map_err(on_read)?;
        let rows = statement
            .query_map(params![review.held_on, review.id], |row| {
                Ok((row.get(0)?, row.get(1)?, row.get(2)?, ratings(row, 3)?))
            })
            .map_err(on_read)?;
        rows.map(|row| {
            let (entry_id, student_id, held_on, ratings) = row.map_err(on_read)?;
            Ok(PreviousEntryRecord {
                student_id,
                held_on,
                entry: entry_with_action_points(&self.conn, entry_id, ratings)?,
            })
        })
        .collect()
    }

    /// The colours of every entry with its date, oldest first: by date, and
    /// for entries on the same date by the review created first.
    pub fn entry_colours(&self) -> Result<Vec<EntryColoursRecord>, AppError> {
        let mut statement = self
            .conn
            .prepare(
                "SELECT e.student_id, e.review_id, r.held_on,
                        e.wellbeing_colour, e.readiness_colour
                 FROM entries e JOIN reviews r ON r.id = e.review_id
                 ORDER BY r.held_on, r.id, e.id",
            )
            .map_err(on_read)?;
        let rows = statement
            .query_map([], |row| {
                Ok(EntryColoursRecord {
                    student_id: row.get(0)?,
                    review_id: row.get(1)?,
                    held_on: row.get(2)?,
                    colours: ByScale {
                        wellbeing: row.get(3)?,
                        readiness: row.get(4)?,
                    },
                })
            })
            .map_err(on_read)?;
        rows.map(|row| row.map_err(on_read)).collect()
    }

    /// The entries of `student_id`, oldest first, as `entry_colours` orders
    /// them.
    pub fn student_entries(&self, student_id: i64) -> Result<Vec<StudentEntryRecord>, AppError> {
        self.query_entries(
            &format!(
                "SELECT e.id, e.student_id, r.held_on, {RATING_COLUMNS}
                 FROM entries e JOIN reviews r ON r.id = e.review_id
                 WHERE e.student_id = ?1
                 ORDER BY r.held_on, r.id, e.id"
            ),
            [student_id],
        )
    }

    /// Each student's latest entry, current or former, in the order of the
    /// students' IDs.
    pub fn latest_entries(&self) -> Result<Vec<StudentEntryRecord>, AppError> {
        self.query_entries(
            &format!(
                "SELECT id, student_id, held_on,
                        wellbeing_colour, wellbeing_text, readiness_colour, readiness_text
                 FROM (
                     SELECT e.id, e.student_id, r.held_on, {RATING_COLUMNS},
                            {NEWEST_ENTRY_FIRST} AS newest
                     FROM entries e JOIN reviews r ON r.id = e.review_id
                 )
                 WHERE newest = 1
                 ORDER BY student_id"
            ),
            [],
        )
    }

    /// The IDs of each student's latest entry, as `latest_entries` finds
    /// them.
    pub fn latest_entry_ids(&self) -> Result<HashSet<i64>, AppError> {
        let mut statement = self
            .conn
            .prepare(&format!(
                "SELECT id FROM (
                     SELECT e.id, {NEWEST_ENTRY_FIRST} AS newest
                     FROM entries e JOIN reviews r ON r.id = e.review_id
                 )
                 WHERE newest = 1"
            ))
            .map_err(on_read)?;
        let rows = statement.query_map([], |row| row.get(0)).map_err(on_read)?;
        rows.map(|row| row.map_err(on_read)).collect()
    }

    /// The entries a query gives in the columns `id, student_id, held_on`
    /// and the four of `RATING_COLUMNS`, with their action points.
    fn query_entries(
        &self,
        sql: &str,
        params: impl rusqlite::Params,
    ) -> Result<Vec<StudentEntryRecord>, AppError> {
        let mut statement = self.conn.prepare(sql).map_err(on_read)?;
        let rows = statement
            .query_map(params, |row| {
                Ok((row.get(0)?, row.get(1)?, row.get(2)?, ratings(row, 3)?))
            })
            .map_err(on_read)?;
        rows.map(|row| {
            let (id, student_id, held_on, ratings) = row.map_err(on_read)?;
            Ok(StudentEntryRecord {
                id,
                student_id,
                held_on,
                entry: entry_with_action_points(&self.conn, id, ratings)?,
            })
        })
        .collect()
    }

    /// Replaces a student's entry in a review with `entry`, or deletes it
    /// when `None`. The student must take part in the review.
    pub fn save_entry(
        &mut self,
        review_id: i64,
        student_id: i64,
        entry: Option<&Entry>,
    ) -> Result<(), AppError> {
        let transaction = self.conn.transaction().map_err(on_write)?;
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
                        "INSERT INTO entries (review_id, student_id,
                             wellbeing_colour, wellbeing_text, readiness_colour, readiness_text)
                         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                         ON CONFLICT (review_id, student_id)
                         DO UPDATE SET wellbeing_colour = excluded.wellbeing_colour,
                             wellbeing_text = excluded.wellbeing_text,
                             readiness_colour = excluded.readiness_colour,
                             readiness_text = excluded.readiness_text
                         RETURNING id",
                        params![
                            review_id,
                            student_id,
                            entry.wellbeing.colour,
                            entry.wellbeing.text,
                            entry.readiness.colour,
                            entry.readiness.text,
                        ],
                        |row| row.get(0),
                    )
                    .map_err(on_write)?;
                transaction
                    .execute("DELETE FROM action_points WHERE entry_id = ?1", [entry_id])
                    .map_err(on_write)?;
                for (position, point) in (0_i64..).zip(&entry.action_points) {
                    transaction
                        .execute(
                            "INSERT INTO action_points (entry_id, position, text)
                             VALUES (?1, ?2, ?3)",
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
            }
        }
        transaction.commit().map_err(on_write)
    }
}

/// The two ratings in the four columns from `first` on, as `RATING_COLUMNS`
/// names them. The texts are NULL where a left join found no entry.
fn ratings(row: &Row<'_>, first: usize) -> rusqlite::Result<ByScale<Rating>> {
    let rating = |colour, text| -> rusqlite::Result<Rating> {
        Ok(Rating {
            colour: row.get(colour)?,
            text: row.get::<_, Option<String>>(text)?.unwrap_or_default(),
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

    fn new_database() -> (tempfile::TempDir, Database) {
        let dir = tempfile::tempdir().unwrap();
        let database =
            Database::open(&dir.path().join("test.sqlite"), OpenMode::Create, |_| {}).unwrap();
        (dir, database)
    }

    fn date(year: i32, month: u32, day: u32) -> NaiveDate {
        NaiveDate::from_ymd_opt(year, month, day).unwrap()
    }

    /// An entry with a Trivsel colour and text.
    fn entry(colour: Option<Colour>, text: &str, action_points: &[&str]) -> Entry {
        Entry {
            wellbeing: Rating {
                colour,
                text: text.into(),
            },
            readiness: Rating::default(),
            action_points: action_points
                .iter()
                .map(|&point| ActionPoint::new(point))
                .collect(),
        }
    }

    fn readiness(colour: Option<Colour>, text: &str) -> Rating {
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

    /// A file with two students and a review they both take part in.
    fn database_with_review() -> (tempfile::TempDir, Database, i64) {
        let (dir, mut database) = new_database();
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
        let (_dir, mut database) = new_database();
        database.insert_review(date(2026, 12, 9), &[]).unwrap();
        database.insert_review(date(2026, 8, 12), &[]).unwrap();
        database.insert_review(date(2026, 8, 12), &[]).unwrap();

        let ids: Vec<_> = database.reviews().unwrap().iter().map(|r| r.id).collect();

        assert_eq!(ids, [2, 3, 1]);
    }

    #[test]
    fn lists_the_colours_of_every_entry_with_its_date_oldest_first() {
        let (_dir, mut database, latest) = database_with_review();
        database.insert_student("Åse Bøgh", august(2026)).unwrap();
        let earlier = database.insert_review(date(2026, 8, 12), &[1, 3]).unwrap();
        let same_day = database.insert_review(date(2026, 8, 12), &[1]).unwrap();
        database
            .save_entry(latest, 1, Some(&entry(Some(Colour::Green), "", &[])))
            .unwrap();
        database
            .save_entry(latest, 2, Some(&entry(None, "Trives.", &[])))
            .unwrap();
        let both = Entry {
            readiness: readiness(Some(Colour::Yellow), ""),
            ..entry(Some(Colour::Red), "", &[])
        };
        database.save_entry(same_day, 1, Some(&both)).unwrap();
        database.save_entry(earlier, 3, Some(&both)).unwrap();

        let listed: Vec<_> = database
            .entry_colours()
            .unwrap()
            .into_iter()
            .map(|each| (each.student_id, each.review_id, each.held_on, each.colours))
            .collect();

        let colours = |wellbeing, readiness| ByScale {
            wellbeing,
            readiness,
        };
        let august = date(2026, 8, 12);
        assert_eq!(
            listed,
            [
                (
                    3,
                    earlier,
                    august,
                    colours(Some(Colour::Red), Some(Colour::Yellow))
                ),
                (
                    1,
                    same_day,
                    august,
                    colours(Some(Colour::Red), Some(Colour::Yellow))
                ),
                (
                    1,
                    latest,
                    date(2026, 12, 9),
                    colours(Some(Colour::Green), None)
                ),
                (2, latest, date(2026, 12, 9), colours(None, None)),
            ],
            "a participant without an entry is not listed"
        );
    }

    #[test]
    fn lists_a_students_entries_oldest_first() {
        let (_dir, mut database, latest) = database_with_review();
        let earlier = database.insert_review(date(2026, 8, 12), &[1]).unwrap();
        let same_day = database.insert_review(date(2026, 8, 12), &[1, 2]).unwrap();
        let october = database.insert_review(date(2026, 10, 1), &[1, 2]).unwrap();
        let first = entry(Some(Colour::Yellow), "Sover dårligt.", &["Ring til mor"]);
        let second = entry(None, "Bedre.", &[]);
        let third = entry(Some(Colour::Green), "", &[]);
        database.save_entry(latest, 1, Some(&third)).unwrap();
        database.save_entry(same_day, 1, Some(&second)).unwrap();
        database.save_entry(earlier, 1, Some(&first)).unwrap();
        database.save_entry(october, 2, Some(&first)).unwrap();

        let entries = database.student_entries(1).unwrap();

        let listed: Vec<_> = entries
            .iter()
            .map(|each| (each.held_on, each.entry.clone()))
            .collect();
        assert_eq!(
            listed,
            [
                (date(2026, 8, 12), first),
                (date(2026, 8, 12), second),
                (date(2026, 12, 9), third),
            ],
            "the review in October had no entry of theirs"
        );
        assert_eq!(entries[0].id, 3, "the ID of the entry");
        assert!(database.student_entries(7).unwrap().is_empty());
    }

    #[test]
    fn finds_each_students_latest_entry() {
        let (_dir, mut database, december) = database_with_review();
        database.insert_student("Åse Bøgh", august(2026)).unwrap();
        let earlier = database.insert_review(date(2026, 8, 12), &[1, 2]).unwrap();
        let same_day = database.insert_review(date(2026, 12, 9), &[1, 3]).unwrap();
        let first = entry(Some(Colour::Red), "Første.", &["Ring til mor"]);
        let second = entry(Some(Colour::Green), "Anden.", &[]);
        database.save_entry(december, 1, Some(&first)).unwrap();
        database.save_entry(same_day, 1, Some(&second)).unwrap();
        database.save_entry(earlier, 1, Some(&first)).unwrap();
        database.save_entry(earlier, 2, Some(&first)).unwrap();

        let latest = database.latest_entries().unwrap();

        let listed: Vec<_> = latest
            .iter()
            .map(|each| (each.student_id, each.held_on, each.entry.clone()))
            .collect();
        assert_eq!(
            listed,
            [
                (1, date(2026, 12, 9), second),
                (2, date(2026, 8, 12), first),
            ],
            "of two on one date, the one in the review created later; none for Åse"
        );
        let ids: HashSet<i64> = latest.iter().map(|each| each.id).collect();
        assert_eq!(database.latest_entry_ids().unwrap(), ids);
    }

    #[test]
    fn keeps_both_ratings_of_an_entry() {
        let (_dir, mut database, review) = database_with_review();
        let later = database.insert_review(date(2026, 12, 10), &[1]).unwrap();
        let both = Entry {
            readiness: readiness(Some(Colour::Green), "Klar til praktik."),
            ..entry(Some(Colour::Yellow), "Sover dårligt.", &["Ring til mor"])
        };
        database.save_entry(review, 1, Some(&both)).unwrap();

        assert_eq!(database.entries(review).unwrap()[&1], both);
        assert_eq!(database.student_entries(1).unwrap()[0].entry, both);
        let later = ReviewRecord {
            id: later,
            held_on: date(2026, 12, 10),
        };
        assert_eq!(database.previous_entries(later).unwrap()[0].entry, both);
    }

    #[test]
    fn replaces_an_entry_and_its_action_points() {
        let (_dir, mut database, review) = database_with_review();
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
    fn keeps_each_action_points_responsible_staff_and_replaces_them_with_the_entry() {
        let (_dir, mut database, review) = database_with_review();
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
        database.save_entry(review, 1, Some(&typed)).unwrap();

        assert_eq!(database.entries(review).unwrap()[&1], typed);
        assert_eq!(count(&database, "responsible_staff"), 3);

        let mut changed = entry(None, "", &["Ring til mor"]);
        changed.action_points[0].staff = vec![2];
        database.save_entry(review, 1, Some(&changed)).unwrap();

        assert_eq!(database.entries(review).unwrap()[&1], changed);
        assert_eq!(count(&database, "responsible_staff"), 1);
        database.save_entry(review, 1, None).unwrap();
        assert_eq!(count(&database, "responsible_staff"), 0);
    }

    #[test]
    fn deletes_an_entry_with_its_action_points() {
        let (_dir, mut database, review) = database_with_review();
        let kept = entry(Some(Colour::Green), "", &["Følg op"]);
        database.save_entry(review, 1, Some(&kept)).unwrap();

        database.save_entry(review, 1, None).unwrap();

        assert!(database.entries(review).unwrap().is_empty());
        assert_eq!(count(&database, "action_points"), 0);
    }

    #[test]
    fn only_a_participant_can_have_an_entry() {
        let (_dir, mut database) = new_database();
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
        let (_dir, mut database, review) = database_with_review();

        database.set_review_date(review, date(2026, 12, 1)).unwrap();

        assert_eq!(database.reviews().unwrap()[0].held_on, date(2026, 12, 1));
        assert_eq!(
            database.set_review_date(99, date(2026, 12, 1)),
            Err(AppError::ReviewClosed)
        );
    }

    #[test]
    fn deleting_a_student_or_a_review_removes_what_belongs_to_it() {
        let (_dir, mut database, review) = database_with_review();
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
        let insert_entry = |colours: [&str; 2], texts: [&str; 2]| {
            conn.execute(
                "INSERT INTO entries (review_id, student_id,
                     wellbeing_colour, wellbeing_text, readiness_colour, readiness_text)
                 VALUES (?1, 1, ?2, ?3, ?4, ?5)",
                params![review, colours[0], texts[0], colours[1], texts[1]],
            )
        };
        let long = "x".repeat(2001);

        assert!(
            insert_entry(["blue", "red"], ["", ""]).is_err(),
            "not a colour"
        );
        assert!(
            insert_entry(["red", "blue"], ["", ""]).is_err(),
            "not a colour"
        );
        assert!(
            insert_entry(["red", "red"], [&long, ""]).is_err(),
            "long Trivsel text"
        );
        assert!(
            insert_entry(["red", "red"], ["", &long]).is_err(),
            "long Parathed text"
        );
        assert!(insert_entry(["red", "green"], ["", ""]).is_ok());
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

    #[test]
    fn deleting_a_student_deletes_everything_that_is_theirs() {
        let (_dir, mut database, review) = database_with_review();
        database
            .save_entry(
                review,
                1,
                Some(&entry(Some(Colour::Red), "Sover dårligt.", &["Ring hjem"])),
            )
            .unwrap();
        database
            .save_entry(review, 2, Some(&entry(None, "Trives.", &["Ros ham"])))
            .unwrap();

        database.delete_student(1).unwrap();

        assert_eq!(count(&database, "students"), 1);
        assert_eq!(count(&database, "review_participants"), 1);
        assert_eq!(count(&database, "entries"), 1);
        assert_eq!(count(&database, "action_points"), 1);
        assert_eq!(count(&database, "reviews"), 1, "the review stays");
        assert_eq!(database.delete_student(1), Err(AppError::StudentNotFound));
    }
}
