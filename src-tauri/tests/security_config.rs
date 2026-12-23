//! Checks the security settings in the Tauri configuration files (NFR-03):
//! the interface may call only the app's own commands, the file dialog,
//! hearing the core's events and what closing its window needs, and may load
//! only the app's own resources and the staff photos the core sends as
//! `data:` images, which make no connection. In the core, only the `updater`
//! module uses the network, and it installs only updates signed for the
//! version announced by this project's GitHub releases.

use std::fs;
use std::path::{Path, PathBuf};

use serde_json::Value;

fn read_json(relative: &str) -> Value {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join(relative);
    serde_json::from_str(&fs::read_to_string(&path).unwrap()).unwrap()
}

/// The permissions beyond the app's own commands: the two file dialogs;
/// hearing events, which are the core's `backup-failed` (features/gdpr.md)
/// and the user closing the window; and closing it once every change is
/// saved (features/review.md Saving). Hearing an event reaches no file.
const OTHER_PERMISSIONS: &[&str] = &[
    "dialog:allow-open",
    "dialog:allow-save",
    "core:event:allow-listen",
    "core:event:allow-unlisten",
    "core:window:allow-destroy",
];

/// An app command permission (`allow-<command>`, no plugin prefix) or one
/// of `OTHER_PERMISSIONS`.
fn is_allowed_permission(permission: &str) -> bool {
    let app_command = permission.starts_with("allow-") && !permission.contains(':');
    app_command || OTHER_PERMISSIONS.contains(&permission)
}

#[test]
fn capabilities_allow_only_app_commands_the_file_dialog_and_closing_the_window() {
    let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("capabilities");
    let files: Vec<_> = fs::read_dir(&dir).unwrap().map(|e| e.unwrap()).collect();
    assert_eq!(files.len(), 1, "one capability file, for the main window");

    let capability = read_json("capabilities/default.json");
    assert_eq!(capability["windows"], serde_json::json!(["main"]));
    assert!(
        capability.get("remote").is_none(),
        "no remote URL may call the core"
    );

    let permissions = capability["permissions"].as_array().unwrap();
    for permission in permissions {
        let permission = permission
            .as_str()
            .expect("permissions are plain identifiers, without extra scopes");
        assert!(
            is_allowed_permission(permission),
            "the capability must not allow `{permission}`"
        );
    }
}

#[test]
fn the_content_security_policy_allows_only_the_apps_own_resources_and_data_images() {
    let config = read_json("tauri.conf.json");
    let security = &config["app"]["security"];
    assert!(security.get("devCsp").is_none());
    assert!(
        security
            .get("dangerousDisableAssetCspModification")
            .is_none()
    );

    let csp = security["csp"]
        .as_object()
        .expect("a content security policy is set");
    assert_eq!(csp["default-src"], "'self'");
    for (directive, sources) in csp {
        let allowed: &[&str] = match directive.as_str() {
            "connect-src" => &["ipc:", "http://ipc.localhost"],
            // Staff photos (features/staff.md) reach the window as data:
            // URLs; an image the page already holds makes no connection.
            "img-src" => &["'self'", "data:"],
            _ => &["'self'", "'none'"],
        };
        for source in sources.as_str().unwrap().split_whitespace() {
            assert!(
                allowed.contains(&source),
                "`{directive}` must not allow `{source}`"
            );
        }
    }
    assert_eq!(
        csp["img-src"], "'self' data:",
        "staff photos are shown as data: images"
    );
}

/// How core code reaches the network: the updater plugin, the HTTP client it
/// uses, and plain sockets.
const NETWORK_NAMES: &[&str] = &["tauri_plugin_updater", "reqwest", "std::net", "tokio::net"];

fn rust_files_in(dir: &Path) -> Vec<PathBuf> {
    let mut files = Vec::new();
    for entry in fs::read_dir(dir).unwrap() {
        let path = entry.unwrap().path();
        if path.is_dir() {
            files.extend(rust_files_in(&path));
        } else if path.extension().is_some_and(|extension| extension == "rs") {
            files.push(path);
        }
    }
    files
}

#[test]
fn only_the_updater_module_uses_the_network() {
    let src = Path::new(env!("CARGO_MANIFEST_DIR")).join("src");
    let files = rust_files_in(&src);
    let updater = src.join("updater.rs");
    assert!(files.contains(&updater), "the core was searched");

    for file in files {
        if file == updater {
            continue;
        }
        let code = fs::read_to_string(&file).unwrap();
        for name in NETWORK_NAMES {
            assert!(
                !code.contains(name),
                "{} must not use `{name}`: only the updater module uses the network",
                file.display()
            );
        }
    }
}

const LATEST_RELEASE: &str = "https://github.com/JOGR-aspit/aspit-soenderjylland-elevgennemgang/releases/latest/download/latest.json";

/// The public half of the project's signing key, which every installed app
/// has. Changing it is not a correction but the end of updates for them.
const PUBLIC_KEY: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IDExRDBBQTJDNUU0QkEzNzMKUldSem8wdGVMS3JRRWJTWGd3WVIzRDl1MGlEZ3hGVDZVRmhUUkkzVXBGcFU3UVgwU3poZk42czcK";

#[test]
fn updates_come_signed_from_this_projects_github_releases_only() {
    let config = read_json("tauri.conf.json");
    let updater = config["plugins"]["updater"]
        .as_object()
        .expect("the updater is set up");

    assert_eq!(updater["endpoints"], serde_json::json!([LATEST_RELEASE]));
    assert_eq!(
        updater["pubkey"], PUBLIC_KEY,
        "installed apps trust only the key they were built with, so after a \
         new key each computer needs an installation by hand"
    );
    assert_eq!(
        updater["requireSignedVersion"], true,
        "an old version could otherwise be passed off as a new one"
    );
    // The other settings weaken the checks: plain HTTP, certificates that
    // are not valid, and going back to an older version.
    for setting in updater.keys() {
        assert!(
            ["endpoints", "pubkey", "requireSignedVersion", "windows"].contains(&setting.as_str()),
            "the updater must not set `{setting}`"
        );
    }
}

#[test]
fn updates_install_for_the_current_user_without_a_window() {
    let config = read_json("tauri.conf.json");

    assert_eq!(
        config["bundle"]["windows"]["nsis"]["installMode"],
        "currentUser"
    );
    assert_eq!(
        config["plugins"]["updater"]["windows"],
        serde_json::json!({ "installMode": "quiet" })
    );
}
