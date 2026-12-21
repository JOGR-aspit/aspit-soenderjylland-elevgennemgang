# Feature: Individual Reviews

## Open Questions

None.

## 1. Executive Summary

**High-Level Goal:** Store each student's vurdering on its own, with its own date, so the staff can review one student whenever something comes up and still run the meetings where they go through every student.

**Context:** The app was built for the 2 to 3 meetings a semester where the staff go through every student. A review was stored as one thing: a date, the students who took part, and an entry for each of them. On 2026-12-21 the user decided that the app will also be used to review one student as needed, and to look students up between meetings. Each vurdering is now stored by itself and belongs to the student, with its own date. A meeting is no longer stored: it is the vurderinger the staff write that day.

This changes what several features do:

- [review](review.md): Gennemgang shows each current student's latest vurdering, and a new vurdering is started per student ("Start ny vurdering", Alt+N). The meeting's start, its date dialog, its participants and its lock go away. The latest vurdering of each student can still be corrected.
- [overview-and-history](overview-and-history.md): the overview shows each student's own 6 latest vurderinger and the date of their latest. A history lists the student's vurderinger.
- [action-points](action-points.md): Handlinger shows the action points of each current student's latest vurdering.
- [staff](staff.md): the deletion warning lists the action points in current students' latest vurderinger.
- [gdpr](gdpr.md): the PDF lists the student's vurderinger. Deleting a student works as before.
- [trivsel-and-parathed](trivsel-and-parathed.md): both scales work as before, now in each vurdering.

Students, staff, Fokus, saving, backups and the file itself work as before.

**Non-Goals:**

- A record of the meetings, or of which students a meeting skipped. The user accepted on 2026-12-21 that both go: "who did we skip on 9 December?" can only be answered as "who has no vurdering dated 9 December".
- More than one vurdering for a student on the same day. The user decided on one per day.
- Changing a vurdering older than the student's latest (FR-017) and deleting a vurdering (FR-018). Both stay in [BACKLOG.md](../BACKLOG.md).
- Starting a vurdering from a history or from Elever. Both already lead to Gennemgang.
- Marking students whose latest vurdering is old. The overview shows the date, and the staff judge it.
- Choosing a date on Handlinger. FR-031, choosing an earlier review there, was retired on 2026-12-21.

**Requirements Covered:** FR-006, FR-007, FR-010, FR-011, FR-012, FR-013, FR-014, FR-015, FR-016, FR-019, FR-020, FR-021, FR-022, FR-030, FR-051, FR-054, NFR-01, UC-01, UC-02, UC-03, UC-04, UC-05, UC-13.

## 2. Information Architecture (The "Memory Bank")

### User Inputs

- **Start ny vurdering:** per student, the button or Alt+N. Offered when the student has no vurdering dated today.
- **Redigér vurdering:** per student, the button on their latest vurdering.
- **A vurdering's ratings and action points:** as today ([review](review.md), [trivsel-and-parathed](trivsel-and-parathed.md), [staff](staff.md)): a colour and a text for Trivsel and for Parathed, and action points with their responsible staff, with the same limits.
- **Ret dato:** a calendar date for the vurdering open in the editor, once it is stored. It cannot be after today, and it must be after the date of the student's vurdering before it.

### Displayed Data

- **Gennemgang's student list:** every current student who has started by today, grouped by their semester today and sorted by name with Danish rules. Each row shows the colours of the student's vurdering from today, the empty swatch without one, and "Mangler trivsel" when that vurdering has content but no Trivsel colour.
- **Progress:** how many students in the list have a Trivsel colour in a vurdering dated today, for example "I dag har 18 af 25 elever fået en farve for trivsel". With every student done: "I dag har alle 25 elever fået en farve for trivsel".
- **Current student:** name, semester today and Fokus, as today. Then the strips and "Se historik". Beside them, one of two views:
  - **Without the editor:** "Seneste vurdering", the student's latest vurdering with its date, read-only, with "Redigér vurdering". Next to it, "Start ny vurdering" with "Alt+N".
  - **With the editor:** "Forrige vurdering", the vurdering before the one being written, and the editor with the date of the vurdering it holds and "Ret dato".
