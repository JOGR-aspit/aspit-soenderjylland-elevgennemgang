//! Checks of the non-functional requirements that need more than one
//! service call: a process killed while it saves (NFR-02), and the file with
//! 50 students and 30 reviews that NFR-01 is timed with.

use std::env;
use std::io::{BufRead, BufReader};
use std::path::Path;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

use chrono::NaiveDate;

use crate::domain::reviews::{Colour, Entry};
use crate::domain::semester::{StartTerm, Term};
use crate::services::reviews::StartOutcome;
use crate::services::students::StudentInput;
use crate::services::test_support::{NOW, TODAY, app_with_new_file, date, entry};
use crate::services::{database_file, history, overview, reviews, students};
use crate::state::AppState;
use crate::storage::database::OpenMode;

/// The file the saving process writes to. Set only for that process.
const SAVING_FILE: &str = "ELEVGENNEMGANG_SAVING_FILE";

/// How many saves the core answers before the saving process is killed.
const KILL_AFTER: u32 = 20;

#[test]
fn a_killed_process_keeps_every_answered_save() {
    let app = app_with_new_file();
    app.add_student("Åse Bøgh", StartTerm::new(Term::August, 2025).unwrap());
    app.start(TODAY);

    for _ in 0..3 {
        let answered = save_until_killed(&app.database_file());

        assert_eq!(integrity_check(&app.database_file()), "ok");
        let saved = saved_number(&app.state);
        assert!(
            saved >= answered,
            "save {answered} was answered, but the file holds save {saved}"
        );
    }
}

/// Saves the first student's entry in the latest review again and again, and
/// prints each save's number once the core has answered it. Only
/// `save_until_killed` starts it; run any other way, it does nothing.
#[test]
#[ignore = "the process that a_killed_process_keeps_every_answered_save kills"]
fn saving_process() {
    let Some(file) = env::var_os(SAVING_FILE) else {
        return;
    };
    let config = tempfile::tempdir().unwrap();
    let state = AppState::load(config.path());
    database_file::open(&state, Path::new(&file), OpenMode::Existing, NOW).unwrap();
    // Killed long before the last number.
    for number in 1..=u32::MAX {
        let typed = entry(Some(Colour::Green), &format!("Gemt {number}"), &[]);
        reviews::save_entry(&state, 1, 1, typed, NOW).unwrap();
        println!("{number}");
    }
}

/// Starts `saving_process` on `file` and kills it once the core has answered
/// `KILL_AFTER` saves. Gives the number of the last save it answered.
fn save_until_killed(file: &Path) -> u32 {
    let mut process = Command::new(env::current_exe().unwrap())
        .arg(test_name("saving_process"))
        .args(["--exact", "--ignored", "--nocapture"])
        .env(SAVING_FILE, file)
        .stdout(Stdio::piped())
        // Its panic, if it stops by itself, shows with the test's output.
        .stderr(Stdio::inherit())
        .spawn()
        .unwrap();
    // Kept open until the kill: a closed pipe would end the process at its
    // next print, between two saves instead of at any moment.
    let mut lines = BufReader::new(process.stdout.take().unwrap()).lines();
    let mut answered = 0;
    for line in lines.by_ref() {
        if let Ok(number) = line.unwrap().parse() {
            answered = number;
        }
        if answered >= KILL_AFTER {
            break;
        }
    }
    assert!(
        answered >= KILL_AFTER,
        "the saving process stopped by itself"
    );
    process.kill().unwrap();
    process.wait().unwrap();
    drop(lines);
    answered
}

/// The name the test harness gives `function` in this module.
fn test_name(function: &str) -> String {
    let (_crate, module) = module_path!().split_once("::").unwrap();
    format!("{module}::{function}")
}

/// SQLite's own check of the file. A fresh connection rolls back a save the
/// kill interrupted, as the app does when it next opens the file.
fn integrity_check(file: &Path) -> String {
    let conn = rusqlite::Connection::open(file).unwrap();
    conn.query_row("PRAGMA integrity_check", [], |row| row.get(0))
        .unwrap()
}

/// The number of the save the file holds.
fn saved_number(state: &AppState) -> u32 {
    let page = reviews::page(state, TODAY).unwrap();
    let entry = page.latest.unwrap().entries[0].entry.clone().unwrap();
    entry
        .summary
        .strip_prefix("Gemt ")
        .unwrap()
        .parse()
        .unwrap()
}

/// Where `timing_file` writes its file.
const TIMING_FILE: &str = "ELEVGENNEMGANG_TIMING_FILE";

