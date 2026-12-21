# Feature: Fokus and Action Points in the Overview

## Open Questions

None.

## 1. Executive Summary

**High-Level Goal:** Show in each student's overview row who has Fokus on them and what was agreed at their latest vurdering, with who is responsible for each action point, so the staff choosing who needs extra time also see who is already on it.

**Context:** It extends the overview from [overview-and-history](overview-and-history.md), which today shows only colours, the date of the latest vurdering and drops. It reads the Fokus and the responsible staff that [staff](staff.md) records and the action points that [review](review.md) records, and takes the same action points as [action-points](action-points.md): those of each current student's latest vurdering ([individual-reviews](individual-reviews.md)). It stores nothing of its own.

The table gets two columns: "Fokus" after the name, and "Handlinger" at the end of the row, each action point on a line of its own with its responsible staff after it. Staff are shown by their avatar alone, to keep the columns narrow; a staff member without a photo keeps their initials beside the placeholder, because an empty placeholder would not say who it is, and initials inside a 28 px circle would be smaller than the 18 px DESIGN.md allows.

This reverses two earlier decisions on purpose: [staff](staff.md) listed "Showing staff in the overview" as a non-goal, and DESIGN.md principle 6 says the overview shows no staff, so that the status swatches stay the strongest marks on the screen principle 1 is checked on. The user decided on 2026-12-21 that the overview shows staff; principle 1 still holds and is checked with photos.

**Non-Goals:**

- Changing Handlinger. Its list by student and by staff member stays as [action-points](action-points.md) and [staff](staff.md) describe, because reading a short list aloud at the end of a meeting is a different job from scanning every student.
- Filtering or sorting the overview by staff member. The user decided on 2026-12-20 that the overview gets no filter by staff member for now, and that still holds.
- Action points of older vurderinger. A student whose latest vurdering has none shows none, as on Handlinger.
- Editing Fokus, action points or responsible staff from the overview. They are changed on Elever and Gennemgang.
- Opening the review screen from an action point. The whole row opens the student's history, as today.
- Showing Fokus or responsible staff in the review screen's student list, the colour strips or the history strip.

**Requirements Covered:** FR-021, UC-03. The user accepted the CONCEPT.md and PRD.md edits for this feature on 2026-12-21 (FR-021 and journey 5.2 amended).

## 2. Information Architecture (The "Memory Bank")

### User Inputs

None. The overview's existing inputs stay: the scale toggle and choosing a student's row.

### Displayed Data

- **Fokus:** in a column of its own after the student's name, the staff with Fokus on the student now, sorted by name with Danish rules, each as a compact Staff Chip. All of them are shown; more than fit on one line wrap within the cell. Nothing when no one has Fokus.
- **Handlinger:** in a column at the end of the row, after the drop marker, the action points of the student's latest vurdering, whatever its date, also one still being written, in the order they were typed. Each starts on a line of its own and is followed by the compact Staff Chips of its responsible staff, sorted by name. Nothing when the latest vurdering has no action points or the student has no vurdering. These are the action points of the vurdering whose date "Seneste vurdering" shows.
- **Compact Staff Chip:** a staff member with a photo is shown as the avatar alone; one without a photo as the Staff Chip (the placeholder and the initials). Either way the full name is the tooltip and what screen readers hear.
- **Everything else** in the row stays as [overview-and-history](overview-and-history.md) describes: the name, the 6 places, the date of the latest vurdering and the drop marker.

### Persistent Data

None. The overview reads the Fokus, the latest action points and their responsible staff with the rest of its data each time it is shown, and the staff list with it.

- **The system must NOT persist** the overview or any copy of the Fokus, action points or responsible staff it shows, so it can never disagree with what Elever and Gennemgang stored.

## 3. The User Journey (Step-by-Step)

### Choose who needs extra time

