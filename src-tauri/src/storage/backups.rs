//! Backup copies of the database file (features/gdpr.md): a folder next to
//! the file, named after it, holding copies named after the moment they
//! were made. Only files with such names are counted or deleted, so files
//! the app did not make are left alone.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use chrono::{NaiveDateTime, Timelike};
use serde::Serialize;

use crate::error::AppError;
use crate::storage::database::Database;
use crate::storage::sqlite_errors;

/// The newest complete copies kept in a folder (PRD FR-042).
pub const KEPT: usize = 10;

/// Why a copy could not be made, for the warning the interface shows.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum BackupFailure {
    /// The folder, or the place it should be made, cannot be written.
    CannotWrite,
    Failed,
}

/// A copy that could not be made.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupProblem {
    /// The backup folder, for whoever helps.
    pub folder: String,
    pub reason: BackupFailure,
}

/// A backup folder and the name its copies start with.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BackupFolder {
    path: PathBuf,
    stem: String,
}

impl BackupFolder {
    /// The folder for the database file at `database`: next to it, named
    /// after it, for example `elevgennemgang-sikkerhedskopier`.
    pub fn next_to(database: &Path) -> Self {
        let stem = database.file_stem().map_or_else(
            || "elevgennemgang".into(),
            |stem| stem.to_string_lossy().into_owned(),
        );
        Self {
            path: database.with_file_name(format!("{stem}{FOLDER_ENDING}")),
            stem,
        }
    }

    /// The folder at `path`, if its name is one `next_to` gives.
    pub fn at(path: &Path) -> Option<Self> {
        let stem = path.file_name()?.to_str()?.strip_suffix(FOLDER_ENDING)?;
        (!stem.is_empty()).then(|| Self {
            path: path.to_path_buf(),
            stem: stem.to_owned(),
        })
    }

    pub fn path(&self) -> &Path {
        &self.path
    }

    /// Copies `database` into the folder, making the folder if needed, and
    /// deletes the oldest complete copies beyond `KEPT`. The copy has the
    /// ending `.ufaerdig` until it is complete, so an interrupted copy never
    /// counts as one of them.
    pub fn copy(&self, database: &Database, now: NaiveDateTime) -> Result<(), BackupProblem> {
        let problem = |reason| BackupProblem {
            folder: display(&self.path),
            reason,
        };
        fs::create_dir_all(&self.path)
            .map_err(|error| problem(io_failure("making the folder", &error)))?;
        let (complete, unfinished) = self
            .free_name(now)
            .map_err(|error| problem(io_failure("listing the folder", &error)))?;
        let target = unfinished
            .to_str()
            .ok_or_else(|| problem(BackupFailure::Failed))?;
        if let Err(error) = database.conn.execute("VACUUM INTO ?1", [target]) {
            remove_quietly(&unfinished);
            let reason = match sqlite_errors::on_write(&error, AppError::CannotOpen) {
                AppError::CannotWrite => BackupFailure::CannotWrite,
                _ => BackupFailure::Failed,
            };
            return Err(problem(reason));
        }
        if let Err(error) = fs::rename(&unfinished, &complete) {
            remove_quietly(&unfinished);
            return Err(problem(io_failure("completing a copy", &error)));
        }
        self.delete_oldest();
        Ok(())
    }

    /// Deletes every copy in the folder, complete or unfinished. Stops at the
    /// first copy that cannot be deleted and names it.
    pub fn delete_all(&self) -> Result<(), AppError> {
        let copies = self.copies().map_err(|error| {
            log::warn!("could not list a backup folder: {:?}", error.kind());
            AppError::BackupNotDeleted {
                path: display(&self.path),
            }
        })?;
        for copy in copies {
            fs::remove_file(&copy.path).map_err(|error| {
                log::warn!("could not delete a backup: {:?}", error.kind());
                AppError::BackupNotDeleted {
                    path: display(&copy.path),
                }
            })?;
        }
        Ok(())
    }

