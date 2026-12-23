//! Use cases the commands call. Each service works on `AppState` and can be
//! tested without starting Tauri.

pub mod action_points;
pub mod backup;
mod colour_history;
pub mod database_file;
#[cfg(test)]
mod example_file;
pub mod gdpr;
pub mod history;
pub mod overview;
#[cfg(test)]
mod release_checks;
pub mod reviews;
pub mod settings;
pub mod staff;
pub mod students;
#[cfg(test)]
pub mod test_support;
pub mod updates;