/// Writes a file with 50 students and 30 reviews where `TIMING_FILE` says,
/// for timing NFR-01 on the meeting laptop, and prints how long the core
/// takes to read what the screens show and to save an entry in it. Run it
/// with the command in CLAUDE.md; without `TIMING_FILE` it does nothing.
#[test]
#[ignore = "writes a file outside the test's own folder; run it on purpose"]
fn timing_file() {
    let Some(file) = env::var_os(TIMING_FILE) else {
        eprintln!("Set {TIMING_FILE} to the absolute path of the file to write.");
        return;
    };
    let file = Path::new(&file);
    assert!(
        file.is_absolute(),
        "{} is not an absolute path",
        file.display()
    );
    assert!(!file.exists(), "{} exists already", file.display());
    let config = tempfile::tempdir().unwrap();
    let state = AppState::load(config.path());
    database_file::open(&state, file, OpenMode::Create, NOW).unwrap();

    for (number, name) in student_names().into_iter().enumerate() {
        let start = START_YEARS[number % START_YEARS.len()];
        let input = StudentInput {
            name,
            start: StartTerm::new(start.0, start.1).unwrap(),
        };
        students::add(&state, &input, true, NOW).unwrap();
    }
    for (number, held_on) in review_dates().into_iter().enumerate() {
        let StartOutcome::Started { page } = reviews::start(&state, held_on, NOW).unwrap() else {
            panic!("the review on {held_on} did not start");
        };
        let review = page.latest.unwrap().review;
        for student in &review.students {
            if let Some(typed) = made_up_entry(number, student.id) {
                reviews::save_entry(&state, review.id, student.id, typed, NOW).unwrap();
            }
        }
    }

    print_timings(&state);
}

/// Every half year from January 2022: the first students have taken part in
/// all 30 reviews, the last only in the three since August 2026.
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

/// Three reviews a semester from February 2022 to the day before `TODAY`.
fn review_dates() -> Vec<NaiveDate> {
    (2022..=2026)
        .flat_map(|year| {
            [(2, 10), (4, 7), (6, 2), (9, 8), (10, 27), (12, 8)]
                .map(|(month, day)| date(year, month, day))
        })
        .collect()
}

/// A varied entry, the same every run: mostly green, some yellow and red,
/// a few with no colour, and a few students left without an entry.
fn made_up_entry(review: usize, student: i64) -> Option<Entry> {
    const SUMMARIES: [&str; 6] = [
        "Trives på holdet og møder stabilt.",
        "God uge med projektet. Har hjulpet de nye elever i gang.",
        "Sover dårligt og kommer ofte for sent. Virker træt i undervisningen.",
        "Har svært ved gruppearbejdet, men er glad for de faglige opgaver.",
        "Fravær de sidste to uger. Mor er kontaktet.",
        "Arbejder koncentreret og har fået en praktikplads i foråret.",
    ];
    const ACTION_POINTS: [&str; 4] = [
        "Ring til forældre om fremmøde",
        "Aftal samtale med mentor",
        "Følg op på praktik",
        "Tjek ind efter frokost hver dag",
    ];
    let seed = (review * 31 + usize::try_from(student).unwrap() * 17) % 100;
    let colour = match seed {
        0..4 => return None,
        4..60 => Some(Colour::Green),
        60..82 => Some(Colour::Yellow),
        82..95 => Some(Colour::Red),
        _ => None,
    };
    let points: &[&str] = if seed.is_multiple_of(3) {
        &ACTION_POINTS[seed % 4..seed % 4 + 1]
    } else {
        &[]
    };
    Some(entry(colour, SUMMARIES[seed % 6], points))
}

/// How long the core takes for what the review screen, the overview and
/// every history read, and for one save, as the meeting laptop does them.
fn print_timings(state: &AppState) {
    let (page, reading) = timed(|| reviews::page(state, TODAY).unwrap());
    let (_, overview) = timed(|| overview::overview(state, TODAY).unwrap());
    let review = page.latest.unwrap().review;
    let slowest_history = review
        .students
        .iter()
        .map(|student| timed(|| history::history(state, student.id, TODAY).unwrap()).1)
        .max()
        .unwrap();
    let student = review.students[0].id;
    let typed = entry(Some(Colour::Yellow), "Rettet under målingen.", &[]);
    let (_, saving) = timed(|| reviews::save_entry(state, review.id, student, typed, NOW).unwrap());
    eprintln!("review screen: {reading:?}");
    eprintln!("overview: {overview:?}");
    eprintln!(
        "slowest of {} histories: {slowest_history:?}",
        review.students.len()
    );
    eprintln!("saving an entry: {saving:?}");
}

fn timed<T>(work: impl FnOnce() -> T) -> (T, Duration) {
    let started = Instant::now();
    let result = work();
    (result, started.elapsed())
}
