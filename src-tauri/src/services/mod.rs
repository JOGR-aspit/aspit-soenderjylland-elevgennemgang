//! Use cases the commands call. Each service works on `AppState` and can be
//! tested without starting Tauri.

pub mod database_file;
pub mod reviews;
pub mod settings;
pub mod students;
#[cfg(test)]
pub mod test_support;