    /// Deletes the copies an interrupted backup left unfinished.
    pub fn delete_unfinished(&self) {
        match self.copies() {
            Ok(copies) => copies
                .iter()
                .filter(|copy| copy.unfinished)
                .for_each(|copy| remove_quietly(&copy.path)),
            Err(error) => log::warn!("could not list a backup folder: {:?}", error.kind()),
        }
    }

    /// The name for a copy made at `now`: the moment, then `-2`, `-3` and
    /// so on after the highest number a copy from the same second has, so
    /// a newer copy never takes the name of a deleted older one.
    fn free_name(&self, now: NaiveDateTime) -> io::Result<(PathBuf, PathBuf)> {
        let second = now.with_nanosecond(0).unwrap_or(now);
        let number = self
            .copies()?
            .iter()
            .filter(|copy| copy.made.0 == second)
            .map(|copy| copy.made.1 + 1)
            .max()
            .unwrap_or(1);
        let moment = second.format(MOMENT_FORMAT);
        let name = if number == 1 {
            format!("{}-{moment}{COPY_ENDING}", self.stem)
        } else {
            format!("{}-{moment}-{number}{COPY_ENDING}", self.stem)
        };
        let unfinished = self.path.join(format!("{name}{UNFINISHED_ENDING}"));
        Ok((self.path.join(name), unfinished))
    }

    /// Deletes the oldest complete copies beyond `KEPT`. A copy that cannot
    /// be deleted is logged: the new copy was made, which is what matters.
    fn delete_oldest(&self) {
        let mut complete: Vec<Copy> = match self.copies() {
            Ok(copies) => copies.into_iter().filter(|copy| !copy.unfinished).collect(),
            Err(error) => {
                log::warn!("could not list a backup folder: {:?}", error.kind());
                return;
            }
        };
        complete.sort_by_key(|copy| copy.made);
        let excess = complete.len().saturating_sub(KEPT);
        for copy in &complete[..excess] {
            if let Err(error) = fs::remove_file(&copy.path) {
                log::warn!("could not delete an old backup: {:?}", error.kind());
            }
        }
    }

    /// The copies in the folder that the app made: files whose names it
    /// gives. A folder that does not exist, or a file in its place, has
    /// none; a folder that cannot be reached, such as one on a drive that
    /// is not connected, is an error, because it may hold copies.
    fn copies(&self) -> io::Result<Vec<Copy>> {
        match fs::metadata(&self.path) {
            Ok(found) if found.is_dir() => {}
            Ok(_) => return Ok(Vec::new()),
            Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
            Err(error) => return Err(error),
        }
        let entries = fs::read_dir(&self.path)?;
        let mut copies = Vec::new();
        for entry in entries {
            let entry = entry?;
            if !entry.file_type()?.is_file() {
                continue;
            }
            let name = entry.file_name();
            if let Some((made, unfinished)) = name.to_str().and_then(|name| self.parse(name)) {
                copies.push(Copy {
                    path: entry.path(),
                    made,
                    unfinished,
                });
            }
        }
        Ok(copies)
    }

    /// When a copy called `name` was made, and whether it is unfinished, if
    /// the name is one `free_name` gives.
    fn parse(&self, name: &str) -> Option<((NaiveDateTime, u32), bool)> {
        let rest = name.strip_prefix(self.stem.as_str())?.strip_prefix('-')?;
        let (rest, unfinished) = match rest.strip_suffix(UNFINISHED_ENDING) {
            Some(rest) => (rest, true),
            None => (rest, false),
        };
        let rest = rest.strip_suffix(COPY_ENDING)?;
        let moment = rest.get(..MOMENT_LENGTH)?;
        let made = NaiveDateTime::parse_from_str(moment, MOMENT_FORMAT).ok()?;
        let number = match &rest[MOMENT_LENGTH..] {
            "" => 1,
            more => {
                let digits = more.strip_prefix('-')?;
                if !digits.bytes().all(|byte| byte.is_ascii_digit()) || digits.starts_with('0') {
                    return None;
                }
                digits.parse().ok().filter(|number| *number >= 2)?
            }
        };
        Some(((made, number), unfinished))
    }
}

/// A copy the app made, with when it was made: the moment in its name and
/// the number added when a name was taken.
struct Copy {
    path: PathBuf,
    made: (NaiveDateTime, u32),
    unfinished: bool,
}

