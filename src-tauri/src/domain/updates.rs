//! The rule for when a new version may be installed
//! (features/auto-update.md).

use chrono::NaiveDate;
use serde::{Deserialize, Serialize};

/// The last time this computer tried to install a new version.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateAttempt {
    pub version: String,
    pub on: NaiveDate,
}

/// Whether `version` may be installed today: unless this computer already
/// tried it today. An installation that fails leaves the app closed, so
/// trying at every start would keep the staff out of the app.
pub fn may_install(version: &str, last: Option<&UpdateAttempt>, today: NaiveDate) -> bool {
    last.is_none_or(|last| last.version != version || last.on != today)
}

#[cfg(test)]
mod tests {
    use super::*;

    const TODAY: NaiveDate = NaiveDate::from_ymd_opt(2026, 12, 23).unwrap();

    fn tried(version: &str, on: NaiveDate) -> UpdateAttempt {
        UpdateAttempt {
            version: version.into(),
            on,
        }
    }

    #[test]
    fn a_version_that_was_never_tried_may_be_installed() {
        assert!(may_install("0.4.0", None, TODAY));
    }

    #[test]
    fn a_version_tried_today_waits_until_another_day() {
        let attempt = tried("0.4.0", TODAY);

        assert!(!may_install("0.4.0", Some(&attempt), TODAY));
        assert!(may_install(
            "0.4.0",
            Some(&attempt),
            TODAY.succ_opt().unwrap()
        ));
    }

    #[test]
    fn another_version_may_be_installed_the_same_day() {
        assert!(may_install("0.4.1", Some(&tried("0.4.0", TODAY)), TODAY));
    }
}
