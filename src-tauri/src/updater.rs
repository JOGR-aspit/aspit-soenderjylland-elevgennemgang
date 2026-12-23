//! Finding, downloading and starting the installer of a newer version in the
//! project's GitHub releases (features/auto-update.md). The only module that
//! uses the network (ARCHITECTURE.md): at start, over HTTPS, with nothing
//! about the students, the staff or the file.

use std::sync::{Mutex, MutexGuard, PoisonError, mpsc};
use std::time::Duration;

use tauri::plugin::TauriPlugin;
use tauri::{AppHandle, Runtime, Wry};
use tauri_plugin_updater::{Config, Error, Update, UpdaterExt};

use crate::services::updates::{Download, UpdateProblem, Updater};

/// How long the app waits for GitHub's answer before it opens the file, so
/// it is ready within 5 seconds (NFR-01).
const FIND_LIMIT: Duration = Duration::from_secs(3);

const DOWNLOAD_LIMIT: Duration = Duration::from_secs(20);

pub fn plugin<R: Runtime>() -> TauriPlugin<R, Config> {
    tauri_plugin_updater::Builder::new().build()
}

/// The project's GitHub releases, whose address and key are in
/// `tauri.conf.json`.
pub struct GithubReleases<R: Runtime = Wry> {
    app: AppHandle<R>,
    /// Off in a development build, which never uses the network.
    enabled: bool,
    /// The newer version, from when it is found until its installer starts.
    found: Mutex<Option<Update>>,
}

impl<R: Runtime> GithubReleases<R> {
    pub fn new(app: &AppHandle<R>) -> Self {
        Self {
            app: app.clone(),
            enabled: !tauri::is_dev(),
            found: Mutex::new(None),
        }
    }

    fn found(&self) -> MutexGuard<'_, Option<Update>> {
        self.found.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn found_update(&self) -> Result<Update, UpdateProblem> {
        self.found().clone().ok_or(UpdateProblem::NothingFound)
    }

    fn updater(&self) -> Result<tauri_plugin_updater::Updater, UpdateProblem> {
        self.app
            .updater_builder()
            // The plugin asks this of the first address only, not of where it
            // leads or of the download.
            .configure_client(|client| client.https_only(true))
            // By default the plugin hides the window before it starts the
            // installer, and it would stay hidden if Windows refused to.
            .on_before_exit(|| {})
            .build()
            .map_err(problem)
    }
}

impl<R: Runtime> Updater for GithubReleases<R> {
    fn find(&self) -> Result<Option<String>, UpdateProblem> {
        if !self.enabled {
            return Ok(None);
        }
        let updater = self.updater()?;
        let update = within(FIND_LIMIT, async move { updater.check().await })?;
        let version = update.as_ref().map(|update| update.version.clone());
        *self.found() = update;
        Ok(version)
    }

    fn download(&self) -> Result<Download, UpdateProblem> {
        let update = self.found_update()?;
        let version = update.version.clone();
        let installer = within(DOWNLOAD_LIMIT, async move {
            update.download(|_, _| {}, || {}).await
        })?;
        Ok(Download { version, installer })
    }

    fn start_installer(&self, download: &Download) -> Result<(), UpdateProblem> {
        self.found_update()?
            .install(&download.installer)
            .map_err(|_| UpdateProblem::NotStarted)
    }
}

/// Waits at most `limit` for `work`, which runs as a task of its own, so a
/// part of it that blocks cannot hold the app up either.
fn within<T: Send + 'static>(
    limit: Duration,
    work: impl Future<Output = Result<T, Error>> + Send + 'static,
) -> Result<T, UpdateProblem> {
    let (answer, answered) = mpsc::channel();
    let task = tauri::async_runtime::spawn(async move {
        // Nobody listens any more once the limit has passed.
        let _ = answer.send(work.await);
    });
    let result = tokio::task::block_in_place(|| answered.recv_timeout(limit));
    task.abort();
    result.map_err(|_| UpdateProblem::TooSlow)?.map_err(problem)
}