const FOLDER_ENDING: &str = "-sikkerhedskopier";
const COPY_ENDING: &str = ".sqlite";
const UNFINISHED_ENDING: &str = ".ufaerdig";
/// The local date and time to the second, for example 2026-12-09-140512.
const MOMENT_FORMAT: &str = "%Y-%m-%d-%H%M%S";
const MOMENT_LENGTH: usize = "2026-12-09-140512".len();

fn io_failure(step: &str, error: &io::Error) -> BackupFailure {
    log::warn!("backup failed while {step}: {:?}", error.kind());
    match error.kind() {
        io::ErrorKind::PermissionDenied | io::ErrorKind::ReadOnlyFilesystem => {
            BackupFailure::CannotWrite
        }
        _ => BackupFailure::Failed,
    }
}

fn remove_quietly(path: &Path) {
    if let Err(error) = fs::remove_file(path)
        && error.kind() != io::ErrorKind::NotFound
    {
        log::warn!("could not delete an unfinished backup: {:?}", error.kind());
    }
}

fn display(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

#[cfg(test)]
mod tests {
    use chrono::{NaiveDate, NaiveTime};

    use super::*;
    use crate::domain::semester::test_terms::august;
    use crate::storage::database::OpenMode;

    const NOW: NaiveDateTime = NaiveDate::from_ymd_opt(2026, 12, 9)
        .unwrap()
        .and_time(NaiveTime::from_hms_opt(14, 5, 12).unwrap());

    struct Fixture {
        dir: tempfile::TempDir,
        path: PathBuf,
        database: Database,
    }

    /// A database file called `name` with one student.
    fn database_called(name: &str) -> Fixture {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join(name);
        let mut database = Database::open(&path, OpenMode::Create, |_| {}).unwrap();
        database
            .insert_student("Mads Hansen", august(2025))
            .unwrap();
        Fixture {
            dir,
            path,
            database,
        }
    }

    impl Fixture {
        fn folder(&self) -> BackupFolder {
            BackupFolder::next_to(&self.path)
        }

        fn backup_dir(&self) -> PathBuf {
            self.dir.path().join("elevgennemgang-sikkerhedskopier")
        }
    }

    fn names(dir: &Path) -> Vec<String> {
        let mut names: Vec<String> = fs::read_dir(dir)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
            .collect();
        names.sort();
        names
    }

    fn seconds_later(seconds: i64) -> NaiveDateTime {
        NOW + chrono::Duration::seconds(seconds)
    }

    #[test]
    fn copies_the_file_into_a_folder_named_after_it() {
        let app = database_called("elevgennemgang.sqlite");

        app.folder().copy(&app.database, NOW).unwrap();

        assert_eq!(app.folder().path(), app.backup_dir());
        assert_eq!(
            names(&app.backup_dir()),
            ["elevgennemgang-2026-12-09-140512.sqlite"]
        );
        let copy = Database::open(
            &app.backup_dir()
                .join("elevgennemgang-2026-12-09-140512.sqlite"),
            OpenMode::Existing,
            |_| {},
        )
        .unwrap();
        assert_eq!(copy.students().unwrap().len(), 1, "a normal file");
    }

    #[test]
    fn names_the_folder_and_copies_after_a_file_with_dots_and_danish_letters() {
        let app = database_called("Elever på Ærø.v2.sqlite");

        app.folder().copy(&app.database, NOW).unwrap();

        let folder = app.dir.path().join("Elever på Ærø.v2-sikkerhedskopier");
        assert_eq!(
            names(&folder),
            ["Elever på Ærø.v2-2026-12-09-140512.sqlite"]
        );
    }

    #[test]
    fn copies_made_in_the_same_second_get_different_names() {
        let app = database_called("elevgennemgang.sqlite");

        for _ in 0..3 {
            app.folder().copy(&app.database, NOW).unwrap();
        }

        assert_eq!(
            names(&app.backup_dir()),
            [
                "elevgennemgang-2026-12-09-140512-2.sqlite",
                "elevgennemgang-2026-12-09-140512-3.sqlite",
                "elevgennemgang-2026-12-09-140512.sqlite",
            ]
        );
    }

    #[test]
    fn keeps_the_ten_newest_copies() {
        let app = database_called("elevgennemgang.sqlite");

        for seconds in 0..12 {
            app.folder()
                .copy(&app.database, seconds_later(seconds))
                .unwrap();
        }

        let kept = names(&app.backup_dir());
        assert_eq!(kept.len(), KEPT);
        assert_eq!(kept[0], "elevgennemgang-2026-12-09-140514.sqlite");
    }

    #[test]
    fn copies_from_the_same_second_are_ordered_by_number() {
        let app = database_called("elevgennemgang.sqlite");

        for _ in 0..12 {
            app.folder().copy(&app.database, NOW).unwrap();
        }

        let kept = names(&app.backup_dir());
        assert_eq!(kept.len(), KEPT);
        assert!(
            !kept.contains(&"elevgennemgang-2026-12-09-140512.sqlite".into()),
            "the first is the oldest"
        );
        assert!(!kept.contains(&"elevgennemgang-2026-12-09-140512-2.sqlite".into()));
        assert!(kept.contains(&"elevgennemgang-2026-12-09-140512-12.sqlite".into()));
    }

    #[test]
    fn leaves_files_it_did_not_make_alone_and_does_not_count_them() {
        let app = database_called("elevgennemgang.sqlite");
        let dir = app.backup_dir();
        fs::create_dir(&dir).unwrap();
        let others = [
            "noter.txt",
            "elevgennemgang-kopi.sqlite",
            "andet-2026-12-09-140512.sqlite",
            "elevgennemgang-2026-13-09-140512.sqlite",
            "elevgennemgang-2026-12-09-140512-0.sqlite",
        ];
        for other in others {
            fs::write(dir.join(other), "x").unwrap();
        }

        for seconds in 0..11 {
            app.folder()
                .copy(&app.database, seconds_later(seconds))
                .unwrap();
        }
        app.folder().delete_unfinished();

        let left = names(&dir);
        assert_eq!(left.len(), KEPT + others.len());
        for other in others {
            assert!(left.contains(&other.into()), "{other} is left alone");
        }
        app.folder().delete_all().unwrap();
        assert_eq!(names(&dir).len(), others.len());
    }

    #[test]
    fn an_unfinished_copy_is_not_counted_and_can_be_deleted() {
        let app = database_called("elevgennemgang.sqlite");
        let dir = app.backup_dir();
        fs::create_dir(&dir).unwrap();
        let unfinished = "elevgennemgang-2026-12-01-100000.sqlite.ufaerdig";
        fs::write(dir.join(unfinished), "x").unwrap();

        for seconds in 0..10 {
            app.folder()
                .copy(&app.database, seconds_later(seconds))
                .unwrap();
        }
        assert_eq!(names(&dir).len(), KEPT + 1, "not one of the ten");

        app.folder().delete_unfinished();

        let left = names(&dir);
        assert_eq!(left.len(), KEPT);
        assert!(!left.contains(&unfinished.into()));
    }

    #[test]
    fn a_name_taken_by_an_unfinished_copy_is_not_used() {
        let app = database_called("elevgennemgang.sqlite");
        let dir = app.backup_dir();
        fs::create_dir(&dir).unwrap();
        fs::write(
            dir.join("elevgennemgang-2026-12-09-140512.sqlite.ufaerdig"),
            "x",
        )
        .unwrap();

        app.folder().copy(&app.database, NOW).unwrap();

        assert!(names(&dir).contains(&"elevgennemgang-2026-12-09-140512-2.sqlite".into()));
    }

    #[test]
    fn deletes_every_copy_complete_or_unfinished() {
        let app = database_called("elevgennemgang.sqlite");
        app.folder().copy(&app.database, NOW).unwrap();
        app.folder().copy(&app.database, seconds_later(1)).unwrap();
        fs::write(
            app.backup_dir()
                .join("elevgennemgang-2026-12-09-140520.sqlite.ufaerdig"),
            "x",
        )
        .unwrap();

        app.folder().delete_all().unwrap();

        assert!(names(&app.backup_dir()).is_empty());
    }

    #[test]
    fn deleting_from_a_folder_that_does_not_exist_deletes_nothing() {
        let app = database_called("elevgennemgang.sqlite");

        app.folder().delete_all().unwrap();
        app.folder().delete_unfinished();

        assert!(!app.backup_dir().exists());
    }

    #[test]
    fn a_file_where_the_folder_should_be_holds_no_copies() {
        let app = database_called("elevgennemgang.sqlite");
        fs::write(app.backup_dir(), "not a folder").unwrap();

        app.folder().delete_all().unwrap();
        app.folder().delete_unfinished();

        assert!(app.backup_dir().is_file(), "left alone");
    }

    #[test]
    fn knows_a_backup_folder_by_its_name() {
        let app = database_called("elevgennemgang.sqlite");

        assert_eq!(BackupFolder::at(&app.backup_dir()), Some(app.folder()));
        assert_eq!(
            BackupFolder::at(&app.dir.path().join("sikkerhedskopier")),
            None
        );
        assert_eq!(
            BackupFolder::at(&app.dir.path().join("-sikkerhedskopier")),
            None
        );
    }

    /// On Windows, where the app runs and CI tests the core.
    #[cfg(windows)]
    #[test]
    fn a_copy_another_program_holds_is_named() {
        use std::os::windows::fs::OpenOptionsExt;

        let app = database_called("elevgennemgang.sqlite");
        app.folder().copy(&app.database, NOW).unwrap();
        let copy = app
            .backup_dir()
            .join("elevgennemgang-2026-12-09-140512.sqlite");
        // Opened without sharing, as a program that locks the file does.
        let held = fs::OpenOptions::new()
            .read(true)
            .share_mode(0)
            .open(&copy)
            .unwrap();

        let result = app.folder().delete_all();

        drop(held);
        assert_eq!(
            result,
            Err(AppError::BackupNotDeleted {
                path: copy.to_string_lossy().into_owned(),
            })
        );
        assert!(copy.exists());
    }

    #[cfg(unix)]
    mod locked_folder {
        use std::os::unix::fs::PermissionsExt;

        use super::*;

        fn set_folder_mode(path: &Path, mode: u32) {
            fs::set_permissions(path, fs::Permissions::from_mode(mode)).unwrap();
        }

        #[test]
        fn a_folder_that_cannot_be_made_is_reported() {
            let app = database_called("elevgennemgang.sqlite");
            set_folder_mode(app.dir.path(), 0o555);

            let result = app.folder().copy(&app.database, NOW);

            set_folder_mode(app.dir.path(), 0o755);
            assert_eq!(
                result,
                Err(BackupProblem {
                    folder: app.backup_dir().to_string_lossy().into_owned(),
                    reason: BackupFailure::CannotWrite,
                })
            );
        }
        #[test]
        fn a_folder_that_cannot_be_reached_is_not_taken_for_an_empty_one() {
            let app = database_called("elevgennemgang.sqlite");
            app.folder().copy(&app.database, NOW).unwrap();
            set_folder_mode(app.dir.path(), 0o000);

            let result = app.folder().delete_all();

            set_folder_mode(app.dir.path(), 0o755);
            assert_eq!(
                result,
                Err(AppError::BackupNotDeleted {
                    path: app.backup_dir().to_string_lossy().into_owned(),
                })
            );
            assert_eq!(names(&app.backup_dir()).len(), 1);
        }

        #[test]
        fn a_copy_that_cannot_be_deleted_is_named() {
            let app = database_called("elevgennemgang.sqlite");
            app.folder().copy(&app.database, NOW).unwrap();
            set_folder_mode(&app.backup_dir(), 0o555);

            let result = app.folder().delete_all();

            set_folder_mode(&app.backup_dir(), 0o755);
            let copy = app
                .backup_dir()
                .join("elevgennemgang-2026-12-09-140512.sqlite");
            assert_eq!(
                result,
                Err(AppError::BackupNotDeleted {
                    path: copy.to_string_lossy().into_owned(),
                })
            );
            assert!(copy.exists());
        }
    }
}
