# Feature: Action Point Overview

## Open Questions

None.

## 1. Executive Summary

**High-Level Goal:** Show the action points of each current student's latest vurdering in one list, grouped by student, so the staff can read through what was agreed at the end of a meeting.

**Context:** Milestone 5 in [TODO.md](../TODO.md) and pillar 4 in [CONCEPT.md](../CONCEPT.md#4-action-point-overview). It reads the action points that [review](review.md) records. It stores nothing of its own.

**Individual reviews:** since [individual-reviews](individual-reviews.md), each vurdering belongs to one student with its own date, so the list takes each current student's latest vurdering, whatever its date. After a meeting, that is the meeting's action points, plus the older ones of students the meeting skipped, each group with its date.

**Non-Goals:**

- Deadlines or checking off action points ([CONCEPT.md](../CONCEPT.md#out-of-scope-mvp)). The responsible staff on each action point, and the list per staff member, come from [staff](staff.md).
- Choosing a date. FR-031, choosing an earlier review, was retired on 2026-12-21.
- Editing action points in the list. They are edited on the review screen, which the list links to.
- Printing or exporting the list.

**Requirements Covered:** FR-030, UC-05.

## 2. Information Architecture (The "Memory Bank")

### User Inputs

Choosing a student in the list, and "Vis efter: Elev | Medarbejder" ([staff](staff.md)), by student when the app starts; the choice holds while the window is open.

### Displayed Data

- **Heading:** "Handlinger", a count, for example "12 handlinger for 8 elever", and the line "Fra hver elevs seneste vurdering".
- **Student groups:** one group per current student whose latest vurdering has at least one action point, in the same order as Gennemgang's student list: by semester today, then by name with Danish rules. Each group shows the two colour swatches of that vurdering, Trivsel then Parathed ([trivsel-and-parathed](trivsel-and-parathed.md); the empty swatch without a colour), the student's name, the vurdering's date, and its action points as a list, in the order they were typed, each followed by the chips of its responsible staff.
- **Staff groups:** with "Vis efter: Medarbejder", one group per staff member responsible for an action point in a current student's latest vurdering, sorted by name, with their avatar, full name and number of action points; each action point after the student's name, in Gennemgang's order, and "sammen med" the other responsible staff. An action point with several responsible staff is in each of their groups. The action points no one is responsible for come last, under "Uden ansvarlig". The heading and count stay as by student ([staff](staff.md)).

### Persistent Data

None. The list is read from the database each time it is shown.

- **The system must NOT persist** the list or any copy of the action points.

## 3. The User Journey (Step-by-Step)

### Review the action points

1. **Entry Point:** At the end of a review, the user selects "Handlinger" in the header.
2. **System Response:** Any pending change on the review screen is saved, then the list shows the action points of each current student's latest vurdering, grouped by student, each group with its date.
3. **Action:** The typist reads the list aloud, and the staff confirm who does what.
4. **Success State:** The staff agree the list is right.

### Correct an action point

1. **Entry Point:** While reading the list, the staff spot a mistake.
2. **Action:** The user selects the student's name in the list.
3. **System Response:** The review screen opens at that student, with their latest vurdering in the editor, whatever its date, and the cursor in its first action point.
4. **Action:** The user corrects the action point and selects "Handlinger" again.
5. **Success State:** The list shows the corrected action point.

## 4. Logical Constraints (The "Rules of the Road")

- **IF** Handlinger is shown, **THEN** it lists the action points of each current student's latest vurdering, whatever its date, also one still being written (FR-030).
- **IF** a student's latest vurdering has no action points, **THEN** they are not in the list, even if an older vurdering has some.
- **IF** a student is archived, **THEN** they are not in the list.
- **IF** the user selects a student, **THEN** the review screen opens at that student with their latest vurdering in the editor and the cursor in its first action point. A student's latest vurdering can always be changed ([review](review.md#4-logical-constraints-the-rules-of-the-road)), so this never leads to a read-only vurdering. A student whose start term was moved to after today is not on the review screen, so their name is plain text.

## 5. Negative Paths & Edge Cases (The "What-Ifs")

### Error Handling

- **Reading the database fails:** the error state from [DESIGN.md](../DESIGN.md#empty-and-error-states) with "Prøv igen".

### Empty States

- **No vurderinger yet:** "Ingen vurderinger endnu".
- **No action points in any current student's latest vurdering:** "Ingen handlinger", with the hint that action points are written for each student under Gennemgang.

### Boundary Cases

- **Many action points:** the list scrolls. Groups are not split across columns, so the reading order stays top to bottom.
- **A long action point:** wraps onto more lines; it is never cut off.
- **Action points of a student without a colour on a scale:** shown with the empty swatch for that scale.

### Interruptions

Not applicable. The feature changes no data.

## 6. Interface & Interaction (The "Look and Feel")

### Visual Style

Follows [DESIGN.md](../DESIGN.md): the status swatches at list size, names in `label-lg`, action points in `body-md` as a plain bulleted list, and the empty and error states. The list has no semester headings, because it is read aloud as one sequence.

### Layout

- **Header navigation:** "Gennemgang", "Overblik", "Handlinger", "Elever", as [DESIGN.md](../DESIGN.md#layout--spacing) lists.
- **List:** the heading, the count and "Fra hver elevs seneste vurdering" at the top, then one group per student in a single column, separated by `stack-lg`. The student's name is a link to the review screen, and the vurdering's date follows it in `body-sm` `on-surface-variant`.

### Copywriting

Danish, following [DESIGN.md](../DESIGN.md#words-and-tone). Wording is not otherwise contractual.

## 7. Acceptance Criteria (The "Mission Accomplished" Checklist)

- [ ] The list shows the action points of each current student's latest vurdering, grouped by student in Gennemgang's order, each group with the vurdering's date and swatches, and a count (FR-030, UC-05)
- [ ] Students whose latest vurdering has no action points, and former students, are not listed
- [ ] A vurdering still being written is shown with the action points recorded so far
- [ ] Selecting a student opens the review screen at that student, and a corrected action point shows in the list on return
- [ ] With no vurderinger, or no action points in any current student's latest vurdering, the list says so
