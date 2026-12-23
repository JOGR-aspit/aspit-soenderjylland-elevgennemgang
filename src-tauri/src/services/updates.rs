//! Keeping the app on the newest version (features/auto-update.md): whether
//! a newer one is found and may be installed today, and remembering the
//! attempt before the installer starts. No failure reaches the interface:
//! the staff came to open the app, and it opens.

use std::io;

use chrono::NaiveDate;

use crate::domain::updates::{self, UpdateAttempt};
use crate::state::AppState;

/// What finds, downloads and installs a newer version: the `updater` module
/// in the app, a fake in tests.
pub trait Updater {
    /// The newest published version if it is newer than the running one,
    /// which `download` then fetches.
    fn find(&self) -> Result<Option<String>, UpdateProblem>;

    /// Downloads the version that was found and checks its signature.
    fn download(&self) -> Result<Download, UpdateProblem>;

    /// Starts the installer, which ends the app. Comes back only if the app
    /// is still open.
    fn start_installer(&self, download: &Download) -> Result<(), UpdateProblem>;
}

/// The installer of a version, signed with the project's key for it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Download {
    pub version: String,
    pub installer: Vec<u8>,
}

/// Why no update was found or installed, for the log.
#[derive(Debug, Clone, Copy, PartialEq, Eq, thiserror::Error)]
pub enum UpdateProblem {
    #[error("GitHub could not be reached")]
    NotReached,
    #[error("GitHub took too long")]
    TooSlow,
    #[error("the answer from GitHub cannot be read")]
    Unreadable,
    #[error("the download is not signed for this version with the project's key")]
    NotSigned,
    #[error("no version has been found to install")]
    NothingFound,
    #[error("the attempt could not be written to the app configuration: {0:?}")]
    NotRecorded(io::ErrorKind),
    #[error("Windows did not start the installer")]
    NotStarted,
}

/// The newer version to install now, if there is one.
pub fn find(state: &AppState, updater: &impl Updater, today: NaiveDate) -> Option<String> {
    let version = updater
        .find()
        .inspect_err(|problem| log::warn!("could not look for an update: {problem}"))
        .ok()??;
    log::info!("found version {version}");
    let may_install =
        updates::may_install(&version, state.config().last_update_attempt.as_ref(), today);
    if !may_install {
        log::info!("version {version} was already tried today");
    }
    may_install.then_some(version)
}

/// Installs the version that was found. The app closes and the installer
/// opens it again, so this comes back only if the update was not installed.
pub fn install(state: &AppState, updater: &impl Updater, today: NaiveDate) {
    if let Err(problem) = try_install(state, updater, today) {
        log::warn!("could not install the update: {problem}");
    }
}

/// Writes the attempt down last, when only the installer can still fail: it
/// closes the app, so nothing could be written after it.
fn try_install(
    state: &AppState,
    updater: &impl Updater,
    today: NaiveDate,
) -> Result<(), UpdateProblem> {
    let download = updater.download()?;
    let attempt = UpdateAttempt {
        version: download.version.clone(),
        on: today,
    };
    state
        .save_config(|config| config.last_update_attempt = Some(attempt))
        .map_err(|error| UpdateProblem::NotRecorded(error.kind()))?;
    log::info!("starting the installer of version {}", download.version);
    updater.start_installer(&download)
}

#[cfg(test)]
mod tests {
    use std::cell::RefCell;
    use std::path::PathBuf;

    use super::*;
    use crate::services::test_support::TODAY;
    use crate::test_log;

    /// An updater that answers as told and remembers which attempt the app
    /// configuration held when the installer was started.
    struct FakeUpdater {
        found: Result<Option<&'static str>, UpdateProblem>,
        download: Result<(), UpdateProblem>,
        start: Result<(), UpdateProblem>,
        config_dir: PathBuf,
        attempts_at_start: RefCell<Vec<Option<UpdateAttempt>>>,
    }

    impl Updater for FakeUpdater {
        fn find(&self) -> Result<Option<String>, UpdateProblem> {
            self.found.map(|version| version.map(str::to_owned))
        }

        fn download(&self) -> Result<Download, UpdateProblem> {
            self.download.map(|()| Download {
                version: "0.4.0".into(),
                installer: b"installer".to_vec(),
            })
        }

