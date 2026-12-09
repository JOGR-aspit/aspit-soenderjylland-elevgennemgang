//! Persistence: the database file, its migrations and the app configuration file.

pub mod config;
pub mod database;
pub mod migrations;
pub mod reviews;
mod sqlite_errors;
pub mod students;

#[cfg(test)]
pub mod test_support {
    use rusqlite::Connection;

    pub fn schema_version(conn: &Connection) -> i64 {
        crate::storage::migrations::schema_version(conn).unwrap()
    }

    pub fn table_exists(conn: &Connection, name: &str) -> bool {
        conn.query_row(
            "SELECT count(*) FROM sqlite_schema WHERE type = 'table' AND name = ?1",
            [name],
            |row| row.get::<_, i64>(0),
        )
        .unwrap()
            == 1
    }
}
