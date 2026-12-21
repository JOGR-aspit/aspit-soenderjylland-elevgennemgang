//! The example file the README offers for download: 50 made-up students
//! with the vurderinger of 30 meetings and some between them, and 8 made-up
//! staff without photos, the amount of data NFR-01 is timed with. It is the one database file in git, so a test checks that
//! it holds nothing but what `write` makes.

use std::path::{Path, PathBuf};

use chrono::NaiveDate;
use rusqlite::types::Value;
use rusqlite::{Connection, OpenFlags};
use tempfile::TempDir;

use crate::domain::reviews::{self, Colour, Entry, Rating};
use crate::domain::semester::{StartTerm, Term};
use crate::services::staff::StaffInput;
use crate::services::students::StudentInput;
use crate::services::test_support::{NOW, TODAY, date, entry};
use crate::services::{database_file, staff, students};
use crate::state::AppState;
use crate::storage::database::OpenMode;

/// Where the example file is kept, next to the README's pictures.
pub const PATH: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../docs/elevgennemgang-eksempel.sqlite"
);

#[test]
fn the_example_file_holds_only_the_made_up_data() {
    let (_folder, written) = written_now();

    assert!(
        contents(Path::new(PATH)) == contents(&written),
        "{PATH} is not what write makes now. Write it again with the command in AGENTS.md."
    );
}

#[test]
fn the_example_file_has_made_up_staff_with_fokus_and_responsibilities() {
    let conn = Connection::open_with_flags(PATH, OpenFlags::SQLITE_OPEN_READ_ONLY).unwrap();
    let count = |sql: &str| -> i64 { conn.query_row(sql, [], |row| row.get(0)).unwrap() };

    assert_eq!(count("SELECT count(*) FROM staff"), 8);
    assert_eq!(
        count("SELECT count(*) FROM staff WHERE photo IS NOT NULL"),
        0
    );
    assert!(count("SELECT count(DISTINCT student_id) FROM focus") >= 20);
    assert!(count("SELECT count(*) FROM responsible_staff") >= 100);
    assert!(
        count(
            "SELECT count(*) FROM action_points a WHERE NOT EXISTS (
                 SELECT 1 FROM responsible_staff r
                 WHERE r.entry_id = a.entry_id AND r.position = a.position)"
        ) > 0,
        "some action points have no one responsible"
    );
}

#[test]
fn the_example_file_has_30_meetings_and_vurderinger_between_them() {
    let conn = Connection::open_with_flags(PATH, OpenFlags::SQLITE_OPEN_READ_ONLY).unwrap();
    let count = |sql: &str| -> i64 { conn.query_row(sql, [], |row| row.get(0)).unwrap() };
    // A meeting is a day with several vurderinger; between them they come
    // one at a time.
    let days = "SELECT held_on, count(*) AS written FROM entries GROUP BY held_on";

    assert_eq!(count("SELECT count(*) FROM students"), 50);
    assert_eq!(
        count(&format!("SELECT count(*) FROM ({days}) WHERE written >= 3")),
        30
    );
    assert!(
        count(&format!(
            "SELECT count(DISTINCT student_id) FROM entries
             WHERE held_on IN (SELECT held_on FROM ({days}) WHERE written < 3)"
        )) >= 10,
        "some students have vurderinger between the meetings"
    );
}

/// Writes the example file again from `write`. Run it with the command in
/// AGENTS.md after changing the schema or the made-up data.
#[test]
#[ignore = "writes the example file in docs/; run it on purpose"]
fn write_the_example_file() {
    let (_folder, written) = written_now();
    std::fs::copy(written, PATH).unwrap();
}

/// A new file that `write` has filled, in a folder of its own.
fn written_now() -> (TempDir, PathBuf) {
    let folder = tempfile::tempdir().unwrap();
    let file = folder.path().join("eksempel.sqlite");
    let state = AppState::load(folder.path());
    database_file::open(&state, &file, OpenMode::Create, NOW).unwrap();
    write(&state);
    drop(state);
    (folder, file)
}

/// What a file holds: its ID, schema version and number of free pages, its
/// schema, and every row of every table, as text that compares equal when
/// the contents are equal. A free page could hold text deleted by a tool
/// without the app's secure delete, so the count must match too.
fn contents(file: &Path) -> Vec<String> {
    let conn = Connection::open_with_flags(file, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .unwrap_or_else(|error| panic!("{}: {error}", file.display()));
    let mut lines = Vec::new();
    for pragma in ["application_id", "user_version", "freelist_count"] {
        let value: i64 = conn
            .pragma_query_value(None, pragma, |row| row.get(0))
            .unwrap();
        lines.push(format!("{pragma} = {value}"));
    }
    let mut schema = conn
        .prepare("SELECT type, name, sql FROM sqlite_master ORDER BY type, name")
        .unwrap();
    let objects = schema
        .query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, Option<String>>(2)?,
            ))
        })
        .unwrap()
        .collect::<rusqlite::Result<Vec<_>>>()
        .unwrap();
    for (kind, name, sql) in objects {
        lines.push(format!("{kind} {name}: {sql:?}"));
        if kind == "table" {
            lines.extend(rows(&conn, &name));
        }
    }
    lines
}