- **Strips on Gennemgang:** 6 places per scale, holding the student's most recent vurderinger, newest last, with blank places first when there are fewer.
- **Overview rows:** per current student, 6 places per scale for their own most recent vurderinger, newest in the last column, then the date of their latest vurdering and the drop marker.
- **History:** every vurdering of the student, newest first, and a strip of all of them.
- **Handlinger:** per current student, the action points of their latest vurdering, with that vurdering's date and colours.

### Persistent Data

A migration changes the database file:

- **Vurderinger** (the `entries` table): each belongs to a student and has its own date, with its two ratings as today. Action points and their responsible staff belong to a vurdering, as today. A student has at most one vurdering per date. The domain module enforces this; the table has no unique constraint, because files from before this change can hold two on one date.
- **Removed:** the reviews and the review participants. Every vurdering takes its date from the review it was in.
- **The system must NOT persist:** a meeting; which students a meeting skipped; whether a student's editor is open; the date Gennemgang works on. The window keeps what was typed and which editors are open while it is open, as it keeps typed text today.

## 3. The User Journey (Step-by-Step)

### Run a meeting

1. **Entry Point:** The staff meet to go through every student. The typist opens "Gennemgang".
2. **System Response:** The list shows every current student, and the screen opens at the first student without a Trivsel colour today.
3. **Action:** The typist presses Alt+N.
4. **System Response:** The editor opens, dated today, with the student's latest vurdering beside it as "Forrige vurdering". The cursor is in the Trivsel text.
5. **Action:** The typist records both scales and any action points, using the keyboard only, as today.
6. **System Response:** The vurdering is stored at the first change and saved within a second of each change. The student's row shows the colours, and the progress line counts them.
7. **Action:** The typist presses Alt+↓ and then Alt+N for the next student, or moves on without Alt+N to skip a student.
8. **Success State:** Every student the staff discussed has a vurdering dated today. The progress line shows how many have a Trivsel colour.

### Review one student between meetings

1. **Entry Point:** Something has happened with a student, and staff want to record it.
2. **Action:** The user opens "Gennemgang" and chooses the student in the list.
3. **System Response:** The student's latest vurdering shows, with "Start ny vurdering".
4. **Action:** The user chooses "Start ny vurdering" and records the vurdering.
5. **Success State:** The student has a vurdering dated today. The overview, the history and Handlinger show it as the student's latest.

### Look a student up

1. **Entry Point:** A staff member wants to know how a student is doing, with no review planned.
2. **Action:** The user opens "Gennemgang" and moves through the students.
3. **System Response:** Each student shows their latest vurdering, strips and Fokus. Nothing is stored, and the colour shortcuts do nothing without the editor.
4. **Success State:** The user has read what they needed, and the file is unchanged.

### Correct the latest vurdering

1. **Entry Point:** A student's latest vurdering has a mistake, or an action point needs to change.
2. **Action:** The user chooses "Redigér vurdering" on it, or chooses the student's name on Handlinger.
3. **System Response:** The vurdering opens in the editor, with the vurdering before it as "Forrige vurdering". From Handlinger, the cursor is in its first action point.
4. **Action:** The user corrects it.
5. **Success State:** The correction is saved, and every screen shows it.

### Correct a vurdering's date

1. **Entry Point:** A vurdering was written from notes a few days after the conversation, or got the wrong date.
2. **Action:** In the editor, the user chooses "Ret dato" and enters the date.
3. **System Response:** A date after today, or on or before the date of the student's vurdering before it, shows the reason, and nothing changes. Otherwise the date is saved, and the semester shown follows it.
4. **Success State:** The vurdering has the right date. If it no longer has today's date, "Start ny vurdering" is offered for the student again.

### Continue after a break or a restart

1. **Entry Point:** The meeting goes on after a break, or the typist opens the app again the same day.
2. **System Response:** A student whose latest vurdering is dated today opens with it in the editor, as it was saved. While the window stays open, every editor the typist opened stays open, with what was typed.
3. **Success State:** The typist carries on where the meeting left off.

### Read the action points after a meeting