fn problem(error: Error) -> UpdateProblem {
    match error {
        Error::Reqwest(error) if !error.is_decode() => UpdateProblem::NotReached,
        Error::Network(_) => UpdateProblem::NotReached,
        Error::Minisign(_)
        | Error::Base64(_)
        | Error::SignatureUtf8(_)
        | Error::SignedVersionMismatch { .. }
        | Error::MissingSignedVersion => UpdateProblem::NotSigned,
        _ => UpdateProblem::Unreadable,
    }
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::io::ErrorKind;
    use std::net::TcpListener;
    use std::path::Path;
    use std::time::Instant;

    use serde_json::{Value, json};
    use tauri::App;
    use tauri::test::{MockRuntime, mock_builder, mock_context, noop_assets};

    use super::*;

    /// `an installer` signed for version 0.4.0 with a throwaway key.
    const INSTALLER: &[u8] = b"an installer";
    const SIGNATURE: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVTTkQyc3dtUjJ3dmxVRnNkdVdMQnBmVXFjUnpPQWZQRHdUTW4yeHU0WDZSYUJVRVdrbDJDbE94MmhadEd0U3pmblZPMDJMZDVXN3UxelMxQUcyc0FaRnIzOWh6dDd6aFE4PQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzk4MDMyNDU5CWZpbGU6c2V0dXAuZXhlCXZlcnNpb246MC40LjAKaGJ0SnREdVdTU1NkOW1LeHNlbkNyMWFxbmVhK1dUWEQxdU1Sd1grSld1bnBseW9LUXFZa1AzQlgvQmhwbW0xTEtaekFGQlpXZkdwUGpRQWNhY1ViQ0E9PQo=";
    const THROWAWAY_KEY: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IEJFQjAxRDk5MzA2QjBGOEQKUldTTkQyc3dtUjJ3dnY0amdtSjI0QkRIMUc3VFpqc2xGUVVzdUYzS2dpeGUyTGJUbUlkdCtjcnMK";

    /// The updater's settings from the app's own configuration.
    fn settings() -> Value {
        let config: Value = serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        config["plugins"]["updater"].clone()
    }

    fn app_with(settings: Value) -> App<MockRuntime> {
        let mut context = mock_context(noop_assets());
        let plugins = &mut context.config_mut().plugins.0;
        plugins.insert("updater".into(), settings);
        mock_builder().plugin(plugin()).build(context).unwrap()
    }

    /// The app looking for updates at `address`, as an installed app does.
    fn installed_app_with(address: &str) -> (App<MockRuntime>, GithubReleases<MockRuntime>) {
        let mut settings = settings();
        settings["endpoints"] = json!([address]);
        let app = app_with(settings);
        let releases = GithubReleases {
            enabled: true,
            ..GithubReleases::new(app.handle())
        };
        (app, releases)
    }

    /// A server that accepts connections and never answers.
    fn silent_server() -> (TcpListener, String) {
        let server = TcpListener::bind("127.0.0.1:0").unwrap();
        server.set_nonblocking(true).unwrap();
        let address = server.local_addr().unwrap().to_string();
        (server, address)
    }

    fn was_reached(server: &TcpListener) -> bool {
        match server.accept() {
            Ok(_) => true,
            Err(error) => {
                assert_eq!(error.kind(), ErrorKind::WouldBlock);
                false
            }
        }
    }

    #[test]
    fn a_development_build_never_connects() {
        let (server, address) = silent_server();
        let mut settings = settings();
        settings["endpoints"] = json!([format!("https://{address}/latest.json")]);
        let app = app_with(settings);

        let found = GithubReleases::new(app.handle()).find();

        assert_eq!(found, Ok(None));
        assert!(!was_reached(&server));
    }

    #[test]
    fn stops_waiting_for_an_answer_after_3_seconds() {
        let (server, address) = silent_server();
        let (_app, releases) = installed_app_with(&format!("https://{address}/latest.json"));

        let start = Instant::now();
        let found = releases.find();

        assert_eq!(found, Err(UpdateProblem::TooSlow));
        assert!(was_reached(&server), "it did wait for an answer");
        let waited = start.elapsed();
        assert!(waited >= Duration::from_secs(3) && waited < Duration::from_secs(4));
    }

    #[test]
    fn a_server_that_cannot_be_reached_is_no_answer() {
        let (server, address) = silent_server();
        drop(server);
        let (_app, releases) = installed_app_with(&format!("https://{address}/latest.json"));

        // As a task, as Tauri runs a command: waiting there must not keep the
        // request itself from running, or no update would ever be found.
        let command = tauri::async_runtime::spawn(async move { releases.find() });
        let found = tauri::async_runtime::block_on(command).unwrap();

        assert_eq!(found, Err(UpdateProblem::NotReached));
    }

    #[test]
    fn never_connects_without_https() {
        let (server, address) = silent_server();
        let (_app, releases) = installed_app_with(&format!("http://{address}/latest.json"));

        assert!(releases.find().is_err());
        assert!(!was_reached(&server));
    }

    #[test]
    fn nothing_is_downloaded_or_installed_before_a_version_is_found() {
        let (_app, releases) = installed_app_with("https://127.0.0.1/latest.json");
        let download = Download {
            version: "0.4.0".into(),
            installer: INSTALLER.to_vec(),
        };

        assert_eq!(releases.download(), Err(UpdateProblem::NothingFound));
        assert_eq!(
            releases.start_installer(&download),
            Err(UpdateProblem::NothingFound)
        );
    }

    /// The update an app with `settings` sees when it reads `release` as
    /// latest.json.
    fn update_from(settings: Value, release: Value) -> Update {
        let app = app_with(settings);
        let updater = GithubReleases::new(app.handle()).updater().unwrap();
        let update = updater.restore_update(release).unwrap();
        update.expect("newer than the test app, which is version 0.1.0")
    }

    /// What an app with `settings` says about `INSTALLER` when it is
    /// announced as `version`.
    fn check_signature(settings: Value, version: &str) -> Result<(), UpdateProblem> {
        let file = json!({ "url": "https://127.0.0.1/setup.exe", "signature": SIGNATURE });
        let platform = tauri_plugin_updater::target().unwrap();
        let release = json!({ "version": version, "platforms": { platform: file } });
        update_from(settings, release)
            .verify(INSTALLER)
            .map_err(problem)
    }

    #[test]
    fn accepts_only_the_trusted_key_and_the_version_announced() {
        let mut trusting = settings();
        trusting["pubkey"] = json!(THROWAWAY_KEY);

        assert_eq!(check_signature(trusting.clone(), "0.4.0"), Ok(()));
        assert_eq!(
            check_signature(trusting, "0.5.0"),
            Err(UpdateProblem::NotSigned),
            "signed for another version"
        );
        assert_eq!(
            check_signature(settings(), "0.4.0"),
            Err(UpdateProblem::NotSigned),
            "signed with another key than the project's"
        );
    }

    /// The release workflow runs this on the installer it has just signed,
    /// because an app that would refuse it can only be updated by hand.
    #[test]
    #[ignore = "needs the signed installer; the release workflow runs it"]
    fn installed_apps_accept_the_release() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("target/release/bundle/nsis");
        let release = fs::read_to_string(folder.join("latest.json")).unwrap();

        let update = update_from(settings(), serde_json::from_str(&release).unwrap());

        let address = update.download_url.as_str();
        let release_files = format!(
            "https://github.com/JOGR-aspit/aspit-soenderjylland-elevgennemgang/releases/download/v{}/",
            update.version
        );
        let installer = address.strip_prefix(&release_files).unwrap();
        update
            .verify(&fs::read(folder.join(installer)).unwrap())
            .unwrap();
    }
}
