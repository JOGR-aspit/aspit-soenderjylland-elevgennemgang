//! Business rules as pure functions: no database, no Tauri, no clock. The
//! services pass in the data and the date (ARCHITECTURE.md).

pub mod history;
pub mod reviews;
pub mod semester;
pub mod staff;
pub mod students;
pub mod updates;