1. **Entry Point:** At the end of a meeting, the typist opens "Handlinger".
2. **System Response:** The list shows the action points of each current student's latest vurdering, each group with its date. After a meeting, that is the meeting's action points, plus the older ones of students the meeting skipped, with their dates.
3. **Success State:** The staff confirm who does what.

### Open a file from before this change

1. **Entry Point:** The user opens a file made with an earlier version.
2. **System Response:** A backup is made, and the migration gives every entry its review's date. Nothing a student was rated on, wrote or agreed is lost.
3. **Success State:** The file opens. The overview, the histories and Handlinger show the same vurderinger, now per student.

## 4. Logical Constraints (The "Rules of the Road")

### Who is on Gennemgang

- **IF** a student is current and has started by today, **THEN** they are in Gennemgang's list, grouped by their semester today and sorted by name.
- **IF** a student is archived or has not started, **THEN** they are not in the list. Their vurderinger stay in their history.
- **IF** a student is added, archived or restored, **THEN** the list follows the next time the screen is read. While the screen is open, the list never reorders.

### Starting a vurdering

- **IF** the student has no vurdering dated today, **THEN** "Start ny vurdering" and Alt+N open an empty editor dated today.
- **IF** the student's latest vurdering is dated today, **THEN** the student always opens with it in the editor, and "Start ny vurdering" is not offered. A student has at most one vurdering a day.
- **IF** the first colour, text or action point is entered in a new editor, **THEN** the vurdering is stored with the editor's date and becomes the student's latest.
- **IF** nothing is entered in a new editor, **THEN** nothing is stored. The editor stays open for that student while the window is open. After that, the student shows their latest vurdering again.
- **IF** every colour, text and action point of a vurdering is cleared, **THEN** it is deleted, as an entry is today, and the vurdering before it is the student's latest again.

### Which vurdering can change

- **IF** a vurdering is the student's latest, **THEN** it can be changed: "Redigér vurdering" opens it in the editor.
- **IF** a vurdering is older than the student's latest, **THEN** it is read-only, and the core refuses a change to it.
- **IF** the editor holds the student's latest vurdering and the user starts a new one, **THEN** the latest becomes read-only once the new one is stored.

### Dates

- **IF** a vurdering is started, **THEN** it gets the core's date from when the screen was read.
- **IF** the user changes the date of the vurdering in the editor, **THEN** the date must not be after today, and must be after the date of the student's vurdering before it. Otherwise the reason shows and nothing changes.
- **IF** the date changes, **THEN** the vurdering keeps everything in it, and its semester follows the new date.
- **IF** the vurdering in the editor is not stored, because nothing is typed in it yet or everything in it was cleared, **THEN** "Ret dato" is not offered.

### Previous vurdering (FR-013)

- **IF** the editor holds a new vurdering, **THEN** "Forrige vurdering" is the student's latest stored vurdering.
- **IF** the editor holds the student's latest vurdering, **THEN** "Forrige vurdering" is the one before it.
- **IF** two vurderinger of a student share a date, which only a file from before this change can hold, **THEN** the one stored later counts as the newer.

### Colour strips

- **IF** a strip is shown on Gennemgang or the overview, **THEN** it has 6 places for the student's most recent vurderinger, newest last, and blank places first for a student with fewer.
- **IF** the editor is open on Gennemgang, **THEN** the strip's last place is the vurdering in the editor and follows the colours as they are chosen. For a new vurdering, the 5 most recent stored vurderinger come before it.
- **IF** a vurdering has no colour on a scale, **THEN** its place on that scale shows the empty swatch. A place without a vurdering is blank.
- **IF** a history is shown, **THEN** its strip holds every vurdering of the student, oldest first.
- The core decides which vurderinger a strip shows. The interface adds only the swatch of the vurdering in the editor.

### Overview (FR-021, FR-022)

- **IF** the overview is shown, **THEN** each current student's row holds their own 6 most recent vurderinger. The columns no longer stand for one date, so there are no dates above them; each swatch's accessible name and tooltip give its scale, colour and date.
- **IF** a student has a vurdering, **THEN** their row shows the date of the latest. Without one, the place is empty.
- **IF** a student's most recent vurdering with a colour on the scale shown is worse than the one before it with a colour on that scale, **THEN** they are marked "Faldet", as today. A colour saved on Gennemgang counts straight away.

