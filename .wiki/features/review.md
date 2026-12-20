# Feature: Running a Review

## Open Questions

None.

## 1. Executive Summary

**High-Level Goal:** Let the typist run a review meeting in the app: go through the students one by one and record a Trivsel and a Parathed rating (a colour and a text each) and action points for each, using the keyboard only, with the previous entry in view and nothing lost if the app stops.

**Context:** Milestone 3 in [TODO.md](../TODO.md) and the core of the product ([CONCEPT.md](../CONCEPT.md#1-fast-recording-during-the-meeting)). It takes its students and semesters from [students](students.md). The overview and history (milestone 4) and the action point overview (milestone 5) read the entries it records.

**Two scales:** [trivsel-and-parathed](trivsel-and-parathed.md) split the one colour and summary into two ratings, Trivsel and Parathed, each with a colour and a text. This spec describes the review with both; the details of the second scale are in that spec.

**Non-Goals:**

- The colour history strip and links to a student's history on the review screen. Milestone 4 adds both.
- Changing entries in an older review once a newer review has started (FR-017), and deleting a review (FR-018). Both are in [BACKLOG.md](../BACKLOG.md).
- Deadlines or completion of action points ([CONCEPT.md](../CONCEPT.md#out-of-scope-mvp)). Each action point's responsible staff come from [staff](staff.md).
- Backups. Milestone 6 adds them.

**Requirements Covered:** FR-010, FR-011, FR-012, FR-013, FR-014, FR-015, FR-016, NFR-01, NFR-02, UC-01, UC-02.

## 2. Information Architecture (The "Memory Bank")

### User Inputs

- **Review date:** a calendar date. Default today. It cannot be after today, and it cannot be earlier than the date of the latest existing review. The date of the latest review can be changed later under the same rules.
- **Colour:** one of Grøn, Gul and Rød, or none.
- **Trivsel and Parathed:** for each scale a colour (as above) and a text, free text up to 2,000 characters with line breaks. Parathed may be left out.
- **Action points:** zero or more lines of free text, each up to 300 characters, in the order typed, each with zero or more responsible staff ("Ansvarlig", [staff](staff.md)), chosen in the staff picker from the Ansvarlig button after the field or with Alt+A in it. The editor always ends with one empty action point field, which is never saved and has no Ansvarlig button, though its place is kept.

### Displayed Data

- **Student list:** the review's students, grouped by their semester on the review date (semester 1 first) and sorted by name with Danish rules within each group. Each row shows the colour recorded so far, the empty swatch if none, and a "Mangler farve" marker if the entry has text but no colour.
- **Progress:** "18 af 25 elever har en farve for trivsel" above the student list. When every student in the review has a Trivsel colour, it reads "Alle 25 elever har en farve for trivsel". Parathed does not count. This is how a review shows as complete; there is no separate finish step.
- **Current student:** name and semester ("Mads Hansen · 3. semester"), then the staff with Fokus on them on the Fokus button, with its shortcut "Alt+F" ([staff](staff.md)). Fokus is what holds now, not part of the review; each tick in its picker is saved at once.
- **Previous entry:** the student's most recent entry from an earlier review, with that review's date, both colours and texts, and action points, each followed by the chips of its responsible staff. If the student has no earlier entry: "Ingen tidligere gennemgang".
- **Save status:** "Gemt" or "Gemmer …" in the header, as in [DESIGN.md](../DESIGN.md#save-status).

### Persistent Data

A new migration adds four tables to the database file:

- **Reviews:** the review date, and a creation sequence (the row ID) that orders reviews on the same date.
- **Review participants:** which students belong to a review. Written once, when the review starts. This fixes the student list for the review (FR-011) and lets milestone 4 tell "was in the review but got no entry" apart from "was not a student then".
- **Entries:** one per student per review, with a colour (red, yellow, green or none) and a text for each scale. Created on the first change for that student.
- **Action points:** text and position, belonging to an entry.

Deleting a student removes their participation, entries and action points; deleting a review removes its participants and entries. [ARCHITECTURE.md](../ARCHITECTURE.md#1-system-shape) describes the cascade.

- **The system must NOT persist** empty action points, or an entry for a student who has no colours, no texts and no action points.

## 3. The User Journey (Step-by-Step)

### Start a review

1. **Entry Point:** The user selects "Gennemgang" in the header. This becomes the app's start screen.
2. **System Response:** If there is no review yet, the screen shows "Start ny gennemgang". Otherwise it shows the latest review, ready to continue, with "Start ny gennemgang" available.
3. **Action:** The user chooses "Start ny gennemgang".
4. **System Response:** A dialog shows the date field, set to today, and the review date in large text ("Start en ny gennemgang den 9. december 2026?"), which follows the field. If an earlier review exists, it also says that the latest review can no longer be changed once the new one starts. If the user cancels, nothing is created and the screen is unchanged.
5. **Action:** The user checks the date and confirms.
6. **System Response:** The core creates the review and its participants and opens the first student in the list, with focus in the Trivsel text.
7. **Success State:** The review screen shows the student list, the first student and their previous entry.

### Change the date of the latest review

1. **Entry Point:** The latest review has the wrong date, for example a typo.
2. **Action:** The user chooses "Ret dato" next to the review date on the review screen and enters a new date.
3. **System Response:** The date is checked against the same rules as a new review: not after today, and not earlier than the review before it. If it passes, it is saved and the semesters shown are recalculated for the new date. Otherwise the field shows an error and nothing changes.
4. **Success State:** The review shows the corrected date. Its participants and entries are unchanged.

### Record a student

1. **Entry Point:** A student is open on the review screen.
2. **Action:** The user presses Alt+1, Alt+2 or Alt+3 to choose Grøn, Gul or Rød for Trivsel, and Alt+4, Alt+5 or Alt+6 for Parathed, from anywhere on the screen, including while typing.
3. **Action:** The user types the Trivsel text and, where it applies, the Parathed text.
4. **Action:** The user tabs to the empty action point field, types an action point and presses Enter to move to the next empty field, as [DESIGN.md](../DESIGN.md#entry-editor) describes.
5. **System Response:** Each change reaches the core at most one second after it was typed, also while the user keeps typing. The save status shows "Gemmer …", then "Gemt".
6. **Action:** The user presses Alt+↓.
7. **System Response:** Any pending change is saved and the next student opens with focus in the Trivsel text. Alt+↑ goes back one student.
8. **Success State:** The student's row in the list shows the chosen colour.

### Leave a student without an entry

1. **Entry Point:** A student is open and the staff decide not to discuss them this time.
2. **Action:** The user presses Alt+↓ without choosing a colour or typing.
3. **Success State:** No entry is created, and the student's row keeps the empty swatch (FR-016).

### Continue a review later

1. **Entry Point:** The user opens the app again during the same review, for example after a break on the full-day review.
2. **System Response:** "Gennemgang" shows the latest review with everything entered so far, and opens the first student in the list who has no Trivsel colour yet. If every student has one, it opens the first student in the list.
3. **Success State:** The user carries on where the review left off.

### Return from another screen

1. **Entry Point:** During a session, the user leaves the review screen for "Overblik", "Handlinger", "Elever" or a history, and then selects "Gennemgang" again.
2. **System Response:** The review screen opens at the student who was open when the user left, with focus in the Trivsel text. If that student has since been deleted, it opens the next student in the list, or the previous one if the deleted student was last.
3. **Success State:** The review continues exactly where it was.

### Finish a review

There is no separate finish step. A review is done when the staff have been through the list, and the progress line shows when every student has a Trivsel colour. The review stays open for corrections until the next review starts.

## 4. Logical Constraints (The "Rules of the Road")

### Who is in a review (FR-011)

- **IF** a student is active (not archived) and their start month is on or before the review date, **THEN** they become a participant when the review starts.
- **IF** a student has not started by the review date, **THEN** they are not a participant.
- **IF** a student is added, restored or archived after the review started, **THEN** the review's participants do not change.
- **IF** a student is renamed or their start term changes, **THEN** the review shows the new name and recalculated semester.
- **IF** a participant's start term is changed to a month after the review date, **THEN** they stay in the review and are listed last, under "Ikke startet på gennemgangens dato".
- **IF** a participant is deleted permanently ([gdpr](gdpr.md)), **THEN** they disappear from the review, and the progress count changes.

### Which review can be changed

- **IF** a review is the latest one, **THEN** its entries can be changed.
- **IF** a newer review exists, **THEN** the older review is read-only. Changing it is FR-017 in [BACKLOG.md](../BACKLOG.md).
- **IF** the user starts a new review or changes the latest review's date, **THEN** the date must not be after today, and must be on or after the date of the review before it.

### Previous entry (FR-013)

- **IF** the student has entries in earlier reviews, **THEN** the previous entry is the one from the review with the latest date; for reviews on the same date, the one with the highest creation sequence.
- **IF** the student had no entry in the review just before this one, **THEN** the previous entry still comes from the most recent earlier review where they had one.

### Colour and entries (FR-012, FR-016)

- **IF** the user presses the shortcut of the colour already chosen, **THEN** the colour is cleared.
- **IF** an entry has content but no Trivsel colour, **THEN** it is kept, and the student list shows "Mangler trivsel" for that student. Overview and history treat it as having no colour.
- **IF** the user clears both colours, both texts and all action points of an entry, **THEN** the entry is deleted.
- **IF** an action point field other than the last one is empty when the user leaves it, **THEN** it is removed.
- **IF** the user types in the last, empty action point field, **THEN** it becomes an action point and a new empty field appears below it. The editor therefore always ends with exactly one empty field.

### Saving (FR-015, NFR-02)

- **IF** a change is typed, **THEN** it is sent to the core at most one second later, even if the user keeps typing without a pause.
- **IF** the user changes student, changes screen or closes the window, **THEN** any pending change is saved first.
- **IF** the user closes the window while a change cannot be saved, **THEN** the app asks before closing, with the choices "Prøv igen", "Luk uden at gemme" and "Annuller".
- **IF** a save fails, **THEN** the text stays in the field, the save status shows "Ikke gemt" with the error banner, and the app retries the save on the next change or when the user chooses "Prøv igen".

### Keyboard (FR-014)

- Alt+1, Alt+2 and Alt+3: choose or clear Grøn, Gul and Rød for Trivsel; Alt+4, Alt+5 and Alt+6 for Parathed. Only Alt without Ctrl counts, because Windows reports AltGr as Ctrl+Alt, and AltGr+2 types "@" on a Danish keyboard.
- Alt+↓ and Alt+↑: next and previous student, keeping focus in the Trivsel text.
- Alt+F: open the staff picker for the current student's Fokus, also while typing; closing it puts focus back where it was ([staff](staff.md)).
- Alt+A in an action point with text: open the staff picker for its responsible staff, with the student's Fokus staff first under "Elevens fokus"; closing it puts the cursor back in the action point, so Enter moves on. Alt+A does nothing in the empty field. The responsible staff are saved with the entry within the second, as typed text is.
- Tab and Shift+Tab: move through the Trivsel colours, the Trivsel text, the Parathed colours, the Parathed text and the action points.
- Enter in an action point: move to the next action point field, which is the empty last field after the last action point. Backspace in an empty action point other than the last field: remove it and move to the previous one.
- **IF** the user presses Alt+↓ on the last student, **THEN** nothing happens. Alt+↑ on the first student does nothing either.

## 5. Negative Paths & Edge Cases (The "What-Ifs")

### Error Handling

- **Save fails:** as in Saving above. The user can keep typing; nothing typed is discarded, and closing the window asks first.
- **Review date earlier than the latest review, or after today:** the date field shows an error and the review is not started or changed.

### Empty States

- **No reviews yet:** the start view with "Start ny gennemgang".
- **No students who can take part:** "Start ny gennemgang" is disabled with the explanation "Der er ingen elever at gennemgå. Tilføj elever under Elever."

### Boundary Cases

- **Two reviews on the same date:** allowed. The one with the higher creation sequence counts as the newer.
- **Review date in the future:** not allowed. A review is started on the day it is held, so a wrong future date cannot lock earlier reviews or push later reviews forward.
- **A student archived during a review:** stays in this review and can still be recorded.
- **A text or action point at its length limit:** further typing is blocked and the field shows the limit.
- **50 students and 30 reviews in the file:** switching student takes under 200 ms (NFR-01).

### Interruptions

- **App killed or power lost while typing:** at most the last second of typing is lost (NFR-02). On the next start, the review continues as described in "Continue a review later".
- **App closed normally:** pending changes are saved before the window closes. If that save fails, the app asks before closing.

## 6. Interface & Interaction (The "Look and Feel")

### Visual Style

Follows [DESIGN.md](../DESIGN.md): the review screen layout, the student list, the colour picker, the entry editor, the previous entry panel, the status swatches, the save status and the confirmation dialog. The status colours appear here for the first time.

### Layout

As the review screen in [DESIGN.md](../DESIGN.md#layout--spacing): the student list on the left with the progress line above it, and the current student in the main area with the previous entry on the left and the new entry on the right. The colour history strip, placed under the student's name in [DESIGN.md](../DESIGN.md), arrives with milestone 4. Until then, the space is not reserved. The Fokus button and "Alt+F" follow the semester on the name line, which wraps in a narrow window ([staff](staff.md)).

The header navigation gets "Gennemgang" as its first item, before "Elever".

### Copywriting

Danish. The confirmation before starting a new review must show the review date and say that the previous review can no longer be changed afterwards. Intended wording: "Start en ny gennemgang den 9. december 2026? Når den nye gennemgang er startet, kan den forrige ikke længere rettes." with "Start gennemgangen" and "Annuller". The question before closing with unsaved changes: "Noget af det, du har skrevet, er ikke gemt. Hvis du lukker nu, går det tabt." Other wording follows [DESIGN.md](../DESIGN.md#words-and-tone) and is not otherwise contractual.

## 7. Acceptance Criteria (The "Mission Accomplished" Checklist)

- [ ] The user can start a review with a date that defaults to today; a date after today or earlier than the latest review is rejected (FR-010, UC-01)
- [ ] Starting a review shows the date in the confirmation; when a review exists, it also says the previous review becomes read-only; cancelling creates nothing
- [ ] The user can change the latest review's date under the same rules, and the semesters shown follow the new date
- [ ] The review includes exactly the students who were active and had started on the review date, grouped by semester and sorted with Danish rules (FR-011)
- [ ] Students added, restored or archived after the review started do not change its list (FR-011)
- [ ] For each student, the user can record a Trivsel and a Parathed colour and text and several action points (FR-012)
- [ ] The previous entry shown is the student's most recent entry from an earlier review, also when they had no entry in the review just before (FR-013, UC-02)
- [ ] A full review of 5 test students, including action points and one student left without an entry, can be done with the keyboard only (FR-014, FR-016, UC-01)
- [ ] The first action point can always be reached with Tab from the Parathed text, because one empty action point field is always shown
- [ ] AltGr+2 in a text types "@" and does not change a colour
- [ ] Changes are saved without a save action, and the save status shows "Gemmer …" then "Gemt" (FR-015)
- [ ] A student left without colours, texts and action points has no entry (FR-016)
- [ ] An entry with content but no Trivsel colour is kept and marked "Mangler trivsel"
- [ ] Killing the app process one second after typing stops loses nothing; killing it during 10 seconds of continuous typing loses at most the last second (NFR-02)
- [ ] Reopening the app continues the latest review at the first student without a colour
- [ ] Returning to "Gennemgang" from another screen opens the student who was open before
- [ ] When every student has a Trivsel colour, the progress line says so
- [ ] Closing the window while a change cannot be saved asks before closing
- [ ] With 50 students and 30 reviews, switching student takes under 200 ms on the meeting laptop (NFR-01)
- [ ] A failed save keeps the typed text and shows "Ikke gemt" until a save succeeds
- [ ] No text or action point appears in the app log after a full test review
