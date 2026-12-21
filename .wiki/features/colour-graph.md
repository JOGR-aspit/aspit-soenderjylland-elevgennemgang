# Feature: Colour Graph

## Open Questions

None.

## 1. Executive Summary

**High-Level Goal:** Replace the colour history strip on the overview, the review screen and a history with a graph on a time axis. Staff then see when each vurdering was, how long a colour lasted and how long ago the latest was, and they no longer have to guess which end of a row of dots is the newest.

**Context:** The strip from [overview-and-history](overview-and-history.md) shows a student's most recent vurderinger as evenly spaced dots, oldest left, with no dates. In use, staff were unsure which way to read it, and it hides time: since [individual-reviews](individual-reviews.md), 6 vurderinger can span a year for one student and two months for another, and a student who has had no vurdering since the summer looks as current as everyone else. The graph shows each vurdering at its date. Its height and its colour both give the colour on one scale, Trivsel or Parathed ([trivsel-and-parathed](trivsel-and-parathed.md)). A step line holds each colour until the next vurdering, and a dotted line runs from the latest vurdering to today. The overview and the review screen show the last 12 months, the same period for every student, so the overview's header can finally show months. A history shows every vurdering. The feature reads the same entries as the strip did and stores nothing. The drop marker, the overview's scale toggle and the date of the latest vurdering stay as they are.

**Non-Goals:**

- Changing where a single colour is shown: the two swatches in the review screen's student list, the stored vurdering, the Handlinger list and the colour picker keep their status swatches, because they show one vurdering, not a history.
- Changing the drop rule (FR-022), the "Faldet" marker or the toggle between Trivsel and Parathed (FR-026).
- Letting the user choose the period, zoom or scroll the graph. A history shows the whole period, and the other screens show 12 months.
- Showing both scales in one overview row.
- Changing the PDF of a history, which gives each colour as text ([gdpr](gdpr.md)).

**Requirements Covered:** FR-020, FR-021, UC-03, UC-04.

## 2. Information Architecture (The "Memory Bank")

### User Inputs

- **Choosing a point in a history graph:** a click, or Enter or Space on a focused point. It moves to that vurdering, as choosing a swatch in the strip did.
- **Hovering a point:** shows its tooltip, as a swatch's title did in the strip. Focusing a point in a history gives screen readers the same text as its name.
- **The colours chosen in the editor** on the review screen ([review](review.md)), which move the editor's point as they are chosen.

### Displayed Data

- **The period of a graph:** the first and the last day of its time axis, decided by the core and sent with the data.
  - On the overview and the review screen: the same day a year before today, up to today, both days included.
  - In a history: from the student's first vurdering, or from a year before the period's end if that is earlier, up to its end. The end is today for a current student, and their archive date for a former student, or the date of their latest vurdering if that is later. For a current student, only a computer whose clock was ahead can have saved a vurdering after today.
