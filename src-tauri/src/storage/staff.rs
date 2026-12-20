//! The staff (features/staff.md), the staff with Fokus on each student and
//! the staff responsible for each action point.

#[cfg(test)]
mod tests {
    use rusqlite::{Connection, params};

    use crate::storage::database::{Database, OpenMode};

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
