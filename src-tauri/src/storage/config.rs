//! The app configuration file: the path of the last opened database file,
//! the theme and the backup folders. It never holds student data.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Deserializer, Serialize};

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Theme {
    #[default]
    Light,
    Dark,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct AppConfig {
    pub database_path: Option<PathBuf>,
    #[serde(deserialize_with = "theme_or_default")]
    pub theme: Theme,
    /// Every backup folder the app has written to, also next to files used
    /// before, so deleting a student clears them all (features/gdpr.md).
    pub backup_folders: Vec<PathBuf>,
}

/// An unknown theme, for example one written by a newer version, gives the
/// default instead of failing the whole file, so the remembered path stays.
fn theme_or_default<'de, D: Deserializer<'de>>(deserializer: D) -> Result<Theme, D::Error> {
    let value = serde_json::Value::deserialize(deserializer)?;
    Ok(serde_json::from_value(value).unwrap_or_default())
}

/// The configuration file in the app config directory of the current user.
#[derive(Debug)]
pub struct ConfigFile {
    path: PathBuf,
}

impl ConfigFile {
    pub fn in_dir(dir: &Path) -> Self {
        Self {
            path: dir.join("config.json"),
        }
    }

    /// Reads the configuration. A missing or unreadable file gives the
    /// defaults, so the app starts as on first start.
    pub fn load(&self) -> AppConfig {
        let text = match fs::read_to_string(&self.path) {
            Ok(text) => text,
            Err(error) if error.kind() == io::ErrorKind::NotFound => return AppConfig::default(),
            Err(error) => {
                log::warn!("could not read the app configuration: {:?}", error.kind());
                return AppConfig::default();
            }
        };
        serde_json::from_str(&text).unwrap_or_else(|_| {
            log::warn!("the app configuration is not valid and was ignored");
            AppConfig::default()
        })
    }

    /// Writes the configuration to a temporary file and renames it over the
    /// old one, so the file is always either the old or the new version.
    pub fn save(&self, config: &AppConfig) -> io::Result<()> {
        if let Some(dir) = self.path.parent() {
            fs::create_dir_all(dir)?;
        }
        let temporary = self.path.with_extension("json.tmp");
        let mut file = fs::File::create(&temporary)?;
        serde_json::to_writer_pretty(&mut file, config)?;
        file.sync_all()?;
        drop(file);
        fs::rename(&temporary, &self.path)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn config_in_temp_dir() -> (tempfile::TempDir, ConfigFile) {
        let dir = tempfile::tempdir().unwrap();
        let file = ConfigFile::in_dir(&dir.path().join("dk.aspit.elevgennemgang"));
        (dir, file)
    }

    #[test]
    fn a_missing_file_gives_the_defaults() {
        let (_dir, file) = config_in_temp_dir();

        assert_eq!(file.load(), AppConfig::default());
        assert_eq!(file.load().theme, Theme::Light);
    }

    #[test]
    fn an_unreadable_file_gives_the_defaults() {
        let (dir, file) = config_in_temp_dir();
        fs::create_dir_all(file.path.parent().unwrap()).unwrap();
        fs::write(&file.path, "{ not json").unwrap();

        assert_eq!(file.load(), AppConfig::default());
        drop(dir);
    }

    #[test]
    fn an_unknown_theme_still_keeps_the_remembered_file() {
        let (_dir, file) = config_in_temp_dir();
        fs::create_dir_all(file.path.parent().unwrap()).unwrap();
        fs::write(
            &file.path,
            r#"{ "databasePath": "C:\\Data\\elevgennemgang.sqlite", "theme": "system" }"#,
        )
        .unwrap();

        let config = file.load();

        assert_eq!(
            config.database_path,
            Some(PathBuf::from("C:\\Data\\elevgennemgang.sqlite"))
        );
        assert_eq!(config.theme, Theme::Light);
    }

    #[test]
    fn saves_and_loads_the_path_and_theme() {
        let (_dir, file) = config_in_temp_dir();
        let config = AppConfig {
            database_path: Some(PathBuf::from(
                "C:\\Data\\Gennemgange på Sønderjylland\\elever æøå.sqlite",
            )),
            theme: Theme::Dark,
            backup_folders: vec![PathBuf::from(
                "C:\\Data\\Gennemgange på Sønderjylland\\elever æøå-sikkerhedskopier",
            )],
        };

        file.save(&config).unwrap();

        assert_eq!(file.load(), config);
    }

    #[test]
    fn a_file_from_before_backups_has_no_backup_folders() {
        let (_dir, file) = config_in_temp_dir();
        fs::create_dir_all(file.path.parent().unwrap()).unwrap();
        fs::write(
            &file.path,
            r#"{ "databasePath": "C:\\Data\\elevgennemgang.sqlite", "theme": "dark" }"#,
        )
        .unwrap();

        let config = file.load();

        assert_eq!(config.theme, Theme::Dark);
        assert!(config.backup_folders.is_empty());
    }

    #[test]
    fn saving_leaves_only_the_configuration_file() {
        let (_dir, file) = config_in_temp_dir();

        file.save(&AppConfig::default()).unwrap();
        file.save(&AppConfig {
            theme: Theme::Dark,
            ..AppConfig::default()
        })
        .unwrap();

        let names: Vec<_> = fs::read_dir(file.path.parent().unwrap())
            .unwrap()
            .map(|entry| entry.unwrap().file_name())
            .collect();
        assert_eq!(names, ["config.json"]);
        assert_eq!(file.load().theme, Theme::Dark);
    }
}
