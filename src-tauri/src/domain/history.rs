//! A student's colour history (features/overview-and-history.md): which
//! of their entries a colour history strip shows, the period a colour
//! graph covers (features/colour-graph.md), and when a student has dropped
//! on a scale (features/trivsel-and-parathed.md). Each student's strip is
//! made of their own entries, so it has nothing to line up with another
//! student's (features/individual-reviews.md).

use chrono::{Months, NaiveDate};
use serde::Serialize;

use crate::domain::reviews::{ByScale, Colour, Colours};

/// The overview and the review screen show each student's colours in this
/// many of their most recent entries (FR-021).
pub const RECENT_ENTRIES: usize = 6;

/// The places of a strip on the overview and the review screen, for a
/// student whose entries, oldest first, are `entries`: their most recent
/// entries, newest last, after blank places when they have fewer, so the
/// newest colours line up across students.
pub fn recent_places<T: Clone>(entries: &[T]) -> Vec<Option<T>> {
    places(entries, RECENT_ENTRIES)
}

/// The places of the review screen's strip before the entry in the editor,
/// whose swatch the interface adds as its colours are chosen: one place
/// fewer than `recent_places`.
pub fn recent_places_before_editor<T: Clone>(entries: &[T]) -> Vec<Option<T>> {
    places(entries, RECENT_ENTRIES - 1)
}

fn places<T: Clone>(entries: &[T], places: usize) -> Vec<Option<T>> {
    let shown = &entries[entries.len().saturating_sub(places)..];
    std::iter::repeat_n(None, places - shown.len())
        .chain(shown.iter().cloned().map(Some))
        .collect()
}

/// The days a colour graph's time axis covers, both included. The core
/// sends it with the entries in it, because the interface never makes up
/// today's date.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub struct Period {
    pub start: NaiveDate,
    pub end: NaiveDate,
}

impl Period {
    /// The overview's and the review screen's period (FR-021): the same day
    /// a year before `today`, up to today, the same for every student. On
    /// 29 February it starts on 28 February a year before.
    pub fn last_year(today: NaiveDate) -> Self {
        Self {
            start: year_before(today),
            end: today,
        }
    }

    /// Whether an entry dated `date` is shown in the period.
    pub fn contains(&self, date: NaiveDate) -> bool {
        (self.start..=self.end).contains(&date)
    }
}

/// The same day a year before `date`, or the month's last day where it has
/// no such day.
fn year_before(date: NaiveDate) -> NaiveDate {
    date.checked_sub_months(Months::new(12))
        .unwrap_or(NaiveDate::MIN)
}

/// A student's colour got worse (FR-022), for example from green to yellow.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ColourDrop {
    pub from: Colour,
    pub to: Colour,
}

/// Whether a student whose colours, oldest first, are `colours` has dropped:
/// their most recent colour is worse than the colour before it. Entries
/// without a colour are skipped, so a drop stays until a later colour
/// replaces it, even when the colours compared lie before the entries a
/// strip shows.
pub fn colour_drop(colours: impl IntoIterator<Item = Option<Colour>>) -> Option<ColourDrop> {
    let (before, latest) = colours
        .into_iter()
        .flatten()
        .fold((None, None), |(_, latest), colour| (latest, Some(colour)));
    let (from, to) = (before?, latest?);
    (rank(to) < rank(from)).then_some(ColourDrop { from, to })
}

/// Whether a student whose colours, oldest first, are `colours` has dropped
/// on each scale, each scale on its own: a drop on one never shows on the
/// other.
pub fn colour_drops(colours: &[Colours]) -> ByScale<Option<ColourDrop>> {
    ByScale::each(|scale| colour_drop(colours.iter().map(|each| *each.get(scale))))
}

