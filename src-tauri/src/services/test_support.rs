//! Setup shared by the service tests.

use std::path::{Path, PathBuf};

use chrono::NaiveDate;

use crate::domain::reviews::{Colour, Entry};
use crate::domain::semester::StartTerm;
use crate::services::database_file;
use crate::services::reviews::{self, Review, ReviewPage, StartOutcome};
use crate::services::students::{self, StudentInput};
use crate::state::AppState;
use crate::storage::database::OpenMode;

/// The day the service tests run on.
pub const TODAY: NaiveDate = NaiveDate::from_ymd_opt(2026, 12, 9).unwrap();

/// The app with a file open. Each test module adds the helpers only it
/// needs in an `impl App` of its own.
pub struct App {
    /// Removed when the app is dropped.
    pub dir: tempfile::TempDir,
    pub state: AppState,
}

/// The app with a new, empty file open.
pub fn app_with_new_file() -> App {
    let dir = tempfile::tempdir().unwrap();
    let state = AppState::load(&config_dir(dir.path()));
    database_file::open(&state, &database_path(dir.path()), OpenMode::Create).unwrap();
    App { dir, state }
}

impl App {
    /// Adds a student, also one with another student's name. IDs count
    /// from 1 in the order students are added.
    pub fn add_student(&self, name: &str, start: StartTerm) {
        let input = StudentInput {
            name: name.into(),
            start,
        };
        students::add(&self.state, &input, true, TODAY).unwrap();
    }

    /// Starts a review on `date`. Reviews get IDs from 1 in the order they
    /// start.
    pub fn start(&self, date: NaiveDate) -> ReviewPage {
        match reviews::start(&self.state, date, TODAY).unwrap() {
            StartOutcome::Started { page } => page,
            other => panic!("expected the review to start, got {other:?}"),
        }
    }

    pub fn save(&self, review: i64, student: i64, typed: Entry) -> Review {
        reviews::save_entry(&self.state, review, student, typed).unwrap()
    }
}

pub fn date(year: i32, month: u32, day: u32) -> NaiveDate {
    NaiveDate::from_ymd_opt(year, month, day).unwrap()
}

pub fn entry(colour: Option<Colour>, summary: &str, action_points: &[&str]) -> Entry {
    Entry {
        colour,
        summary: summary.into(),
        action_points: action_points.iter().map(|&point| point.into()).collect(),
    }
}

/// Where `app_with_new_file` keeps the app configuration.
pub fn config_dir(dir: &Path) -> PathBuf {
    dir.join("config")
}

fn database_path(dir: &Path) -> PathBuf {
    dir.join("elevgennemgang.sqlite")
}

/// Makes every insert, update and delete on `tables` fail until dropped,
/// with triggers added through a second connection. Works on every
/// platform, so the tests that use it also run in CI on Windows.
pub struct FailingWrites {
    conn: rusqlite::Connection,
    triggers: Vec<String>,
}

impl FailingWrites {
    pub fn start(dir: &Path, tables: &[&str]) -> Self {
        let conn = rusqlite::Connection::open(database_path(dir)).unwrap();
        let mut triggers = Vec::new();
        for table in tables {
            for action in ["INSERT", "UPDATE", "DELETE"] {
                let trigger = format!("fail_{action}_{table}");
                conn.execute_batch(&format!(
                    "CREATE TRIGGER {trigger} BEFORE {action} ON {table}
                         BEGIN SELECT RAISE(ABORT, 'writes fail in this test'); END;"
                ))
                .unwrap();
                triggers.push(trigger);
            }
        }
        Self { conn, triggers }
    }
}

impl Drop for FailingWrites {
    fn drop(&mut self) {
        for trigger in &self.triggers {
            let _ = self.conn.execute_batch(&format!("DROP TRIGGER {trigger};"));
        }
    }
}
