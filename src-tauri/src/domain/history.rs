//! A student's colour history (features/overview-and-history.md): which
//! reviews a colour history strip shows, and when a student has dropped on
//! a scale (features/trivsel-and-parathed.md).

use serde::Serialize;

use crate::domain::reviews::{ByScale, Colour, Colours};

/// The overview and the review screen show each student's colours in this
/// many of the most recent reviews (FR-021).
pub const RECENT_REVIEWS: usize = 6;

/// The most recent of `reviews`, which are oldest first: the reviews a
/// strip shows.
pub fn most_recent<T>(reviews: &[T]) -> &[T] {
    &reviews[reviews.len().saturating_sub(RECENT_REVIEWS)..]
}

/// The reviews the review screen's strip shows before its latest review:
/// the most recent of `reviews`, oldest first, without the latest, whose
/// colour the interface adds as it is typed.
pub fn most_recent_before_latest<T>(reviews: &[T]) -> &[T] {
    most_recent(reviews)
        .split_last()
        .map_or(&[], |(_latest, earlier)| earlier)
}

/// A student's colour got worse (FR-022), for example from green to yellow.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ColourDrop {
    pub from: Colour,
    pub to: Colour,
}

/// Whether a student whose colours, oldest first, are `colours` has dropped:
/// their most recent colour is worse than the colour before it. Reviews
/// without a colour are skipped, so a drop stays until a later colour
/// replaces it, even when the colours compared lie before the reviews a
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
    fn a_review_without_a_colour_is_skipped() {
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
    fn the_review_screen_strip_leaves_out_the_latest_review() {
        let reviews: Vec<u32> = (1..=8).collect();
        assert_eq!(most_recent_before_latest(&reviews), [3, 4, 5, 6, 7]);
        assert!(most_recent_before_latest(&[1]).is_empty());
        assert!(most_recent_before_latest::<u32>(&[]).is_empty());
    }

    #[test]
    fn a_strip_shows_the_six_most_recent_reviews() {
        let reviews: Vec<u32> = (1..=8).collect();

        assert_eq!(most_recent(&reviews), [3, 4, 5, 6, 7, 8]);
        assert_eq!(most_recent(&reviews[..2]), [1, 2]);
        assert!(most_recent::<u32>(&[]).is_empty());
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
