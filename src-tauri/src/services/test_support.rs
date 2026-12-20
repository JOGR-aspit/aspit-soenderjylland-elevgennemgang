//! Setup shared by the service tests.

use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use chrono::{NaiveDate, NaiveDateTime, NaiveTime};

use crate::domain::reviews::{ActionPoint, Colour, Entry, Rating};
use crate::domain::semester::StartTerm;
use crate::services::database_file;
use crate::services::reviews::{self, Review, ReviewPage, StartOutcome};
use crate::services::students::{self, StudentInput};
use crate::state::AppState;
use crate::storage::backups::BackupProblem;
use crate::storage::database::OpenMode;

/// The day the service tests run on.
pub const TODAY: NaiveDate = NaiveDate::from_ymd_opt(2026, 12, 9).unwrap();

/// The moment the service tests make their changes, on `TODAY`.
pub const NOW: NaiveDateTime = TODAY.and_time(NaiveTime::from_hms_opt(14, 5, 12).unwrap());

/// The app with a file open. Each test module adds the helpers only it
/// needs in an `impl App` of its own.
pub struct App {
    /// Removed when the app is dropped.
    pub dir: tempfile::TempDir,
    pub state: AppState,
    reported: Arc<Mutex<Vec<BackupProblem>>>,
}

/// The app with a new, empty file open.
pub fn app_with_new_file() -> App {
    let dir = tempfile::tempdir().unwrap();
    let reported = Arc::new(Mutex::new(Vec::new()));
    let report = Arc::clone(&reported);
    let state = AppState::load(&config_dir(dir.path()))
        .reporting_backup_problems_to(move |problem| report.lock().unwrap().push(problem.clone()));
    database_file::open(&state, &database_path(dir.path()), OpenMode::Create, NOW).unwrap();
    App {
        dir,
        state,
        reported,
    }
}

impl App {
    pub fn database_file(&self) -> PathBuf {
        database_path(self.dir.path())
    }

    /// The backup folder next to the file.
    pub fn backup_dir(&self) -> PathBuf {
        self.dir.path().join("elevgennemgang-sikkerhedskopier")
    }

    /// The files in the backup folder, by name.
    pub fn copies(&self) -> Vec<PathBuf> {
        files_in(&self.backup_dir())
    }

    /// The backup problems reported to the interface, oldest first.
    pub fn reported(&self) -> Vec<BackupProblem> {
        self.reported.lock().unwrap().clone()
    }

    /// Adds a student, also one with another student's name. IDs count
    /// from 1 in the order students are added.
    pub fn add_student(&self, name: &str, start: StartTerm) {
        let input = StudentInput {
            name: name.into(),
            start,
        };
        students::add(&self.state, &input, true, NOW).unwrap();
    }

    /// Starts a review on `date`. Reviews get IDs from 1 in the order they
    /// start.
    pub fn start(&self, date: NaiveDate) -> ReviewPage {
        match reviews::start(&self.state, date, NOW).unwrap() {
            StartOutcome::Started { page } => page,
            other => panic!("expected the review to start, got {other:?}"),
        }
    }

    pub fn save(&self, review: i64, student: i64, typed: Entry) -> Review {
        reviews::save_entry(&self.state, review, student, typed, NOW).unwrap()
    }
}

pub fn date(year: i32, month: u32, day: u32) -> NaiveDate {
    NaiveDate::from_ymd_opt(year, month, day).unwrap()
}

/// An entry with a Trivsel colour and text and no Parathed.
pub fn entry(colour: Option<Colour>, text: &str, action_points: &[&str]) -> Entry {
    Entry {
        wellbeing: rating(colour, text),
        readiness: Rating::default(),
        action_points: action_points
            .iter()
            .map(|&point| ActionPoint::new(point))
            .collect(),
    }
}

/// An entry with a colour on each scale and nothing else.
pub fn coloured(wellbeing: Option<Colour>, readiness: Option<Colour>) -> Entry {
    Entry {
        wellbeing: rating(wellbeing, ""),
        readiness: rating(readiness, ""),
        action_points: Vec::new(),
    }
}

pub fn rating(colour: Option<Colour>, text: &str) -> Rating {
    Rating {
        colour,
        text: text.into(),
    }
}

/// The files in `folder` by name; none if it does not exist.
pub fn files_in(folder: &Path) -> Vec<PathBuf> {
    let Ok(entries) = std::fs::read_dir(folder) else {
        return Vec::new();
    };
    let mut files: Vec<PathBuf> = entries.map(|entry| entry.unwrap().path()).collect();
    files.sort();
    files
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
