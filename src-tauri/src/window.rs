//! The main window.

use serde::Serialize;
use tauri::webview::PageLoadEvent;
use tauri::{AppHandle, Manager, WebviewWindowBuilder};

use crate::storage::config::Theme;

const MAIN_WINDOW: &str = "main";

/// What the interface needs before its first render, handed over by an
/// initialization script so the first frame already has the right theme.
#[derive(Serialize)]
struct InitialState {
    theme: Theme,
    version: String,
}

/// Creates the main window from its entry in `tauri.conf.json`. The window
/// starts hidden and is shown when the page has loaded, so it never flashes
/// white or in the wrong theme.
pub fn create_main_window(app: &AppHandle, theme: Theme) -> tauri::Result<()> {
    let config = app
        .config()
        .app
        .windows
        .iter()
        .find(|window| window.label == MAIN_WINDOW)
        .ok_or_else(|| tauri::Error::WindowNotFound)?
        .clone();

    let version = app.package_info().version.to_string();

    WebviewWindowBuilder::from_config(app, &config)?
        .initialization_script(initialization_script(theme, version))
        // Printing could save the data as a PDF anywhere, and a reload would
        // interrupt a review, so F5, Ctrl+R, Ctrl+P, Ctrl+F and zoom are off.
        .browser_accelerator_keys(false)
        .on_page_load(|window, payload| {
            if payload.event() == PageLoadEvent::Finished
                && let Err(error) = window.show()
            {
                log::error!("could not show the main window: {error}");
            }
        })
        .build()?;
    Ok(())
}

/// Brings the running window to the front, for when the app is started again.
pub fn bring_to_front(app: &AppHandle) {
    let Some(window) = app.get_webview_window(MAIN_WINDOW) else {
        return;
    };
    let result = window
        .unminimize()
        .and_then(|()| window.show())
        .and_then(|()| window.set_focus());
    if let Err(error) = result {
        log::error!("could not bring the main window to the front: {error}");
    }
}

fn initialization_script(theme: Theme, version: String) -> String {
    let state = serde_json::to_string(&InitialState { theme, version })
        .expect("the initial state always serialises");
    format!("window.__ELEVGENNEMGANG__ = Object.freeze({state});")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_initialization_script_hands_over_the_theme_and_the_version() {
        assert_eq!(
            initialization_script(Theme::Dark, "0.3.0".into()),
            r#"window.__ELEVGENNEMGANG__ = Object.freeze({"theme":"dark","version":"0.3.0"});"#
        );
    }
}
