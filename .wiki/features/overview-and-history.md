# Feature: History and Overview

## Open Questions

None.

## 1. Executive Summary

**High-Level Goal:** Show how students develop across reviews: an overview of all students with their recent colours and a marker on those who dropped, and a full history for each student.

**Context:** Milestone 4 in [TODO.md](../TODO.md). It covers pillars 2 and 3 in [CONCEPT.md](../CONCEPT.md#solution), the main reason the app exists. It reads students from [students](students.md) and reviews, participants and entries from [review](review.md). It also adds the colour history strip and the history link that [review](review.md) left out of the review screen.

**Two scales:** since [trivsel-and-parathed](trivsel-and-parathed.md), every colour here is a colour on one of two scales, Trivsel and Parathed. The overview shows one scale at a time with a toggle, Trivsel by default, and marks drops on the scale shown; the review screen and a history show a strip for each scale; an entry shows each scale's colour and text. The rules below hold for each scale on its own.

**Individual reviews:** since [individual-reviews](individual-reviews.md), each vurdering belongs to one student with its own date. The overview shows each student's own most recent vurderinger and the date of their latest, so its columns no longer stand for one review. A history lists the student's vurderinger, so it has no place for a review they had none in.

**Fokus and action points:** since [overview-fokus-and-action-points](overview-fokus-and-action-points.md), each overview row also shows the staff with Fokus on the student, in a "Fokus" column after the name, and the action points of their latest vurdering with their responsible staff, in a "Handlinger" column at the end of the row. Staff are compact Staff Chips: the photo alone, or the placeholder and initials without one. The swatches, the date and the drop marker stay as described here.

**Colour graph:** since [colour-graph](colour-graph.md), the overview shows each student's colours of the last 12 months as a graph on a time axis, the same period for every student, in one column in place of the swatch columns; its header shows the months. The review screen's two strips became a Trivsel graph above a Parathed graph of the same 12 months over one axis, with the vurdering in the editor as a point at its date. A history's strips became the same pair of graphs over every vurdering, whose points lead to their vurderinger as the swatches did. The rules here for which colours count, drops and the date of the latest vurdering still hold.

**Non-Goals:**

- Marking long-term improvement. The user decided against it; FR-023 is retired in [PRD.md](../PRD.md).
- Sorting or filtering the overview by colour (FR-025, in [BACKLOG.md](../BACKLOG.md)).
- Changing entries from the history. History is read-only; correcting older reviews is FR-017 in [BACKLOG.md](../BACKLOG.md).
- Export and deletion, which milestone 6 adds to the history screen.

**Requirements Covered:** FR-020, FR-021, FR-022, FR-024, UC-03, UC-04.

## 2. Information Architecture (The "Memory Bank")

### User Inputs

None beyond navigation: choosing a student, choosing a swatch in a history, and going back.

### Displayed Data

- **Overview columns:** 6 places for each student's own most recent vurderinger, oldest left, newest in the last column, with no dates above them, because the columns no longer stand for one date. A student with fewer than 6 has blank places first. After the places, "Seneste vurdering": the date of the student's latest vurdering, in the short format (09-12-2026), or nothing without one.
- **Overview rows:** every active student, grouped by their semester today (semester 1 first), sorted by name with Danish rules, then a "Starter senere" group for students who have not started. Each row has the name, the staff with Fokus on the student, the 6 places, the date of the latest vurdering, the drop marker if it applies, and the action points of the latest vurdering with their responsible staff ([overview-fokus-and-action-points](overview-fokus-and-action-points.md)).
- **Swatch per vurdering:**
  - the vurdering's colour on the scale shown, if it has one;
  - the empty swatch, if it has no colour on that scale;
  - a place without a vurdering is blank.
- **History header:** the student's name and start term. A current student also gets their semester today ("Starter senere" if not started); an archived student gets the archive date instead, because their semester today would keep counting after they left and mean nothing. After it, "Fokus" and the chips of the staff with Fokus on the student now, sorted by name, or nothing when no one has ([staff](staff.md)). Fokus has no history, so the earlier vurderinger show today's Fokus too.
- **History strip:** one swatch for every vurdering of the student, oldest left, newest right: its colour, or the empty swatch without one.
- **History entries:** every vurdering of the student, newest first: its date, each scale's swatch, colour and text, and the action points.
- **Review screen strip:** in the left column, above the stored vurdering, 6 places for the student's own most recent vurderinger, with blank places first for a student with fewer. With the editor open, the last place is the vurdering in the editor, and its swatch changes as soon as the user picks a colour; for a new vurdering, the 5 most recent stored ones come before it.

### Persistent Data

None. This feature only reads data that [students](students.md) and [review](review.md) store. Drops are calculated each time the overview is shown.

- **The system must NOT persist** drop markers or colour histories. They are always calculated from the entries, so they can never disagree with them.

## 3. The User Journey (Step-by-Step)

### Choose who needs extra time

1. **Entry Point:** The user selects "Overblik" in the header, before or during a review.
2. **System Response:** The overview shows all active students with the swatches of their own last 6 vurderinger, the date of their latest and the drop markers.
3. **Action:** The staff read the overview and agree which students to spend extra time on.
4. **Success State:** The user goes back to "Gennemgang" and the review continues where it was.

### Look up a student's history

1. **Entry Point:** The user selects a student's row in the overview, chooses "Se historik" or presses Alt+H on the review screen, or chooses a student in the "Elever" list, including an archived one.
2. **System Response:** The history screen opens with the header, the full strip and all entries, newest first.
3. **Action:** The user selects a swatch in the strip.
4. **System Response:** The view scrolls to that vurdering and moves focus to it.
5. **Action:** The user chooses "Tilbage" or presses Escape.
6. **Success State:** The user is back where they came from. On the review screen, the same student is open with focus where they start: in the Trivsel text with the editor open, otherwise on "Start ny vurdering".

## 4. Logical Constraints (The "Rules of the Road")

### Colour order

Green is better than yellow, and yellow is better than red.

### Drop marker (FR-022)

The rule is a pure function in the Rust domain module ([ARCHITECTURE.md](../ARCHITECTURE.md#2-rules)).

- **IF** a student's most recent entry with a colour on the scale shown is worse than their entry with a colour on that scale before it, **THEN** the overview marks the student "Faldet". Green to yellow, green to red and yellow to red all count.
- **IF** the student has fewer than two entries with a colour, **THEN** there is no marker.
- **IF** the student's latest vurdering has no colour, **THEN** the rule still compares their two most recent coloured vurderinger. An unaddressed drop stays visible until a later colour replaces it. The two vurderinger compared can therefore lie before the 6 visible places; the student's history shows them.
- **IF** a colour is saved on Gennemgang, **THEN** it counts in the overview straight away, so a drop shows as soon as it is recorded.

### Which students the overview shows (FR-021)

- **IF** a student is archived, **THEN** they are not in the overview. Their history can still be opened from the archived section of the "Elever" list.
- This feature adds the action "Se historik" to every row in the "Elever" list, active and archived, next to the actions from [students](students.md).
- **IF** a student has not started, **THEN** they appear under "Starter senere", with their vurderinger if their start term was moved to after today.

### Navigation (FR-024)

- **IF** the user opens a history from the review screen, **THEN** going back returns to the same student, with the editor open if it was and what was typed.
- **IF** the user opens a history while a save is pending on the review screen, **THEN** the pending change is saved first, as [review](review.md) requires for any change of screen.

## 5. Negative Paths & Edge Cases (The "What-Ifs")

### Error Handling

- **Reading the database fails:** the content area shows the error state from [DESIGN.md](../DESIGN.md#empty-and-error-states) with "Prøv igen". The overview never shows partial data as if it were complete.

### Empty States

- **No vurderinger yet:** the overview lists the students with blank places and the text "Ingen vurderinger endnu."
- **No active students and no archived students:** "Ingen elever endnu" with a link to "Elever".
- **No active students, but archived students exist:** "Ingen nuværende elever" with a link to "Elever", where the archived students and their histories are.
- **A student without vurderinger:** the history shows the header and "Ingen vurderinger endnu".

### Boundary Cases

- **More than 6 vurderinger:** the overview and the review screen strip show only the student's 6 most recent. The history shows all.
- **Fewer than 6 vurderinger:** blank places first, so the newest colours line up across students and "Se historik" stays in place.
- **Two vurderinger of one student on one date:** only a file from before [individual-reviews](individual-reviews.md) can hold them. Both get a place, and the one from the review started later is the newer.
- **50 students and 30 reviews:** the overview and a history each open in under 200 ms (NFR-01).

### Interruptions

Not applicable. The feature changes no data, so an interruption loses nothing.

## 6. Interface & Interaction (The "Look and Feel")

### Visual Style

Follows [DESIGN.md](../DESIGN.md): the colour history strip, the status swatch with its empty variant, the drop marker, list rows, semester headings, and the empty and error states. Each swatch's accessible name and tooltip give the scale, the status and the vurdering's date, for example "Trivsel: Gul, 9. december 2026", or "Parathed: Ingen farve, 9. december 2026" for the empty swatch, as on the review screen. Not "Ingen vurdering": a student whose entry has text but no colour has a vurdering.

### Layout

- **Header navigation:** "Gennemgang", "Overblik", "Elever".
- **Overview:** a table with a header row that stays in view while scrolling: "Elev", "Fokus", the swatch columns without dates, "Seneste vurdering" and "Handlinger". Each row: name, Fokus, swatches, the date of the latest vurdering, drop marker, and the action points at the end. The whole row is the link to the history.
- **History:** a "Tilbage" button and the header with the Fokus chips at the top, then the full strip, then the entries as a single column, newest first. Each entry uses the same layout as the previous entry panel in [DESIGN.md](../DESIGN.md#previous-entry).
- **Review screen:** the strip under the student's name, above the previous entry, with "Se historik" beside it.

### Copywriting

Danish. The drop marker reads "Faldet", as [DESIGN.md](../DESIGN.md#drop-marker) defines; its tooltip and accessible name say on which scale and what changed, for example "Trivslen er faldet fra Grøn til Gul". Other wording follows [DESIGN.md](../DESIGN.md#words-and-tone) and is not otherwise contractual.

## 7. Acceptance Criteria (The "Mission Accomplished" Checklist)

- [ ] The history shows every vurdering of the student, newest first, with its date, both scales' colours and texts, and action points (FR-020, UC-04)
- [ ] The overview lists all active students grouped by semester, each with the swatches of their own 6 most recent vurderinger, newest in the last column, and the date of their latest (FR-021, UC-03)
- [ ] A student with fewer than 6 vurderinger has blank places first, and a vurdering without a colour on the scale shown has the empty swatch
- [ ] Unit tests in Rust cover the drop rule: green to yellow, yellow to red, green to red, no change, an improvement, fewer than two coloured entries, and a skipped latest review (FR-022)
- [ ] A drop recorded in the review in progress shows in the overview straight away (FR-022)
- [ ] A history opens from an overview row, from the review screen with "Se historik" or Alt+H, and from the "Elever" list, including for an archived student (FR-024)
- [ ] Going back from a history opened on the review screen returns to the same student with focus where they start
- [ ] Selecting a swatch in a history scrolls to and focuses that vurdering
- [ ] The review screen strips update as soon as a colour is chosen in the editor
- [ ] With 50 students and 30 reviews, the overview and a history each open in under 200 ms on the meeting laptop (NFR-01)
