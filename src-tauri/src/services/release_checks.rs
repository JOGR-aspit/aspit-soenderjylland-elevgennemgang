//! Checks of the non-functional requirements that need more than one
//! service call: a process killed while it saves (NFR-02).

use std::env;
use std::io::{BufRead, BufReader};
use std::path::Path;
use std::process::{Command, Stdio};

use crate::domain::reviews::Colour;
use crate::domain::semester::{StartTerm, Term};
use crate::services::test_support::{NOW, TODAY, app_with_new_file, entry};
use crate::services::{database_file, reviews};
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
/// `save_until_killed` starts it.
#[test]
#[ignore = "the process that a_killed_process_keeps_every_answered_save kills"]
fn saving_process() {
    let file = env::var_os(SAVING_FILE).expect("set by save_until_killed");
    let config = tempfile::tempdir().unwrap();
    let state = AppState::load(config.path());
    database_file::open(&state, Path::new(&file), OpenMode::Existing, NOW).unwrap();
    for number in 1_u32.. {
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
        .stderr(Stdio::null())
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