1. **Entry Point:** The user selects "Overblik" in the header, before or during a meeting.
2. **System Response:** Pending changes are saved, then the overview shows every current student with their colours, the date of their latest vurdering, the drop marker, the avatars of the staff with Fokus on them and the action points of their latest vurdering with the avatars of the staff responsible for each.
3. **Action:** The staff read the overview and see, for each student who dropped, who has Fokus on them and what was agreed last time.
4. **Success State:** The staff agree which students to spend extra time on, and who brings what to the discussion. The user goes back to "Gennemgang" and the review continues where it was.

### Look up who is on a student

1. **Entry Point:** In the overview, the user wants to know who an avatar is.
2. **Action:** The user points at the avatar.
3. **System Response:** The tooltip gives the staff member's full name.
4. **Success State:** The user knows who it is. Selecting the row still opens the student's history, which shows the same Fokus and action points with names ([overview-and-history](overview-and-history.md)).

## 4. Logical Constraints (The "Rules of the Road")

### Which action points

- **IF** the overview is shown, **THEN** each current student's row lists the action points of their latest vurdering, whatever its date, also one still being written (FR-030's rule, which the core already applies for Handlinger).
- **IF** a student's latest vurdering has no action points, **THEN** their Handlinger cell is empty, even if an older vurdering has some.
- **IF** a student has no vurdering, **THEN** their Handlinger cell is empty.
- **IF** an action point is typed or corrected on Gennemgang, **THEN** it shows in the overview the next time the overview opens, because the overview reads after pending changes are saved, as it does for colours.
- **IF** a student is archived, **THEN** they are not in the overview, as today.

### Fokus and responsible staff

- **IF** staff have Fokus on a student, **THEN** all of them show in the student's Fokus cell, sorted by name.
- **IF** an action point has responsible staff, **THEN** all of them show after its text, sorted by name.
- **IF** a staff member is renamed, given or relieved of a photo, or deleted, **THEN** the overview shows the change the next time it opens; a deleted staff member is gone from every Fokus cell and action point, and the action points stay ([staff](staff.md)).

### Compact Staff Chip

- **IF** the staff member has a photo, **THEN** the chip is the round photo alone.
- **IF** the staff member has no photo, **THEN** the chip is the placeholder and the initials, as everywhere else.
- **IF** the user points at a chip, **THEN** its tooltip gives the full name; screen readers hear the full name.

### Scale toggle

- **IF** the user switches between Trivsel and Parathed, **THEN** the Fokus and Handlinger cells stay as they were, because they belong to the student and the vurdering, not to a scale. The switch still reads nothing.

### Navigation

- **IF** the user selects a row, anywhere in it, also on an action point or an avatar, **THEN** the student's history opens, as today, and going back puts focus on that row.

## 5. Negative Paths & Edge Cases (The "What-Ifs")

### Error Handling

