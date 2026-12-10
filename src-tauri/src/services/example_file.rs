//! Made-up students and reviews: 50 students and 30 reviews, the amount of
//! data NFR-01 is timed with.

use chrono::NaiveDate;

use crate::domain::reviews::{Colour, Entry};
use crate::domain::semester::{StartTerm, Term};
use crate::services::reviews::StartOutcome;
use crate::services::students::StudentInput;
use crate::services::test_support::{NOW, date, entry};
use crate::services::{reviews, students};
use crate::state::AppState;

/// Adds the 50 students and holds the 30 reviews in the open file, which
/// must be new.
pub fn write(state: &AppState) {
    for (number, name) in student_names().into_iter().enumerate() {
        let start = START_YEARS[number % START_YEARS.len()];
        let input = StudentInput {
            name,
            start: StartTerm::new(start.0, start.1).unwrap(),
        };
        students::add(state, &input, true, NOW).unwrap();
    }
    for (number, held_on) in review_dates().into_iter().enumerate() {
        let StartOutcome::Started { page } = reviews::start(state, held_on, NOW).unwrap() else {
            panic!("the review on {held_on} did not start");
        };
        let review = page.latest.unwrap().review;
        for student in &review.students {
            if let Some(typed) = made_up_entry(number, student.id) {
                reviews::save_entry(state, review.id, student.id, typed, NOW).unwrap();
            }
        }
    }
}

/// Every half year from January 2022: the first students have taken part in
/// all 30 reviews, the last only in the three since August 2026.
const START_YEARS: [(Term, i32); 10] = [
    (Term::January, 2022),
    (Term::August, 2022),
    (Term::January, 2023),
    (Term::August, 2023),
    (Term::January, 2024),
    (Term::August, 2024),
    (Term::January, 2025),
    (Term::August, 2025),
    (Term::January, 2026),
    (Term::August, 2026),
];

/// 50 made-up names, some starting with Æ, Ø and Å, all different.
fn student_names() -> Vec<String> {
    const FIRST: [&str; 25] = [
        "Anders", "Bo", "Camilla", "Dorthe", "Emil", "Freja", "Gustav", "Helle", "Ida", "Jakob",
        "Karen", "Lars", "Mette", "Niels", "Olivia", "Peter", "Rasmus", "Sofie", "Thomas", "Ulla",
        "Viktor", "Ægir", "Øjvind", "Åse", "Åge",
    ];
    const LAST: [&str; 13] = [
        "Andersen",
        "Bøgh",
        "Christensen",
        "Dæhnfeldt",
        "Frølich",
        "Hansen",
        "Jensen",
        "Kjær",
        "Lærkesen",
        "Mølgaard",
        "Nielsen",
        "Søgaard",
        "Ågaard",
    ];
    (0..50)
        .map(|number| format!("{} {}", FIRST[number % 25], LAST[number * 7 % 13]))
        .collect()
}

/// Three reviews a semester from February 2022 to the day before `TODAY`.
fn review_dates() -> Vec<NaiveDate> {
    (2022..=2026)
        .flat_map(|year| {
            [(2, 10), (4, 7), (6, 2), (9, 8), (10, 27), (12, 8)]
                .map(|(month, day)| date(year, month, day))
        })
        .collect()
}

/// A varied entry, the same every run: mostly green, some yellow and red,
/// a few with no colour, and a few students left without an entry.
fn made_up_entry(review: usize, student: i64) -> Option<Entry> {
    const SUMMARIES: [&str; 6] = [
        "Trives på holdet og møder stabilt.",
        "God uge med projektet. Har hjulpet de nye elever i gang.",
        "Sover dårligt og kommer ofte for sent. Virker træt i undervisningen.",
        "Har svært ved gruppearbejdet, men er glad for de faglige opgaver.",
        "Fravær de sidste to uger. Mor er kontaktet.",
        "Arbejder koncentreret og har fået en praktikplads i foråret.",
    ];
    const ACTION_POINTS: [&str; 4] = [
        "Ring til forældre om fremmøde",
        "Aftal samtale med mentor",
        "Følg op på praktik",
        "Tjek ind efter frokost hver dag",
    ];
    let seed = (review * 31 + usize::try_from(student).unwrap() * 17) % 100;
    let colour = match seed {
        0..4 => return None,
        4..60 => Some(Colour::Green),
        60..82 => Some(Colour::Yellow),
        82..95 => Some(Colour::Red),
        _ => None,
    };
    let points: &[&str] = if seed.is_multiple_of(3) {
        &ACTION_POINTS[seed % 4..seed % 4 + 1]
    } else {
        &[]
    };
    Some(entry(colour, SUMMARIES[seed % 6], points))
}