- **A point for each vurdering in the period,** on one scale, placed at its date:
  - with a colour on the scale: a filled status swatch in that colour, on the top lane for Grøn, the middle lane for Gul and the bottom lane for Rød;
  - without a colour on the scale: the empty swatch, placed on the line (see [Drawing a graph](#drawing-a-graph)).
- **The step line:** joins the points in date order, level from each point until the date of the next, then straight up or down to the next point's lane.
- **The dotted line:** from the latest point, at its height, to the period's end.
- **The axis:** labels for months under or above the graph, and the end of the period: "i dag", or for a former student their archive date in the short format (02-11-2026).
- **Overview:** one graph per student, on the scale chosen, in a single column where the 6 swatch columns were. The axis labels sit in the header row above it and stay in view while the rows scroll. "Seneste vurdering" and the drop marker stay after it.
- **Review screen:** a Trivsel graph above a Parathed graph, sharing one axis under them, in the left column where the strips were, with "Se historik" under the axis. With the editor open, the vurdering in the editor is a point at its date, in the colours being chosen.
- **History:** a Trivsel graph above a Parathed graph with one axis under them, in the header where the strips were. Each point is a button that leads to its vurdering.

### Persistent Data

None. The graphs are drawn from the entries that [review](review.md) and [individual-reviews](individual-reviews.md) store.

- **The system must NOT persist** a graph's period or its points. They are worked out from the entries and today's date each time a screen is read, so they can never disagree with the entries.

## 3. The User Journey (Step-by-Step)

### Choose who needs extra time

1. **Entry Point:** The user selects "Overblik" in the header before a meeting.
2. **System Response:** The overview shows every active student's graph of the last 12 months on Trivsel, with the months above the column and "i dag" at its right end.
3. **Action:** The staff read the graphs: who dropped recently, who has been on the bottom lane for months, whose dotted line is long because they have had no vurdering for a while.
4. **Action:** The user points at a point.
5. **System Response:** Its tooltip gives the scale, the colour and the date.
6. **Action:** The user switches the toggle to Parathed.
7. **System Response:** Every graph shows Parathed without reading anything.
8. **Success State:** The staff agree which students to spend extra time on.

### Record a vurdering

1. **Entry Point:** The user opens a student on Gennemgang.
2. **System Response:** The left column shows the student's Trivsel and Parathed graphs of the last 12 months, each ending in a dotted line to "i dag".
3. **Action:** The user presses Alt+N.
4. **System Response:** An empty swatch appears at "i dag" on each graph, on the line, and the dotted lines now end at it.
5. **Action:** The user chooses Gul for Trivsel with Alt+2.
6. **System Response:** The Trivsel point at "i dag" fills with yellow and moves to the middle lane, and the step line follows it.
7. **Success State:** The graphs show the new vurdering next to the earlier ones while the staff discuss the student.

### Find a vurdering in a history

1. **Entry Point:** The user opens a student's history from the overview, the review screen or Elever.
2. **System Response:** The history shows the student's Trivsel and Parathed graphs of every vurdering, then the entries, newest first.
3. **Action:** The user clicks a point on the bottom lane, or tabs to it and presses Enter.
4. **System Response:** The entries scroll to that vurdering, and focus moves to it.
5. **Success State:** The user reads what was written when the student was red.

## 4. Logical Constraints (The "Rules of the Road")

### Colour order

- **IF** a vurdering has a colour on the scale, **THEN** its point's height gives the colour: Grøn on the top lane, Gul in the middle, Rød at the bottom, so a better colour is higher. The order is the one [overview-and-history](overview-and-history.md#colour-order) defines.

### The period (FR-020, FR-021)

The period is a rule in the Rust domain module ([ARCHITECTURE.md](../ARCHITECTURE.md#2-rules)), and the core sends it with the data, because the interface never makes up today's date.

- **IF** a screen is the overview or the review screen, **THEN** its period runs from the same day a year before today to today, and the graphs show the vurderinger dated in it.
- **IF** today is 29 February, **THEN** the period starts on 28 February a year before.
- **IF** a screen is a history, **THEN** its period starts at the student's first vurdering, or a year before the period's end if that is earlier, so a history shows at least the 12 months the other screens show. It ends today for a current student and at their archive date for a former student, or at their latest vurdering if that is later. Every vurdering of the student is in it.
- **IF** the review screen is open past midnight, **THEN** its period stays the one for the date the page was read on, as the page's date does ([ARCHITECTURE.md](../ARCHITECTURE.md#1-system-shape), The date).

### Drawing a graph

- **IF** two points have different dates, **THEN** the later one is further right, at a distance proportional to the days between them, on the same scale for every graph of the screen.
- **IF** a vurdering has no colour on the scale, **THEN** its point is the empty swatch on the line at its date, the line stays at the colour before it, and the next coloured point continues from there, as the drop rule skips such a vurdering (FR-022).
- **IF** a vurdering without a colour comes before the first coloured one in the period, **THEN** its empty swatch sits on the lane of the first coloured point after it, and the line starts at that coloured point.
- **IF** no vurdering in the period has a colour on the scale, **THEN** the graph has no line, and its empty swatches sit on the middle lane.
- **IF** the latest point is dated before the period's end, **THEN** a dotted line runs from it, at its height, to the end. A point dated on the end has none.
- **IF** two points overlap, **THEN** the later vurdering's point is drawn on top. Each keeps its own tooltip and accessible name.
- **IF** the month labels do not all fit, **THEN** the axis labels the first month of each quarter ("jan", "apr", "jul", "okt"), and January is labelled with its year ("2026"), so a change of year is visible. If quarters are closer than 4 rem, only the Januaries are labelled. A label that would overlap the end label is left out.

### The vurdering in the editor

- **IF** the editor holds a new vurdering, **THEN** its point is at the vurdering's date, after the stored vurderinger in the period, in the colours being chosen. It is the empty swatch until a colour is chosen on that scale.
- **IF** the editor holds the student's latest vurdering, **THEN** its point replaces that vurdering's stored point and follows the colours being chosen.
- **IF** a colour is chosen, changed or cleared in the editor, **THEN** the point and the line change at once, as the strip's last swatch did.
- **IF** the latest vurdering was changed earlier in the session and the editor now holds a new one, **THEN** the latest's point shows the colours that were typed, as the strip did ([individual-reviews](individual-reviews.md)).

### Choosing a point in a history

- **IF** the user chooses a point, **THEN** the entries scroll to that vurdering and focus moves to it, with the focus ring, as choosing a swatch did ([overview-and-history](overview-and-history.md#look-up-a-students-history)).
- **IF** points are close together, **THEN** each point's hit area reaches halfway to its neighbours, at most 44 px wide and the graph's full height, so a click always chooses the nearest vurdering. Tab reaches every point in date order, Trivsel's first.

### Where single swatches stay

- **IF** a place shows the colour of one vurdering (the review screen's student list, the stored vurdering, the Handlinger list, the colour picker), **THEN** it keeps the status swatch. Only the colour history strip is replaced.

## 5. Negative Paths & Edge Cases (The "What-Ifs")

### Error Handling

- **Reading the database fails:** each screen shows the problem with "Prøv igen" in place of its data, as now (`ReadProblem`). No graph is drawn from partial data.

### Empty States

- **No vurderinger yet:** the overview's rows have empty graphs under the axis, and "Ingen vurderinger endnu." stays above the table.
- **A student without vurderinger in the period:** their overview row and their review screen graphs are empty: no points, no line. "Seneste vurdering" still gives the date of their latest, and their history shows every vurdering. This also happens to every student when a file is opened more than a year after its last vurdering, as the README's example file will be one day.
- **No colour on the chosen scale in any graph:** the overview keeps the text that says so above the table ([overview-and-history](overview-and-history.md)).
- **Only vurderinger without a colour on a scale:** the graph shows their empty swatches on the middle lane, without a line (see [Drawing a graph](#drawing-a-graph)).
- **A student without vurderinger in a history:** no graphs, and "Ingen vurderinger endnu", as now.

### Boundary Cases

- **A vurdering dated a year before today:** it is in the period, at the left end. One dated a day earlier is not.
- **A vurdering dated today:** its point is at the right end, with no dotted line.
- **Vurderinger a few days apart:** their points overlap. The later one is drawn on top, and in a history the hit areas split between them.
- **Two vurderinger of one student on one date:** only a file from before [individual-reviews](individual-reviews.md) can hold them. Both get a point at that date, and the line goes up or down between them. The newer one is drawn on top, and in a history both can be reached with Tab.
- **The editor's vurdering moved to a date before the period:** "Ret dato" can move the latest vurdering back to just after the one before it, which may be more than a year ago. Its point then leaves the graph, and the stored vurdering still shows it.
- **A history of many years:** the period is the whole history, so the points move closer together, and the axis falls back to Januaries (see [Drawing a graph](#drawing-a-graph)).
- **A former student:** the history's period ends at their archive date, labelled with it instead of "i dag".
- **The minimum window of 1280 × 720:** the overview's graph column narrows from 24 rem to 18 rem, as the name and Fokus columns do. The axis keeps its labels apart, and the table does not scroll sideways.
- **50 students and 30 reviews:** the overview and a history each open in under 200 ms (NFR-01).

### Interruptions

Not applicable. The graphs only read. On the review screen, the editor's point follows what is typed. If the user leaves the screen and comes back, it follows the editor that the shell kept ([individual-reviews](individual-reviews.md)).

## 6. Interface & Interaction (The "Look and Feel")

### Visual Style

Follows [DESIGN.md](../DESIGN.md). The graph is a new component, the Colour Graph, which replaces the Colour History Strip in DESIGN.md, including in its recognisable cues. It is built from what exists:

- **Points:** the Status Swatch with its colours, the yellow edge in the light theme and its empty variant. They are smaller than in a strip, because points two weeks apart must fit: 16 px on the overview and 24 px on the review screen and in a history, recorded as the tokens `status-point` and `status-point-large`.
- **Lanes:** 16 px apart on the overview, so a graph fits in `row-height`, and 32 px apart on the other screens. The review screen and a history draw each lane as a 1 px `outline-variant` line. The overview draws none, because three lines in each of 25 rows would compete with the points.
- **Lines:** the step line is 2 px `on-surface-variant`, and the line to the period's end is the same, dotted. Neither uses a status colour, so the points stay the loudest marks (DESIGN.md principle 1).
- **Axis:** labels in `body-sm` `on-surface-variant`, nothing under 18 px.

The swatches carried no text label, by the user's decision, and the points carry none either. The height now gives the colour too, so a graph can also be read in greyscale and by staff who cannot tell the colours apart.

### Layout

- **Overview:** the columns are "Elev", "Fokus", the graph (24 rem at 1920 px, 18 rem at 1280 px), "Seneste vurdering", the drop marker and "Handlinger". The graph sits in the row's first `row-height`, in line with the name and the first action point. The graph column's header cell holds the axis.
- **Review screen:** in the left column, after the scale names in their `scale-name-width` column, the Trivsel graph, the Parathed graph, the shared axis, then "Se historik" and its shortcut on a row of their own. The graphs fill the column's width. The column keeps its height from student to student, so "Se historik" stays in place.
- **History:** at the top, after the header with Fokus, the two graphs and their axis, at most as wide as the entries' 60 rem column. They stay in place while the entries scroll, as the strips did.

### Copywriting

Danish. The wording follows DESIGN.md and is not contractual, apart from keeping what the strip said:

- **A point's tooltip and accessible name:** as a swatch's in the strip, for example "Trivsel: Gul, 9. december 2026" and "Parathed: Ingen farve, 9. december 2026".
- **A graph's accessible name:** its scale and period, for example "Trivsel de seneste 12 måneder" on the overview and the review screen, and "Trivsel i alle vurderingerne" in a history. Screen readers hear the points as a list in date order. The lines and the axis are hidden from them.
- **The end of the axis:** "i dag", or a former student's archive date in the short format.
- **Month labels:** "jan", "apr", "jul", "okt", and the year for January.

## 7. Acceptance Criteria (The "Mission Accomplished" Checklist)

- **AC-1:** The overview shows each active student's graph on the scale chosen: every vurdering in the last 12 months at its date, on the lane of its colour and in that colour, joined by a step line, with a dotted line from the latest point to "i dag" (FR-021, UC-03).
- **AC-2:** The overview's header shows the axis of the period above the graph column, with "i dag" at its end, and stays in view while the rows scroll.
- **AC-3:** Unit tests in Rust cover the period: a vurdering dated a year before today and one dated today are in it, one dated a day before the start is not, and on 29 February the period starts on 28 February a year before (FR-021).
- **AC-4:** A vurdering without a colour on the scale shows as the empty swatch on the line at its date, and the line keeps the colour before it. Before the first colour, it sits on that colour's lane, and with no colour at all, on the middle lane.
- **AC-5:** Every point has a tooltip and an accessible name with its scale, its colour or "Ingen farve", and its date. Each graph is a list of its points in date order, named by its scale and its period.
- **AC-6:** The review screen shows a Trivsel graph and a Parathed graph of the student's last 12 months above one axis. The vurdering in the editor is a point at its date that changes as soon as a colour is chosen, changed or cleared.
- **AC-7:** A history shows a Trivsel graph and a Parathed graph with every vurdering of the student. The period starts at the first vurdering, or a year before the end if that is earlier, and ends today, or at a former student's archive date (FR-020, UC-04).
- **AC-8:** Choosing a point in a history graph, with the mouse or with Enter or Space, scrolls to that vurdering and moves focus to it. Of points close together, a click chooses the nearest.
- **AC-9:** In a greyscale screenshot of the overview, the points are still the strongest marks (DESIGN.md principle 1).
- **AC-10:** At 1280 × 720 and at 1920 × 1080 the overview's graphs fit their column, no axis labels overlap, and the table does not scroll sideways.
- **AC-11:** With 50 students and 30 reviews, the overview and a history each open in under 200 ms on the meeting laptop (NFR-01).
- **AC-12:** The README describes the graphs on Overblik, Gennemgang and Historik, and its pictures of those screens show them.

## 8. Build Order

The feature fits the architecture as it stands. Which vurderinger a graph shows, and over which period, is a business rule in `domain::history`, where the rule for which entries a strip shows lives now. `services::strips` still builds every screen's graph data from one read. A graph is drawn by a component in `src/components` that knows no feature, as `ColourStrip` is. Its month labels and accessible names are text several screens share, so they go in `src/text`. No rule changes. The steps rewrite the "Colour histories" paragraph of ARCHITECTURE.md, and the rule examples that name the strip, as each screen changes.

1. The Colour Graph component in `src/components`, drawn from a period and the swatches of one student on one scale: points by date and lane, the step line, the dotted line, the axis labels, the accessible names and tooltips, with the graph text in `src/text/colours.ts` and the month labels with the other date text in `src/text/dates.ts`. DESIGN.md gains the Colour Graph and the two point tokens. Delivers AC-4 and AC-5. Handles Colour order, Drawing a graph, Only vurderinger without a colour on a scale, A vurdering dated today, Vurderinger a few days apart and Two vurderinger of one student on one date. Needed by steps 2, 3 and 4.
2. The overview: `domain::history` gains the period ending today, and the overview's answer carries the period and each student's vurderinger in it instead of their strip. The overview draws one graph per row, on the scale chosen, and the axis in the header. Its DESIGN.md layout, the "Colour histories" paragraph and [overview-and-history](overview-and-history.md) get a note that this spec replaced the overview's swatch columns. Delivers AC-1, AC-2, AC-3, AC-9 and AC-10. Handles The period, Reading the database fails, No vurderinger yet, A student without vurderinger in the period, No colour on the chosen scale in any graph, A vurdering dated a year before today and The minimum window of 1280 × 720.
3. The review screen: the page carries the period and each student's vurderinger in it instead of `strip` and `stripBeforeNew`, and `recent_places` and `RECENT_ENTRIES` go. The screen draws the two graphs over one axis and puts the editor's point in by its date. Its DESIGN.md layout and [overview-and-history](overview-and-history.md)'s note follow. Delivers AC-6. Handles The vurdering in the editor, The editor's vurdering moved to a date before the period and Interruptions.
4. The history: `domain::history` gains the history's period, and the history's answer carries it. The history draws the two graphs with points as buttons that lead to their vurderinger. `ColourStrip` and the Colour History Strip in DESIGN.md go, now that nothing uses them. Delivers AC-7, AC-8 and AC-11. Handles Choosing a point in a history, Where single swatches stay, A student without vurderinger in a history, A history of many years, A former student and 50 students and 30 reviews. The timing of AC-11 comes here because the overview's and the history's data both changed by then.
5. The README: the descriptions of Overblik, Gennemgang and Historik, and their pictures taken again from the example file at 1920 × 1080 in the light theme. Delivers AC-12. Comes last because the pictures show all three screens.