- **Reading the overview or the staff list fails:** the read problem from [DESIGN.md](../DESIGN.md#empty-and-error-states) with "Prøv igen", as today. The overview never shows the colours without the staff, or the other way round.

### Empty States

- **No staff in the file:** the Fokus column is empty in every row, and the action points show without avatars. The column and its header stay, so the table looks the same in every file.
- **A student without Fokus:** an empty Fokus cell.
- **No action points in any current student's latest vurdering:** every Handlinger cell is empty; the column and its header stay.
- **No vurderinger yet:** as today, "Ingen vurderinger endnu." above the table; the Handlinger cells are empty and the Fokus cells show any Fokus already chosen.

### Boundary Cases

- **Many staff with Fokus:** more chips than fit on one line wrap within the Fokus cell, and the row grows.
- **Several action points:** each starts on a line of its own, and the row grows to hold them. The name, the swatches, the date, the drop marker and the first action point stay on the row's first line, so the colours of students line up across rows.
- **A long action point (up to 300 characters):** wraps within the Handlinger column; it is never cut off.
- **An action point with several responsible staff:** their chips follow its text and wrap with it.
- **A deleted staff member:** the overview reads its data and the staff list together, so they agree; an ID the staff list lacks is left out, as on every screen that shows staff.
- **A student who has not started ("Starter senere"):** their row shows Fokus and the action points of their latest vurdering like any other.
- **The window at 1280 px wide:** the Handlinger column is narrow, and action points wrap onto more lines. Nothing is cut off, and the table never scrolls sideways.
- **The overview at 1920 × 1080 on the projector:** a row with two staff with Fokus and one short action point with two responsible staff is no taller than `row-height`, with or without photos.
- **50 students and 30 meetings' worth of vurderinger, 8 staff with photos:** the overview opens in under 200 ms (NFR-01).

### Interruptions

Not applicable. The feature changes no data, so an interruption loses nothing.

## 6. Interface & Interaction (The "Look and Feel")

### Visual Style

Follows [DESIGN.md](../DESIGN.md): the overview table, the Staff Chip and its placeholder, `body-md` for action point text in `on-surface`, and the empty and error states. One new variant, to be added to DESIGN.md with this feature:

- **Staff Chip, compact:** the avatar alone (`avatar`, 28 px) when the staff member has a photo; the full Staff Chip, the placeholder and the initials, when they have none. Same name, tooltip and screen-reader behaviour as the Staff Chip. Used where a column of chips must stay narrow: the overview's Fokus and Handlinger columns.

DESIGN.md principle 6 changes from "The overview, the screen principle 1 is checked on, shows no staff" to say that the overview shows staff in its Fokus and Handlinger columns, at the two ends of the row, away from the swatches, and that principle 1's greyscale check of the overview is made with staff photos in it.

### Layout

- **Columns:** "Elev", "Fokus", the 6 swatch places, "Seneste vurdering", the drop marker, "Handlinger". The header row stays in view while scrolling, as today, with "Fokus" and "Handlinger" in `label-md` `on-surface-variant` like the other headings.
- **Name column:** narrower than today's 30 %, wide enough for a usual name on one line; a long name wraps. The width it gives up goes to Handlinger.
- **Fokus column:** at 1920 px, wide enough for two Staff Chips with initials, or three or more photo avatars, `stack-sm` apart on one line; narrower in a narrow window, where they wrap.
- **Swatch places and "Seneste vurdering":** may narrow from today's 4.5 rem places and the date column's 11 rem, and the date's heading may wrap onto two lines, so the Handlinger column keeps room for a short action point and its chips at 1280 px. The swatches stay 28 px and in line across rows.
- **Handlinger column:** takes the rest of the row's width. Each action point is a list item without a bullet, its text in `body-md`, then its chips `stack-sm` after the text; action points are `stack-xs` apart.
- **Rows:** at least `row-height`, growing with their content. Cells align to the row's first line.

### Copywriting

Danish, following [DESIGN.md](../DESIGN.md#words-and-tone). The column headings are "Fokus" and "Handlinger", the words the app already uses for them. For screen readers the Fokus chips are a list named "Fokus", the action points a list named "Handlinger", and each action point's chips a list named "Ansvarlige", as on Handlinger. Other wording is not contractual.

## 7. Acceptance Criteria (The "Mission Accomplished" Checklist)

- **AC-1:** The core's overview read sends, for each current student, the IDs of the staff with Fokus on them and the action points of their latest vurdering with their responsible staff's IDs, also of a vurdering still being written; a student whose latest vurdering has no action points, even with action points in an older one, and a student without vurderinger, get none (FR-021).
- **AC-2:** Each row shows the staff with Fokus on the student in a "Fokus" column after the name, all of them, sorted by name, and nothing when no one has Fokus (FR-021, UC-03).
- **AC-3:** Each row shows the action points of the student's latest vurdering in a "Handlinger" column at the end, in the order typed, each on a line of its own followed by its responsible staff sorted by name (FR-021, UC-03).
- **AC-4:** A staff member with a photo shows as the photo alone, one without as the placeholder and the initials; pointing at either shows the full name, and screen readers hear it.
- **AC-5:** An action point and its responsible staff typed on Gennemgang, in a vurdering still being written, show in the overview when it is opened next; a renamed or deleted staff member shows renamed or is gone the next time it opens, and the action points stay.
- **AC-6:** Switching between Trivsel and Parathed leaves the Fokus and Handlinger cells as they were.
- **AC-7:** Selecting a row, also on an action point or an avatar, opens the student's history, and going back puts focus on the row.
- **AC-8:** When reading the staff list fails, the overview shows the read problem with "Prøv igen" and no table.
- **AC-9:** With no staff in the file, the Fokus column is empty and the action points show without avatars; with no action points, the Handlinger column is empty; both headings stay.
- **AC-10:** At 1920 × 1080, a row with two staff with Fokus and one short action point ("Ring til forældre om fremmøde") with two responsible staff is no taller than `row-height`, with photos and without, and an action point of 300 characters wraps and is shown in full; at 1280 × 720, the table does not scroll sideways and every action point is shown in full.
- **AC-11:** In a greyscale screenshot of the overview with the example file and 8 staff with made-up photos, the status swatches are still the strongest marks (DESIGN.md principle 1).
- **AC-12:** With the example file's 50 students and 30 meetings and 8 staff with photos, the overview opens in under 200 ms (NFR-01).
- **AC-13:** The README describes the Fokus and Handlinger columns, and its overview screenshot is taken again; DESIGN.md, [staff](staff.md) and [overview-and-history](overview-and-history.md) describe staff and action points in the overview, and [staff](staff.md) no longer lists showing staff in the overview as a non-goal.

## 8. Build Order

1. New rule: screen code that belongs to one feature stays in that feature's folder, also when other screens use it, and the root of `src/screens` holds only the shell and helpers that belong to no feature (`byName.ts`, `semesterGroups.ts`); enforced by convention, checked by the architecture check. The code already follows it: Elever, Gennemgang, a history and Handlinger import `chosenStaff` and the Fokus pieces from `src/screens/staff`. Without it written down, the next screen that shares code, as the overview does in step 3, could move it to the root instead, and the codebase would solve the same problem two ways. It settles the entry under Proposed Architecture Changes in [TODO.md](../TODO.md), which is deleted. Needed by step 3.
2. The core's overview read carries each student's Fokus (staff IDs, from `staff::focus_by_student`) and the action points of their latest entry with their responsible staff (from the latest entries, as `services::action_points` reads them), and the interface's `OverviewStudent` type gets both. Delivers AC-1. Handles Which action points. Needed by steps 3 and 4.
3. The Fokus column: the overview reads the staff list with its data (`listStaff`), as Handlinger and a history do; the compact Staff Chip as a variant of the Staff Chip and Staff Chip List in `src/components`; the column after the name. DESIGN.md gets the compact variant, the Fokus column in the overview's layout and the new wording of principle 6; [staff](staff.md) drops showing staff in the overview from its non-goals. Delivers AC-2, AC-4, AC-8 and AC-9. Handles Fokus and responsible staff, Compact Staff Chip, a failed read, no staff in the file, a student without Fokus, many staff with Fokus, and a deleted staff member.
4. The Handlinger column: the action points with their responsible staff's compact chips at the end of the row, the narrower name, swatch and date columns, rows that grow from their first line. DESIGN.md's overview layout and [overview-and-history](overview-and-history.md) describe both columns. Delivers AC-3, AC-5, AC-6, AC-7 and AC-10. Handles Scale toggle, Navigation, no action points, no vurderinger yet, several action points, a long action point, an action point with several responsible staff, a student who has not started, the window at 1280 px, and the overview at 1920 × 1080.
5. Checks and documents: the overview's timing on the example file with 8 photos; the greyscale check of principle 1 with 8 made-up photos, which are not of real people and are not added to the example file; the README's text and overview screenshot. Delivers AC-11, AC-12 and AC-13. Handles 50 students with 8 staff with photos.