### History (FR-020)

- **IF** a history is shown, **THEN** it lists every vurdering of the student, newest first, with its date, both ratings and its action points.
- **IF** a student's PDF is saved, **THEN** it lists the same vurderinger, each with the semester on its date (FR-006).

### Handlinger (FR-030, FR-054)

- **IF** Handlinger is shown, **THEN** it lists the action points of each current student's latest vurdering, whatever its date.
- **IF** a student's latest vurdering has no action points, **THEN** the student is not listed, even if an older vurdering has some.
- **IF** a student is archived, **THEN** they are not listed.
- **IF** the list is read by student, **THEN** the groups follow Gennemgang's order, by semester today and then by name, each with the vurdering's two swatches and its date.
- **IF** the list is read by staff member, **THEN** it holds the same action points, grouped as today.
- **IF** the user chooses a student's name, **THEN** Gennemgang opens at the student with their latest vurdering in the editor, also in place of a new vurdering with nothing typed in it; one with something typed stays open.
- **IF** the user chooses a student's name, **THEN** Gennemgang opens at that student with their latest vurdering in the editor and the cursor in its first action point.

### Deleting a staff member (FR-051)

- **IF** a staff member is deleted, **THEN** the question lists the action points in current students' latest vurderinger they are responsible for, and counts the others: those in older vurderinger and those of former students.

### Files from before this change

- **IF** a file from before this change is opened, **THEN** every entry keeps its review's date, both ratings, its action points and their responsible staff, and the reviews and their participants are removed. A backup is made first, as before any migration.
- **IF** a student took part in a review without an entry, **THEN** nothing of that is kept.
- **IF** a student has entries in two reviews on the same date, **THEN** both are kept, and the one from the review started later counts as the newer.

### Saving (FR-015)

