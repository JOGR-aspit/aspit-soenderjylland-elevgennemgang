//! Checks of the non-functional requirements that need more than one
//! service call: a process killed while it saves (NFR-02), and the file with
//! 50 students and 30 reviews that NFR-01 is timed with.

use std::env;
use std::io::{BufRead, BufReader};
use std::path::Path;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

use crate::domain::reviews::Colour;
use crate::domain::semester::{StartTerm, Term};
use crate::services::test_support::{NOW, TODAY, app_with_new_file, entry};
use crate::services::{database_file, example_file, history, overview, reviews};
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

    example_file::write(&state);

    print_timings(&state);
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
