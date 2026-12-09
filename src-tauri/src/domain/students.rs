//! The rules for students: their names, and which students are current.

use chrono::NaiveDate;
use serde::Serialize;

/// The longest name, counted in characters after trimming.
pub const MAX_NAME_CHARS: usize = 100;

/// Why a name cannot be saved.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum NameProblem {
    Missing,
    TooLong,
}

/// The name as it is stored: as typed, without leading and trailing spaces.
pub fn clean_name(typed: &str) -> Result<&str, NameProblem> {
    let name = typed.trim();
    if name.is_empty() {
        Err(NameProblem::Missing)
    } else if name.chars().count() > MAX_NAME_CHARS {
        Err(NameProblem::TooLong)
    } else {
        Ok(name)
    }
}

/// Whether two names are the same, ignoring upper and lower case, also for
/// æ, ø and å.
pub fn same_name(a: &str, b: &str) -> bool {
    a.to_lowercase() == b.to_lowercase()
}

/// A student is current until they are moved to the former students: they
/// are listed by semester and, from milestone 3, take part in new reviews.
pub const fn is_current(archived_on: Option<NaiveDate>) -> bool {
    archived_on.is_none()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_the_name_as_typed_without_surrounding_spaces() {
        assert_eq!(
            clean_name("  Søren O'Neill-Åberg \t"),
            Ok("Søren O'Neill-Åberg")
        );
    }

    #[test]
    fn refuses_an_empty_name() {
        assert_eq!(clean_name(""), Err(NameProblem::Missing));
        assert_eq!(clean_name("   "), Err(NameProblem::Missing));
    }

    #[test]
    fn allows_100_characters_and_refuses_more() {
        // Each "æ" is two bytes, so this checks characters, not bytes.
        let longest = "æ".repeat(MAX_NAME_CHARS);
        assert_eq!(clean_name(&longest), Ok(longest.as_str()));
        assert_eq!(
            clean_name(&"æ".repeat(MAX_NAME_CHARS + 1)),
            Err(NameProblem::TooLong)
        );
        assert_eq!(clean_name(&format!("  {longest}  ")), Ok(longest.as_str()));
    }

    #[test]
    fn names_are_the_same_whatever_the_case() {
        assert!(same_name("Ærø Østergård", "ærø østergård"));
        assert!(same_name("MADS HANSEN", "Mads Hansen"));
        assert!(!same_name("Mads Hansen", "Mads Hansen-Bø"));
    }

    #[test]
    fn a_student_is_current_until_moved_to_the_former_students() {
        assert!(is_current(None));
        assert!(!is_current(NaiveDate::from_ymd_opt(2026, 12, 9)));
    }
}
