//! The rules for staff (features/staff.md): their names and initials.

use serde::Serialize;

use crate::domain::students::{self, NameProblem};

/// The fewest letters initials can have.
pub const MIN_INITIALS: usize = 2;

/// The most letters initials can have.
pub const MAX_INITIALS: usize = 4;

/// The largest picture file a photo can be made from, in megabytes.
pub const MAX_PICTURE_MEGABYTES: u64 = 20;

/// The longest side of a stored photo, in pixels: it is only ever shown
/// small, as an avatar.
pub const PHOTO_SIDE: u32 = 128;

/// Why initials cannot be saved.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum InitialsProblem {
    Missing,
    /// Not 2 to 4 letters of the Danish alphabet.
    Invalid,
}

/// A staff member's name is kept as a student's is: as typed, without
/// leading and trailing spaces, 1 to 100 characters.
pub fn clean_name(typed: &str) -> Result<&str, NameProblem> {
    students::clean_name(typed)
}

/// The initials as they are stored: without leading and trailing spaces,
/// in capitals. They must be 2 to 4 letters of the Danish alphabet, æ, ø
/// and å included, with no digits, spaces or other characters.
pub fn clean_initials(typed: &str) -> Result<String, InitialsProblem> {
    let initials = typed.trim().to_uppercase();
    let letters = initials.chars().count();
    if initials.is_empty() {
        Err(InitialsProblem::Missing)
    } else if (MIN_INITIALS..=MAX_INITIALS).contains(&letters)
        && initials.chars().all(is_danish_capital)
    {
        Ok(initials)
    } else {
        Err(InitialsProblem::Invalid)
    }
}

/// Whether two staff members have the same initials, ignoring upper and
/// lower case. No two staff members may, because the initials tell them
/// apart.
pub fn same_initials(a: &str, b: &str) -> bool {
    a.to_uppercase() == b.to_uppercase()
}

/// The staff chosen for something, such as Fokus on a student: each staff
/// member once, in the order of their IDs.
pub fn each_once(staff_ids: &[i64]) -> Vec<i64> {
    let mut chosen = staff_ids.to_vec();
    chosen.sort_unstable();
    chosen.dedup();
    chosen
}

const fn is_danish_capital(letter: char) -> bool {
    matches!(letter, 'A'..='Z' | 'Æ' | 'Ø' | 'Å')
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stores_initials_in_capitals_without_surrounding_spaces() {
        assert_eq!(clean_initials(" kasø "), Ok("KASØ".into()));
        assert_eq!(clean_initials("Bb"), Ok("BB".into()));
        assert_eq!(clean_initials("æøå"), Ok("ÆØÅ".into()));
    }

    #[test]
    fn initials_are_two_to_four_letters() {
        assert_eq!(clean_initials("K"), Err(InitialsProblem::Invalid));
        assert_eq!(clean_initials("KA"), Ok("KA".into()));
        assert_eq!(clean_initials("KASØ"), Ok("KASØ".into()));
        assert_eq!(clean_initials("KASØR"), Err(InitialsProblem::Invalid));
    }

    #[test]
    fn initials_have_only_letters_of_the_danish_alphabet() {
        for typed in ["KA1", "K S", "K-S", "K.S.", "KÜ", "ΑΒ"] {
            assert_eq!(
                clean_initials(typed),
                Err(InitialsProblem::Invalid),
                "{typed}"
            );
        }
    }

    #[test]
    fn missing_initials_are_named_as_missing() {
        assert_eq!(clean_initials(""), Err(InitialsProblem::Missing));
        assert_eq!(clean_initials("   "), Err(InitialsProblem::Missing));
    }

    #[test]
    fn initials_are_the_same_whatever_the_case() {
        assert!(same_initials("KASØ", "kasø"));
        assert!(!same_initials("KASØ", "KASO"));
    }

    #[test]
    fn chosen_staff_are_each_counted_once() {
        assert_eq!(each_once(&[3, 1, 3, 2, 1]), [1, 2, 3]);
        assert!(each_once(&[]).is_empty());
    }

    #[test]
    fn a_staff_members_name_follows_the_rule_of_a_students_name() {
        assert_eq!(clean_name("  Karen Søgaard "), Ok("Karen Søgaard"));
        assert_eq!(clean_name(" "), Err(NameProblem::Missing));
        assert_eq!(clean_name(&"ø".repeat(101)), Err(NameProblem::TooLong));
    }
}
