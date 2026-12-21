//! Checks of the non-functional requirements that need more than one
//! service call: a process killed while it saves (NFR-02), and the core's
//! timings in the example file that NFR-01 is timed with.

use std::io::{BufRead, BufReader};
use std::path::Path;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};
use std::{env, fs};

use crate::domain::reviews::Colour;
use crate::domain::semester::{StartTerm, Term};
use crate::services::test_support::{NOW, TODAY, app_with_new_file, entry};
use crate::services::{
    action_points, database_file, example_file, history, overview, reviews, staff,
};
use crate::state::AppState;
use crate::storage::database::OpenMode;
use crate::storage::photos::test_pictures;

/// The file the saving process writes to. Set only for that process.
const SAVING_FILE: &str = "ELEVGENNEMGANG_SAVING_FILE";

/// How many saves the core answers before the saving process is killed.
const KILL_AFTER: u32 = 20;

#[test]
fn a_killed_process_keeps_every_answered_save() {
    let app = app_with_new_file();
    app.add_student("Åse Bøgh", StartTerm::new(Term::August, 2025).unwrap());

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

/// Saves the first student's entry dated today again and again, and prints
/// each save's number once the core has answered it. Only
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
    let page = reviews::page(&state, TODAY).unwrap();
    let mut stored = page.entries[0]
        .latest
        .as_ref()
        .is_some_and(|latest| latest.held_on == TODAY);
    // Killed long before the last number.
    for number in 1..=u32::MAX {
        let typed = entry(Some(Colour::Green), &format!("Gemt {number}"), &[]);
        stored = reviews::save_entry(&state, 1, TODAY, stored, typed, TODAY, NOW)
            .unwrap()
            .stored;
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
    let latest = page.entries[0].latest.clone().unwrap();
    latest
        .entry
        .wellbeing
        .text
        .strip_prefix("Gemt ")
        .unwrap()
        .parse()
        .unwrap()
}

/// Prints how long the core takes to read what the screens show and to save
/// an entry, in a copy of the example file (50 students, 30 meetings and
/// entries between them, and 8 staff) with a photo for each staff member,
/// for timing NFR-01. Run it with
/// the command in AGENTS.md, in a release build.
#[test]
#[ignore = "prints timings and checks nothing; run it on purpose"]
fn example_file_timings() {
    let folder = tempfile::tempdir().unwrap();
    let file = folder.path().join("eksempel.sqlite");
    fs::copy(example_file::PATH, &file).unwrap();
    let state = AppState::load(folder.path());
    database_file::open(&state, &file, OpenMode::Existing, NOW).unwrap();
    add_photos(&state, folder.path());

    print_timings(&state);
}

/// Gives every staff member a photo made from a phone-sized picture.
fn add_photos(state: &AppState, folder: &Path) {
    for member in staff::list(state).unwrap() {
        let shade = u8::try_from(member.id * 30 % 256).unwrap();
        let picture = test_pictures::picture(3024, 4032, |x, y| {
            image::Rgba([
                shade,
                u8::try_from(x % 256).unwrap(),
                u8::try_from(y % 256).unwrap(),
                255,
            ])
        });
        let path = test_pictures::jpeg(folder, &format!("{}.jpg", member.id), &picture, Some(6));
        staff::set_photo(state, member.id, &path, NOW).unwrap();
    }
}

/// How long the core takes for what the review screen, Handlinger, the
/// overview and every history read, each with the staff list as those
/// screens read it, and for one save, as the meeting laptop does them.
fn print_timings(state: &AppState) {
    let ((page, _), reading) = timed(|| {
        (
            reviews::page(state, TODAY).unwrap(),
            staff::list(state).unwrap(),
        )
    });
    let (_, action_points) = timed(|| {
        (
            action_points::action_point_list(state, TODAY).unwrap(),
            staff::list(state).unwrap(),
        )
    });
    let (_, overview) = timed(|| {
        (
            overview::overview(state, TODAY).unwrap(),
            staff::list(state).unwrap(),
        )
    });
    let students = page.list.students;
    let slowest_history = students
        .iter()
        .map(|student| {
            timed(|| {
                (
                    history::history(state, student.id, TODAY).unwrap(),
                    staff::list(state).unwrap(),
                )
            })
            .1
        })
        .max()
        .unwrap();
    let typed = entry(Some(Colour::Yellow), "Skrevet under målingen.", &[]);
    let (_, saving) = timed(|| {
        reviews::save_entry(state, students[0].id, TODAY, false, typed, TODAY, NOW).unwrap()
    });
    eprintln!("review screen: {reading:?}");
    eprintln!("action points: {action_points:?}");
    eprintln!("overview: {overview:?}");
    eprintln!(
        "slowest of {} histories: {slowest_history:?}",
        students.len()
    );
    eprintln!("saving an entry: {saving:?}");
}

fn timed<T>(work: impl FnOnce() -> T) -> (T, Duration) {
    let started = Instant::now();
    let result = work();
    (result, started.elapsed())
}