/// Every row of `table`, sorted, since rows have no fixed order.
fn rows(conn: &Connection, table: &str) -> Vec<String> {
    let mut statement = conn.prepare(&format!("SELECT * FROM \"{table}\"")).unwrap();
    let columns = statement.column_count();
    let mut rows = statement
        .query_map([], |row| {
            let values = (0..columns)
                .map(|column| row.get::<_, Value>(column))
                .collect::<rusqlite::Result<Vec<_>>>()?;
            Ok(format!("{table} {values:?}"))
        })
        .unwrap()
        .collect::<rusqlite::Result<Vec<_>>>()
        .unwrap();
    rows.sort();
    rows
}

/// Adds the 50 students and the 8 staff, writes the vurderinger of the 30
/// meetings and those between them, and gives some students Fokus, in the
/// open file, which must be new.
pub fn write(state: &AppState) {
    for (name, initials) in STAFF {
        let input = StaffInput {
            name: name.into(),
            initials: initials.into(),
        };
        staff::add(state, &input, NOW).unwrap();
    }
    for (number, name) in student_names().into_iter().enumerate() {
        let start = START_YEARS[number % START_YEARS.len()];
        let input = StudentInput {
            name,
            start: StartTerm::new(start.0, start.1).unwrap(),
        };
        students::add(state, &input, true, NOW).unwrap();
    }
    let starts: Vec<StartTerm> = (0..50)
        .map(|number| {
            let start = START_YEARS[number % START_YEARS.len()];
            StartTerm::new(start.0, start.1).unwrap()
        })
        .collect();
    let meetings = meeting_dates();
    for (number, &held_on) in meetings.iter().enumerate() {
        let before_next = number + 1 < meetings.len();
        for (student, &start) in (1..).zip(&starts) {
            if reviews::listed_semester(start, None, held_on).is_none() {
                continue;
            }
            if let Some(typed) = made_up_entry(number, student) {
                save(state, student, held_on, typed);
            }
            // Something came up for every seventh student one to five
            // weeks later, before the next meeting six weeks or more on.
            let number_of_student = usize::try_from(student).unwrap();
            if before_next
                && (number + number_of_student).is_multiple_of(7)
                && let Some(typed) = made_up_entry(number + 100, student)
            {
                let later = 7 + u64::try_from(number_of_student * 5 % 30).unwrap();
                save(state, student, held_on + chrono::Days::new(later), typed);
            }
        }
    }
    for student in 1..=50 {
        let focus = made_up_focus(student);
        if !focus.is_empty() {
            staff::set_focus(state, student, &focus, NOW).unwrap();
        }
    }
}

/// Saves a new vurdering for a student on a date, as the review screen does.
fn save(state: &AppState, student: i64, held_on: NaiveDate, typed: Entry) {
    crate::services::reviews::save_entry(state, student, held_on, false, typed, TODAY, NOW)
        .unwrap();
}

/// 8 made-up staff, some with Æ, Ø and Å, none with a student's name.
const STAFF: [(&str, &str); 8] = [
    ("Birgitte Holm", "BIHO"),
    ("Henrik Ravn", "HERA"),
    ("Lone Dalgaard", "LODA"),
    ("Morten Juhl", "MOJU"),
    ("Pia Østergaard", "PIØS"),
    ("Søren Kirk", "SØKI"),
    ("Tove Lund", "TOLU"),
    ("Åsa Brink", "ÅSBR"),
];

/// The staff with Fokus on about half the students, a few with two.
fn made_up_focus(student: i64) -> Vec<i64> {
    let first = student % 8 + 1;
    match student % 6 {
        0 | 3 => vec![first],
        1 => vec![first, (student + 3) % 8 + 1],
        _ => Vec::new(),
    }
}

/// The staff responsible for an action point: one for most, two for some,
/// none for every fifth, so Handlinger by staff member has a group
/// "Uden ansvarlig", spread over all 8 staff.
fn made_up_responsible(seed: usize, student: usize) -> Vec<i64> {
    let first = i64::try_from((seed / 3 + student) % 8 + 1).unwrap();
    match seed % 5 {
        0 => Vec::new(),
        1 => vec![first, first % 8 + 1],
        _ => vec![first],
    }
}

/// Every half year from January 2022: the first students were at all 30
/// meetings, the last only at the three since August 2026.
const START_YEARS: [(Term, i32); 10] = [
    (Term::January, 2022),
    (Term::August, 2022),
    (Term::January, 2023),
    (Term::August, 2023),
    (Term::January, 2024),
    (Term::August, 2024),
    (Term::January, 2025),
    (Term::August, 2025),
    (Term::January, 2026),
    (Term::August, 2026),
];