/// Green is better than yellow, and yellow is better than red.
const fn rank(colour: Colour) -> u8 {
    match colour {
        Colour::Red => 0,
        Colour::Yellow => 1,
        Colour::Green => 2,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use Colour::{Green, Red, Yellow};

    fn drop_of(colours: &[Option<Colour>]) -> Option<ColourDrop> {
        colour_drop(colours.iter().copied())
    }

    #[test]
    fn a_worse_colour_than_the_one_before_is_a_drop() {
        assert_eq!(
            drop_of(&[Some(Green), Some(Yellow)]),
            Some(ColourDrop {
                from: Green,
                to: Yellow,
            })
        );
        assert_eq!(
            drop_of(&[Some(Yellow), Some(Red)]),
            Some(ColourDrop {
                from: Yellow,
                to: Red,
            })
        );
        assert_eq!(
            drop_of(&[Some(Green), Some(Red)]),
            Some(ColourDrop {
                from: Green,
                to: Red,
            })
        );
    }

    #[test]
    fn the_same_or_a_better_colour_is_no_drop() {
        assert_eq!(drop_of(&[Some(Yellow), Some(Yellow)]), None);
        assert_eq!(drop_of(&[Some(Red), Some(Yellow)]), None);
        assert_eq!(drop_of(&[Some(Yellow), Some(Green)]), None);
    }

    #[test]
    fn only_the_two_most_recent_colours_count() {
        assert_eq!(drop_of(&[Some(Green), Some(Red), Some(Yellow)]), None);
        assert_eq!(
            drop_of(&[Some(Red), Some(Green), Some(Yellow)]),
            Some(ColourDrop {
                from: Green,
                to: Yellow,
            })
        );
    }

    #[test]
    fn fewer_than_two_colours_is_no_drop() {
        assert_eq!(drop_of(&[]), None);
        assert_eq!(drop_of(&[Some(Red)]), None);
        assert_eq!(drop_of(&[None, Some(Red), None]), None);
    }

    #[test]
    fn an_entry_without_a_colour_is_skipped() {
        let dropped = Some(ColourDrop {
            from: Green,
            to: Red,
        });
        assert_eq!(drop_of(&[Some(Green), Some(Red), None]), dropped);
        assert_eq!(drop_of(&[Some(Green), None, None, Some(Red)]), dropped);
    }

    #[test]
    fn each_scale_drops_on_its_own() {
        let colours = |wellbeing, readiness| ByScale {
            wellbeing,
            readiness,
        };
        let drops = colour_drops(&[
            colours(Some(Green), Some(Yellow)),
            colours(Some(Green), None),
            colours(None, Some(Red)),
        ]);

        assert_eq!(drops.wellbeing, None);
        assert_eq!(
            drops.readiness,
            Some(ColourDrop {
                from: Yellow,
                to: Red,
            })
        );
        assert_eq!(colour_drops(&[]), ByScale::default());
    }

    #[test]
    fn a_strip_shows_the_six_most_recent_entries_newest_last() {
        let entries: Vec<u32> = (1..=8).collect();

        assert_eq!(
            recent_places(&entries),
            [Some(3), Some(4), Some(5), Some(6), Some(7), Some(8)]
        );
    }

    #[test]
    fn a_strip_starts_with_blank_places_for_a_student_with_fewer_entries() {
        assert_eq!(
            recent_places(&[1, 2]),
            [None, None, None, None, Some(1), Some(2)]
        );
        assert_eq!(recent_places::<u32>(&[]), [None; 6]);
    }

    #[test]
    fn the_review_screen_leaves_the_last_place_to_the_editor() {
        let entries: Vec<u32> = (1..=8).collect();

        assert_eq!(
            recent_places_before_editor(&entries),
            [Some(4), Some(5), Some(6), Some(7), Some(8)]
        );
        assert_eq!(
            recent_places_before_editor(&[1]),
            [None, None, None, None, Some(1)]
        );
        assert_eq!(recent_places_before_editor::<u32>(&[]), [None; 5]);
    }

    fn day(year: i32, month: u32, day: u32) -> NaiveDate {
        NaiveDate::from_ymd_opt(year, month, day).unwrap()
    }

    #[test]
    fn the_last_year_runs_from_the_same_day_a_year_before_up_to_today() {
        assert_eq!(
            Period::last_year(day(2026, 12, 21)),
            Period {
                start: day(2025, 12, 21),
                end: day(2026, 12, 21),
            }
        );
    }

    #[test]
    fn a_day_a_year_before_today_and_today_are_in_the_last_year() {
        let period = Period::last_year(day(2026, 12, 21));

        assert!(period.contains(day(2025, 12, 21)), "a year before today");
        assert!(period.contains(day(2026, 12, 21)), "today");
        assert!(
            !period.contains(day(2025, 12, 20)),
            "a day before the start"
        );
        assert!(!period.contains(day(2026, 12, 22)), "after today");
    }

    #[test]
    fn on_29_february_the_last_year_starts_on_28_february_a_year_before() {
        assert_eq!(Period::last_year(day(2028, 2, 29)).start, day(2027, 2, 28));
    }

    #[test]
    fn a_period_reaches_the_interface_as_its_first_and_last_day() {
        assert_eq!(
            serde_json::to_value(Period::last_year(day(2026, 12, 21))).unwrap(),
            serde_json::json!({ "start": "2025-12-21", "end": "2026-12-21" })
        );
    }

    #[test]
    fn a_drop_reaches_the_interface_by_its_colours() {
        let dropped = ColourDrop {
            from: Green,
            to: Yellow,
        };
        assert_eq!(
            serde_json::to_value(dropped).unwrap(),
            serde_json::json!({ "from": "green", "to": "yellow" })
        );
    }
}