- Saving works as [review](review.md#saving-fr-015-nfr-02) describes: each change is sent within a second; pending changes are sent before the user changes student, changes screen or closes the window; a failure shows "Ikke gemt" with the banner, and closing the window asks first.
- **IF** a vurdering is saved, **THEN** the save names the student, the vurdering's date and whether the screen has it stored, so a save sent twice leaves the same result, and a new vurdering never overwrites one of the same date that a file from before this change holds.
- **IF** something typed for the student is not saved yet, **THEN** "Start ny vurdering" and "Ret dato" save it first. If that fails, they do not go ahead, and a notice says why.

### Keyboard (FR-014)

- Alt+N: "Start ny vurdering" for the current student, when it is offered. It does nothing otherwise.
- Alt+↓ and Alt+↑: next and previous student. The cursor goes to the Trivsel text when that student's editor is open, and otherwise to "Start ny vurdering".
- Alt+1 to Alt+6, Alt+A and the editor's keys work as today while the editor is open, and do nothing without it. Alt+F and Alt+H work in both views.

## 5. Negative Paths & Edge Cases (The "What-Ifs")

### Error Handling

- **A save fails:** as today. The typed text stays, "Ikke gemt" shows until a save succeeds, and the save is sent again with the next change or with "Prøv igen".
- **A date is refused:** the date field shows the reason, and the vurdering keeps its date.
- **Starting or changing a date while something cannot be saved:** nothing starts and the date does not change. A notice asks the user to choose "Prøv igen" at the top first.
- **A save to a vurdering that is no longer the student's latest:** only a mistake in the interface can send one. The core refuses it as a failure, which shows as "Ikke gemt".
- **A read fails:** each screen shows the problem with "Prøv igen", as today.

### Empty States

- **No current students who have started:** Gennemgang says "Der er ingen elever at gennemgå. Tilføj elever under Elever."
- **A student without vurderinger:** Gennemgang shows "Ingen vurderinger endnu" in place of the latest vurdering, with "Start ny vurdering". The editor's previous side says "Ingen tidligere vurdering". A history says "Ingen vurderinger endnu", and the PDF says "Eleven har ingen vurderinger endnu".
- **No vurderinger in the file:** the overview shows the students with blank places and says "Ingen vurderinger endnu." Handlinger says "Ingen vurderinger endnu".
- **No action points in any current student's latest vurdering:** Handlinger says "Ingen handlinger", with the hint that action points are written for each student under Gennemgang.

### Boundary Cases

- **Two vurderinger of one student on one date:** only in a file from before this change. Both show in the history, and the one stored later counts as the newer everywhere.
- **The window is open past midnight:** Gennemgang keeps the date it read until it is read again, for example after the user visits another screen. A new vurdering gets the date the screen shows; one with nothing typed in it is forgotten once the screen is read on a later day.
- **A student archived during a meeting:** the student leaves Gennemgang's list and Handlinger the next time they are read. Their vurderinger stay in their history.
- **A start term moved to after today:** the student leaves Gennemgang's list until they start, and the overview shows them under "Starter senere" with their vurderinger. On Handlinger their name is plain text, because Gennemgang cannot open them.
- **Fewer than 6 vurderinger:** blank places first, so the newest colours line up across students and "Se historik" stays in place.
- **A student or staff member deleted while the screen remembers typing:** the window forgets them, as today.
- **50 students with 30 meetings' worth of vurderinger and individual vurderinger between meetings:** each screen opens, and switching student takes, under 200 ms (NFR-01).

### Interruptions

- **App killed while typing:** at most the last second is lost (NFR-02). On the next start, a vurdering dated today opens in the editor.
- **"Start ny vurdering" chosen, then the app closed without typing:** nothing was stored, and the student shows their latest vurdering.
- **Window closed with a change waiting:** saved first. If the save fails, the app asks, as today.

## 6. Interface & Interaction (The "Look and Feel")

### Visual Style

Follows [DESIGN.md](../DESIGN.md): the review screen, the student list, the entry editor, the previous entry, the colour history strip, the status swatch, buttons, the overview table, the action point list and the empty states. The Start Review Dialog goes. The Review Date Dialog stays, now for one vurdering. The build updates DESIGN.md: the word list, the review screen layout, these components, the overview, the history and the Student PDF.

### Layout

- **Gennemgang:** the title row holds "Gennemgang" only. The student list and the name line stay as today.
  - **Left column:** the strips and "Se historik", then the read-only panel: "Seneste vurdering" without the editor, "Forrige vurdering" with it. "Redigér vurdering" (quiet, pencil icon) sits in the title row of "Seneste vurdering".
  - **Right column without the editor:** a panel titled "Ny vurdering" with "Start ny vurdering" (primary, add icon), its shortcut "Alt+N" beside it, and a hint that the vurdering gets today's date.
  - **Right column with the editor:** the editor takes the panel's place. After its title, on the same line, come its date and the quiet "Ret dato" button, so the editor still fits at 1920 × 1080 ([staff](staff.md) AC-20). A title that names the date ("Vurdering fra 12. august 2026") is not followed by the date again.
  - **What moves:** starting a new vurdering changes only the left panel's title and the right panel's content, so the room's eyes stay where they were.
- **Overview:** the header row has "Elev", the swatch columns without dates, and "Seneste vurdering". The date of each student's latest vurdering is short (09-12-2026), so the column stays narrow.
- **History:** as today, without "Ingen vurdering i denne gennemgang".
- **Handlinger:** the heading "Handlinger" with the count, and the line "Fra hver elevs seneste vurdering". Each student group has the vurdering's date after the name, in `body-sm` `on-surface-variant`.

### Copywriting

Danish, following [DESIGN.md](../DESIGN.md#words-and-tone). "Gennemgang" now means a meeting where the staff go through the students, which the app does not store. "Vurdering" is one student's record with its date. Wording is not contractual beyond this intent:

- **Start button:** "Start ny vurdering", with "Alt+N".
- **Edit button:** "Redigér vurdering".
- **Read-only panel:** "Seneste vurdering" without the editor, "Forrige vurdering" with it.
- **Editor title:** "Ny vurdering" for a vurdering dated today, otherwise "Vurdering fra 12. august 2026".
- **Progress line:** "I dag har 18 af 25 elever fået en farve for trivsel", or "I dag har alle 25 elever fået en farve for trivsel".
- **Deletion warning:** "Karen Søgaard er ansvarlig for disse handlinger fra elevernes seneste vurderinger:".
- **Refused start:** "Det, du har skrevet om eleven, er ikke gemt endnu. Vælg Prøv igen øverst, før du starter en ny vurdering."

## 7. Acceptance Criteria (The "Mission Accomplished" Checklist)

- **AC-1:** A file from before this change opens with every entry kept: its review's date, both ratings, its action points and their responsible staff. A backup is made before the migration, and the file has no reviews or participants afterwards.
- **AC-2:** In a file from before this change, a student with entries in two reviews on one date keeps both, and the one from the review started later is their latest.
- **AC-3:** Gennemgang lists every current student who has started by today, grouped by semester today and sorted with Danish rules, without starting anything first (FR-011, UC-01).
- **AC-4:** Opening a student who has no vurdering today shows their latest vurdering with its date, their strips and their Fokus. The file is unchanged, and Alt+1 to Alt+6 do nothing (FR-019, UC-13).
- **AC-5:** "Start ny vurdering" and Alt+N open an empty editor dated today, with the latest vurdering beside it as "Forrige vurdering". The vurdering is stored at the first change without a save action, and moving on without a change stores nothing (FR-010, FR-012, FR-013, FR-015, FR-016, UC-02).
- **AC-6:** A student whose latest vurdering is dated today opens with it in the editor. "Start ny vurdering" is not offered for them, and the core refuses a second vurdering for them that day (FR-019).
- **AC-7:** "Redigér vurdering" opens the student's latest vurdering in the editor, with the vurdering before it as "Forrige vurdering". The core refuses a change to an older vurdering (FR-013, FR-019).
- **AC-8:** Starting a new vurdering while the student's open vurdering has a change that cannot be saved starts nothing and shows the notice.
- **AC-9:** The list's swatches show the colours of today's vurderinger, with "Mangler trivsel" where it applies. The progress line counts students with a Trivsel colour today and says when all have one.
- **AC-10:** Gennemgang's strips have 6 places with the student's most recent vurderinger, and the last place follows the colours chosen in the editor.
- **AC-11:** A meeting of 5 test students can be done with the keyboard only: Alt+N, both scales, action points with responsible staff, and one student skipped. Going back to a student shows their editor with what was typed (FR-014, UC-01).
- **AC-12:** Reopening the app on the same day opens Gennemgang at the first student without a Trivsel colour today, and students with a vurdering today open with it in the editor.
- **AC-13:** "Ret dato" moves the latest vurdering to a date not after today and after the vurdering before it. Any other date shows the reason and changes nothing. The semester shown follows the new date (FR-010).
- **AC-14:** Each overview row shows the student's own 6 most recent vurderinger, newest in the last column, with blank places first. Each swatch names its scale, colour and date (FR-021, UC-03).
- **AC-15:** Each overview row shows the date of the student's latest vurdering (FR-021).
- **AC-16:** The drop marker compares the student's two most recent vurderinger with a colour on the scale shown, and a colour saved on Gennemgang shows in the overview straight away (FR-022).
- **AC-17:** A history and the student's PDF list every vurdering, newest first, with no "Ingen vurdering i denne gennemgang". The history's strip holds every vurdering (FR-020, FR-006, UC-04).
- **AC-18:** Handlinger lists the action points of each current student's latest vurdering, in Gennemgang's order, each group with the vurdering's date and swatches. Students whose latest vurdering has none, and former students, are left out (FR-030, UC-05).
- **AC-19:** "Vis efter: Medarbejder" groups the same action points per staff member (FR-054).
- **AC-20:** Choosing a student's name on Handlinger opens Gennemgang at that student, with their latest vurdering in the editor and the cursor in its first action point.
- **AC-21:** The question before deleting a staff member lists the action points in current students' latest vurderinger they are responsible for, and counts the rest (FR-051).
- **AC-22:** Deleting a student removes every vurdering, action point and responsibility of theirs, and the file holds no trace of their text (FR-007).
- **AC-23:** On the example file, the core reads Gennemgang, a history and the overview, and saves a vurdering, each in well under 200 ms in a release build (NFR-01).
- **AC-24:** The example file holds 50 made-up students with 30 meetings and individual vurderinger between meetings for some students. The README describes it.

## 8. Build Order

The feature fits [ARCHITECTURE.md](../ARCHITECTURE.md) as it stands: every new rule lives in the domain module, and each screen's reads stay in its service. The data model and two decisions change in step 4. The screens that only read switch to per-student reads first, through a join with the reviews, while Gennemgang still runs meetings. The migration then removes the reviews in one step, together with Gennemgang. Each step brings the specs and the DESIGN.md sections of the screens it changes up to date, as the staff build did for [review](review.md).

1. Overview per student: `services::strips` reads every vurdering's colours with its date in one query and builds each student's strip from their own vurderinger, the most recent chosen in `domain::history`. The overview gets no column dates, the latest date per row, and the strips aligned right. The review screen's strip leaves out the student's vurdering in the latest review, which the interface adds as today. ARCHITECTURE.md's "Strips are built in one place from one read" says "per student". Delivers AC-14, AC-15 and AC-16. Handles Overview, Colour strips for the overview, fewer than 6 vurderinger, and no vurderinger in the file for the overview.
2. History and PDF per vurdering: the history reads the student's vurderinger instead of the reviews they took part in, and the interface and the PDF text lose "Ingen vurdering i denne gennemgang". Delivers AC-17. Handles History, and a student without vurderinger in a history and the PDF.
3. Handlinger and the staff deletion warning per student: the action point service reads each current student's latest vurdering, and `domain::staff` tells the latest vurderinger from the rest by vurdering, not by review. The list by student shows each group's date, and the question's wording drops the review's date. Choosing a name still opens the review screen as today, until step 5. Delivers AC-18, AC-19 and AC-21. Handles Handlinger except choosing a name, Deleting a staff member, no action points, and no vurderinger in the file for Handlinger.
4. Gennemgang per student, and the migration:
   - **Migration:** it rebuilds the tables that hang off `entries` so each entry has its student and date, keeping every ID, and drops the reviews and the participants. Foreign keys stay on while it runs.
   - **Domain:** who is on Gennemgang, one vurdering per day, which vurdering can change (the latest, only today's from the interface until step 5), and today's progress.
   - **Core:** a page with each student's latest vurdering and the one before it. Saves name the student and the date, and answer with the student list. The reads from steps 1 to 3 switch from the join to the entry's own date.
   - **Interface:** Gennemgang without the start dialog and the review's "Ret dato", with the two views, Alt+N and the editor kept per student while the window is open.
   - **Example file:** written again with meetings and individual vurderinger, and the timing test runs on it.
   - **ARCHITECTURE.md:** a new data model, and the decision "Only the latest review can change" becomes "Only a student's latest vurdering can change". A new decision says vurderinger are stored per student with their date: a table of meetings was ruled out because the user wants none kept, and one per day is a domain rule without a unique constraint because older files can hold two on a date. The list of business rules is updated.
   - **DESIGN.md:** the word list is updated.

   Delivers AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-9, AC-10, AC-11, AC-12, AC-22, AC-23 and AC-24. Handles Files from before this change, Who is on Gennemgang, Starting a vurdering, Previous vurdering, Colour strips on Gennemgang, Saving, Keyboard, a failed save, a save to a vurdering that is no longer the latest, a failed read, no current students who have started, a student without vurderinger on Gennemgang, two vurderinger of one student on one date, the window open past midnight, a student archived during a meeting, a start term moved after today, a student or staff member deleted while the screen remembers typing, 50 students, and all three interruptions.
5. Redigér vurdering: the latest vurdering of any date opens in the editor, and saves to it are allowed. "Start ny vurdering" saves what is typed for the student first and refuses when it cannot. Choosing a name on Handlinger opens the latest vurdering in the editor at its first action point. Delivers AC-7, AC-8 and AC-20. Handles Which vurdering can change, choosing a name on Handlinger, and starting while something cannot be saved.
6. Ret dato for the vurdering in the editor, with the date rules in the domain module and the Review Date Dialog reworded for one vurdering. The README's text, keyboard table and screenshots are brought up to date. Delivers AC-13. Handles Dates, a refused date, and changing a date while something cannot be saved.