/// 50 made-up names, some starting with Æ, Ø and Å, all different.
fn student_names() -> Vec<String> {
    const FIRST: [&str; 25] = [
        "Anders", "Bo", "Camilla", "Dorthe", "Emil", "Freja", "Gustav", "Helle", "Ida", "Jakob",
        "Karen", "Lars", "Mette", "Niels", "Olivia", "Peter", "Rasmus", "Sofie", "Thomas", "Ulla",
        "Viktor", "Ægir", "Øjvind", "Åse", "Åge",
    ];
    const LAST: [&str; 13] = [
        "Andersen",
        "Bøgh",
        "Christensen",
        "Dæhnfeldt",
        "Frølich",
        "Hansen",
        "Jensen",
        "Kjær",
        "Lærkesen",
        "Mølgaard",
        "Nielsen",
        "Søgaard",
        "Ågaard",
    ];
    (0..50)
        .map(|number| format!("{} {}", FIRST[number % 25], LAST[number * 7 % 13]))
        .collect()
}

/// Three meetings a semester from February 2022 to the day before `TODAY`.
fn meeting_dates() -> Vec<NaiveDate> {
    (2022..=2026)
        .flat_map(|year| {
            [(2, 10), (4, 7), (6, 2), (9, 8), (10, 27), (12, 8)]
                .map(|(month, day)| date(year, month, day))
        })
        .collect()
}

/// A varied entry, the same every run: mostly green, some yellow and red,
/// a few with no colour, and a few students left without an entry. The
/// Trivsel text fits the colour, and every red and half the yellow entries
/// have an action point, so the example reads like a real meeting. Parathed
/// follows a pattern of its own and is left out for about a third.
fn made_up_entry(meeting: usize, student: i64) -> Option<Entry> {
    const GREEN: [&str; 4] = [
        "Trives på holdet og møder stabilt.",
        "God uge med projektet. Har hjulpet de nye elever i gang.",
        "Arbejder koncentreret og har fået en praktikplads i foråret.",
        "Glad for det nye hold og deltager aktivt i undervisningen.",
    ];
    const YELLOW: [&str; 3] = [
        "Har svært ved gruppearbejdet, men er glad for de faglige opgaver.",
        "Kommer for sent et par gange om ugen. Ellers godt med fagligt.",
        "Mindre overskud end før ferien. Siger selv, at det går.",
    ];
    const RED: [&str; 3] = [
        "Sover dårligt og kommer ofte for sent. Virker træt i undervisningen.",
        "Fravær de sidste to uger. Mor er kontaktet.",
        "Konflikt på holdet. Trækker sig fra de andre.",
    ];
    const NO_COLOUR: [&str; 1] = ["Afventer en samtale med eleven, før vi sætter en farve."];
    const ACTION_POINTS: [&str; 4] = [
        "Ring til forældre om fremmøde",
        "Aftal samtale med mentor",
        "Tjek ind efter frokost hver dag",
        "Følg op ved næste gennemgang",
    ];
    let student = usize::try_from(student).unwrap();
    let seed = (meeting * 31 + student * 17) % 100;
    let (colour, summaries): (_, &[&str]) = match seed {
        0..4 => return None,
        4..60 => (Some(Colour::Green), &GREEN),
        60..82 => (Some(Colour::Yellow), &YELLOW),
        82..95 => (Some(Colour::Red), &RED),
        _ => (None, &NO_COLOUR),
    };
    // Spread over the four, also among the students at one meeting.
    let point = (seed / 2 + student) % ACTION_POINTS.len();
    let points: &[&str] = match colour {
        Some(Colour::Red) => &ACTION_POINTS[point..=point],
        Some(Colour::Yellow) if seed.is_multiple_of(2) => &ACTION_POINTS[point..=point],
        _ => &[],
    };
    let mut made_up = entry(colour, summaries[seed % summaries.len()], points);
    for point in &mut made_up.action_points {
        point.staff = made_up_responsible(seed, student);
    }
    Some(Entry {
        readiness: made_up_readiness(meeting, student),
        ..made_up
    })
}

/// A Parathed rating that does not follow Trivsel, so switching the
/// overview shows another picture.
fn made_up_readiness(meeting: usize, student: usize) -> Rating {
    const GREEN: [&str; 3] = [
        "Klar til praktik efter jul.",
        "Har fået en praktikplads og glæder sig til at starte.",
        "Klar til job. Søger selv stillinger.",
    ];
    const YELLOW: [&str; 2] = [
        "På vej mod praktik, men fremmødet skal være stabilt først.",
        "Øver jobsamtaler. Mangler mere ro på.",
    ];
    const RED: [&str; 2] = [
        "Ikke klar til praktik endnu. Trivslen kommer først.",
        "Har brug for mere tid, før vi taler om job.",
    ];
    let seed = (meeting * 13 + student * 29) % 100;
    let (colour, texts): (_, &[&str]) = match seed {
        0..35 => return Rating::default(),
        35..65 => (Colour::Green, &GREEN),
        65..85 => (Colour::Yellow, &YELLOW),
        _ => (Colour::Red, &RED),
    };
    Rating {
        colour: Some(colour),
        text: texts[seed % texts.len()].into(),
    }
}
