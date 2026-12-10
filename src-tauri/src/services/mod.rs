//! Use cases the commands call. Each service works on `AppState` and can be
//! tested without starting Tauri.

pub mod action_points;
pub mod backup;
pub mod database_file;
pub mod gdpr;
pub mod history;
pub mod overview;
pub mod reviews;
pub mod settings;
mod strips;
pub mod students;
#[cfg(test)]
pub mod test_support;