        fn start_installer(&self, download: &Download) -> Result<(), UpdateProblem> {
            assert_eq!(download.installer, b"installer");
            let written = AppState::load(&self.config_dir);
            let attempt = written.config().last_update_attempt.clone();
            self.attempts_at_start.borrow_mut().push(attempt);
            self.start
        }
    }

    struct Fixture {
        dir: tempfile::TempDir,
        updater: FakeUpdater,
    }

    impl Fixture {
        /// Version 0.4.0 is published and everything works.
        fn new() -> Self {
            test_log::capture();
            let dir = tempfile::tempdir().unwrap();
            let updater = FakeUpdater {
                found: Ok(Some("0.4.0")),
                download: Ok(()),
                start: Ok(()),
                config_dir: dir.path().join("config"),
                attempts_at_start: RefCell::default(),
            };
            Self { dir, updater }
        }

        /// A fresh `AppState`, as after a restart of the app.
        fn start_app(&self) -> AppState {
            AppState::load(&self.updater.config_dir)
        }

        fn installer_starts(&self) -> usize {
            self.updater.attempts_at_start.borrow().len()
        }
    }

    fn logged(text: &str) -> bool {
        test_log::lines_from_this_test()
            .iter()
            .any(|line| line.contains(text))
    }

    #[test]
    fn a_newer_version_is_found_and_logged() {
        let app = Fixture::new();

        let found = find(&app.start_app(), &app.updater, TODAY);

        assert_eq!(found.as_deref(), Some("0.4.0"));
        assert!(logged("found version 0.4.0"));
    }

    #[test]
    fn nothing_is_found_when_no_version_is_newer() {
        let mut app = Fixture::new();
        app.updater.found = Ok(None);

        assert_eq!(find(&app.start_app(), &app.updater, TODAY), None);
        assert!(test_log::lines_from_this_test().is_empty());
    }

    #[test]
    fn a_failed_search_finds_nothing_and_is_logged_by_kind() {
        for problem in [
            UpdateProblem::NotReached,
            UpdateProblem::TooSlow,
            UpdateProblem::Unreadable,
        ] {
            let mut app = Fixture::new();
            app.updater.found = Err(problem);

            assert_eq!(find(&app.start_app(), &app.updater, TODAY), None);
            assert!(logged(&problem.to_string()));
        }
    }

    #[test]
    fn the_attempt_is_written_before_the_installer_starts() {
        let app = Fixture::new();

        install(&app.start_app(), &app.updater, TODAY);

        assert_eq!(
            *app.updater.attempts_at_start.borrow(),
            [Some(UpdateAttempt {
                version: "0.4.0".into(),
                on: TODAY,
            })]
        );
        assert!(logged("starting the installer of version 0.4.0"));
    }

    #[test]
    fn a_version_tried_today_is_found_again_tomorrow_and_a_newer_one_today() {
        let mut app = Fixture::new();
        app.updater.start = Err(UpdateProblem::NotStarted);
        install(&app.start_app(), &app.updater, TODAY);
        assert!(logged(&UpdateProblem::NotStarted.to_string()));

        assert_eq!(find(&app.start_app(), &app.updater, TODAY), None);
        let tomorrow = TODAY.succ_opt().unwrap();
        assert!(find(&app.start_app(), &app.updater, tomorrow).is_some());
        app.updater.found = Ok(Some("0.4.1"));
        assert!(find(&app.start_app(), &app.updater, TODAY).is_some());
    }

    #[test]
    fn a_failed_download_starts_no_installer_and_is_no_attempt() {
        for problem in [
            UpdateProblem::NotReached,
            UpdateProblem::TooSlow,
            UpdateProblem::NotSigned,
        ] {
            let mut app = Fixture::new();
            app.updater.download = Err(problem);

            install(&app.start_app(), &app.updater, TODAY);

            assert_eq!(app.installer_starts(), 0);
            assert!(logged(&problem.to_string()));
            assert!(
                find(&app.start_app(), &app.updater, TODAY).is_some(),
                "it is tried again at the next start"
            );
        }
    }

    #[test]
    fn no_installer_starts_when_the_attempt_cannot_be_written() {
        let app = Fixture::new();
        // A file where the configuration's folder should be.
        std::fs::write(app.dir.path().join("config"), "").unwrap();

        install(&app.start_app(), &app.updater, TODAY);

        assert_eq!(app.installer_starts(), 0);
        assert!(logged("the attempt could not be written"));
    }
}
