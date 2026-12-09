//! A logger for tests that keeps every line, to check that no student data
//! reaches the log (ARCHITECTURE.md). The app's log plugin is not running in
//! tests, so this is the only logger.

use std::sync::{Mutex, Once, PoisonError};

/// Each line with the name of the thread that logged it. Tests run on
/// threads named after the test, so a test can pick out its own lines.
static LINES: Mutex<Vec<(String, String)>> = Mutex::new(Vec::new());

struct Capture;

impl log::Log for Capture {
    fn enabled(&self, _metadata: &log::Metadata<'_>) -> bool {
        true
    }

    fn log(&self, record: &log::Record<'_>) {
        let thread = std::thread::current().name().unwrap_or_default().to_owned();
        let line = format!("{} {}: {}", record.level(), record.target(), record.args());
        LINES
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .push((thread, line));
    }

    fn flush(&self) {}
}

/// Starts capturing, once for the whole test run.
pub fn capture() {
    static START: Once = Once::new();
    START.call_once(|| {
        log::set_logger(&Capture).expect("no other logger in tests");
        log::set_max_level(log::LevelFilter::Trace);
    });
}

/// The lines the current test has logged.
pub fn lines_from_this_test() -> Vec<String> {
    let this_thread = std::thread::current().name().unwrap_or_default().to_owned();
    LINES
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .iter()
        .filter(|(thread, _)| *thread == this_thread)
        .map(|(_, line)| line.clone())
        .collect()
}
