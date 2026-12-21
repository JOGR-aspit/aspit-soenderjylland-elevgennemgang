# Feature: Running a Review

## Open Questions

None.

## 1. Executive Summary

**High-Level Goal:** Let the typist run a review meeting in the app, and let staff review one student between meetings: go through the students one by one and record a vurdering for each, a Trivsel and a Parathed rating (a colour and a text each) and action points, using the keyboard only, with the student's latest vurdering in view and nothing lost if the app stops.

**Context:** Milestone 3 in [TODO.md](../TODO.md) and the core of the product ([CONCEPT.md](../CONCEPT.md#1-fast-recording-during-the-meeting)). It takes its students and semesters from [students](students.md). The overview and history (milestone 4) and the action point overview (milestone 5) read the entries it records.

**Two scales:** [trivsel-and-parathed](trivsel-and-parathed.md) split the one colour and summary into two ratings, Trivsel and Parathed, each with a colour and a text. This spec describes the review with both; the details of the second scale are in that spec.

**Individual reviews:** since [individual-reviews](individual-reviews.md), each vurdering belongs to one student with its own date, and a meeting is not stored: it is the vurderinger the staff write that day. Gennemgang lists every current student with their latest vurdering, and a new vurdering is started per student with "Start ny vurdering". The meeting's start, its date dialog, its participants and its lock are gone. That spec owns the details; this one describes the screen as it is now.

**Colour graph:** since [colour-graph](colour-graph.md), the strips in the left column are a Trivsel graph above a Parathed graph of the student's last 12 months over one axis, with "Se historik" under them; the vurdering in the editor is a point at its date that follows the colours as they are chosen. That spec owns the graphs.

**Non-Goals:**

- The colour history strip and links to a student's history on the review screen. Milestone 4 adds both.
- Changing a vurdering older than the student's latest (FR-017), and deleting a vurdering (FR-018). Both are in [BACKLOG.md](../BACKLOG.md).
- A record of the meetings, or of which students a meeting skipped, and more than one vurdering for a student on one day ([individual-reviews](individual-reviews.md)).
- Deadlines or completion of action points ([CONCEPT.md](../CONCEPT.md#out-of-scope-mvp)). Each action point's responsible staff come from [staff](staff.md).
- Backups. Milestone 6 adds them.

**Requirements Covered:** FR-010, FR-011, FR-012, FR-013, FR-014, FR-015, FR-016, FR-019, NFR-01, NFR-02, UC-01, UC-02, UC-13.

## 2. Information Architecture (The "Memory Bank")

### User Inputs

- **Start ny vurdering:** per student, the button or Alt+N. Offered when the student has no vurdering dated today. The vurdering gets the date the screen was read on.
- **Redigér vurdering:** per student, the button on their latest vurdering, whatever its date.
- **Ret dato:** a calendar date for the vurdering in the editor, once it is stored. It cannot be after today, and it must be after the date of the student's vurdering before it.
- **Colour:** one of Grøn, Gul and Rød, or none.
- **Trivsel and Parathed:** for each scale a colour (as above) and a text, free text up to 2,000 characters with line breaks. Parathed may be left out.
- **Action points:** zero or more lines of free text, each up to 300 characters, in the order typed, each with zero or more responsible staff ("Ansvarlig", [staff](staff.md)), chosen in the staff picker from the Ansvarlig button after the field or with Alt+A in it. The editor always ends with one empty action point field, which is never saved and has no Ansvarlig button, though its place is kept.

### Displayed Data

- **Student list:** every current student who has started by today, grouped by their semester today (semester 1 first) and sorted by name with Danish rules within each group. Each row shows the colours of the student's vurdering from today, the empty swatch without one, and "Mangler trivsel" when that vurdering has content but no Trivsel colour.
- **Progress:** "I dag har 18 af 25 elever fået en farve for trivsel" above the student list. When every student in the list has a Trivsel colour today, it reads "I dag har alle 25 elever fået en farve for trivsel". Parathed does not count. This is how a meeting shows as complete; there is no separate finish step.
- **Current student:** name and semester ("Mads Hansen · 3. semester"), then the staff with Fokus on them on the Fokus button, with its shortcut "Alt+F" ([staff](staff.md)). Fokus is what holds now, not part of a vurdering; each tick in its picker is saved at once.
- **Without the editor:** "Seneste vurdering", the student's latest vurdering with its date, both colours and texts, and action points, each followed by the chips of its responsible staff, read-only, with "Redigér vurdering"; "Ingen vurderinger endnu" without one. Beside it, "Start ny vurdering" with "Alt+N" and the date the vurdering gets.
- **With the editor:** "Forrige vurdering", the vurdering before the one in the editor, or "Ingen tidligere vurdering"; and the editor, titled "Ny vurdering" for a vurdering dated today and otherwise "Vurdering fra 12. august 2026", with the date of a vurdering dated today and "Ret dato" after the title, on its line. With the latest of an earlier day in it, "Start ny vurdering" and "Alt+N" follow.
- **Save status:** "Gemt" or "Gemmer …" in the header, as in [DESIGN.md](../DESIGN.md#save-status).

### Persistent Data

- **Vurderinger** (the `entries` table): each belongs to a student and has its own date, with a colour (red, yellow, green or none) and a text for each scale. Stored at the first change in a new vurdering. A student has at most one a day ([individual-reviews](individual-reviews.md)).
- **Action points:** text and position, belonging to a vurdering.

Deleting a student removes their vurderinger and action points. [ARCHITECTURE.md](../ARCHITECTURE.md#1-system-shape) describes the cascade.

- **The system must NOT persist** empty action points; a vurdering with no colours, no texts and no action points; a meeting; which editors are open; or the date the screen works on.

## 3. The User Journey (Step-by-Step)

### Start a vurdering

1. **Entry Point:** The user selects "Gennemgang" in the header. This is the app's start screen.
2. **System Response:** The list shows every current student who has started, and the screen opens at the first student without a Trivsel colour today, with their latest vurdering and "Start ny vurdering". Nothing is stored.
3. **Action:** The user presses Alt+N or chooses "Start ny vurdering".
4. **System Response:** The editor opens, dated today, with the student's latest vurdering beside it as "Forrige vurdering", and the cursor in the Trivsel text.
5. **Success State:** The vurdering is stored at the first change, with that date.

### Correct the latest vurdering

1. **Entry Point:** A student's latest vurdering has a mistake, or an action point needs to change.
2. **Action:** The user chooses "Redigér vurdering" on it, or chooses the student's name on Handlinger.
3. **System Response:** The vurdering opens in the editor, with the vurdering before it as "Forrige vurdering" and the cursor in the Trivsel text, or from Handlinger in its first action point.
4. **Success State:** The correction is saved within the second, and every screen shows it.

### Correct a vurdering's date

1. **Entry Point:** A vurdering was written from notes a few days after the conversation, or got the wrong date.
2. **Action:** In the editor, the user chooses "Ret dato" and enters the date.
3. **System Response:** A date after today, or on or before the date of the student's vurdering before it, shows the reason, and nothing changes. Otherwise the date is saved, and the semester the history and the PDF give the vurdering follows it.
4. **Success State:** The vurdering has the right date. If it no longer has today's date, "Start ny vurdering" is offered for the student again.

### Record a student

1. **Entry Point:** A student is open on the review screen.
2. **Action:** The user presses Alt+1, Alt+2 or Alt+3 to choose Grøn, Gul or Rød for Trivsel, and Alt+4, Alt+5 or Alt+6 for Parathed, from anywhere on the screen, including while typing.
3. **Action:** The user types the Trivsel text and, where it applies, the Parathed text.
4. **Action:** The user tabs to the empty action point field, types an action point and presses Enter to move to the next empty field, as [DESIGN.md](../DESIGN.md#entry-editor) describes.
5. **System Response:** Each change reaches the core at most one second after it was typed, also while the user keeps typing. The save status shows "Gemmer …", then "Gemt".
6. **Action:** The user presses Alt+↓.
7. **System Response:** Any pending change is saved and the next student opens, with focus in the Trivsel text when their editor is open and otherwise on "Start ny vurdering". Alt+↑ goes back one student.
8. **Success State:** The student's row in the list shows the chosen colour.

### Leave a student without a vurdering

1. **Entry Point:** A student is open and the staff decide not to discuss them this time.
2. **Action:** The user presses Alt+↓ without Alt+N, or after Alt+N without choosing a colour or typing.
3. **Success State:** Nothing is stored, and the student's row keeps the empty swatch (FR-016). An editor opened without a change stays open for that student while the window is open.

### Continue a review later

1. **Entry Point:** The user opens the app again the same day, for example after a break on the full-day meeting.
2. **System Response:** "Gennemgang" opens the first student in the list who has no Trivsel colour today, or the first student if every student has one. A student whose latest vurdering is dated today opens with it in the editor.
3. **Success State:** The user carries on where the meeting left off.

### Return from another screen

1. **Entry Point:** During a session, the user leaves the review screen for "Overblik", "Handlinger", "Elever" or a history, and then selects "Gennemgang" again.
2. **System Response:** The review screen opens at the student who was open when the user left, with focus where that student starts. If that student has since been deleted, it opens the next student in the list, or the previous one if the deleted student was last. Every editor that was open is open again, with what was typed.
3. **Success State:** The meeting continues exactly where it was.

### Finish a review

There is no separate finish step. A meeting is done when the staff have been through the list, and the progress line shows when every student has a Trivsel colour today. Each student's latest vurdering stays open for corrections.

## 4. Logical Constraints (The "Rules of the Road")

### Who is on Gennemgang (FR-011)

- **IF** a student is current (not archived) and their start month is on or before today, **THEN** they are in the list.
- **IF** a student is added, archived or restored, or their start term changes, **THEN** the list follows the next time the screen is read. While the screen is open, the list never reorders.
- **IF** a student is renamed, **THEN** the screen shows the new name the next time it is read.
- **IF** a student is deleted permanently ([gdpr](gdpr.md)), **THEN** they disappear from the list, and today's progress count changes.

### Starting and changing a vurdering (FR-019)

- **IF** the student has no vurdering dated today, **THEN** "Start ny vurdering" and Alt+N open an empty editor dated today.
- **IF** the student's latest vurdering is dated today, **THEN** they always open with it in the editor, and "Start ny vurdering" is not offered.
- **IF** a vurdering is the student's latest, **THEN** it can be changed, whatever its date: "Redigér vurdering" opens it in the editor.
- **IF** a vurdering is older than the student's latest, **THEN** it is read-only, and the core refuses a change to it. Changing it is FR-017 in [BACKLOG.md](../BACKLOG.md).
- **IF** the user changes the date of the vurdering in the editor, **THEN** the date must not be after today, and must be after the date of the student's vurdering before it. The vurdering keeps everything in it. "Ret dato" is not offered before the vurdering is stored, and what was typed is saved first.
- **IF** the editor holds the student's latest vurdering of an earlier day and the user starts a new one, **THEN** what was typed in the latest is saved first, and the new vurdering opens beside it. If that save fails, nothing starts, and a notice says why. The latest becomes read-only once the new one is stored.

### Previous vurdering (FR-013)

- **IF** the editor holds a new vurdering, **THEN** "Forrige vurdering" is the student's latest stored vurdering.
- **IF** the editor holds the student's latest vurdering, **THEN** "Forrige vurdering" is the one before it.
- **IF** two vurderinger of a student share a date, which only a file from before individual reviews can hold, **THEN** the one stored later counts as the newer.

### Colour and entries (FR-012, FR-016)

- **IF** the user presses the shortcut of the colour already chosen, **THEN** the colour is cleared.
- **IF** a vurdering has content but no Trivsel colour, **THEN** it is kept, and the student list shows "Mangler trivsel" for that student. Overview and history treat it as having no colour.
- **IF** the user clears both colours, both texts and all action points of a vurdering, **THEN** it is deleted, and the vurdering before it is the student's latest again.
- **IF** an action point field other than the last one is empty when the user leaves it, **THEN** it is removed.
- **IF** the user types in the last, empty action point field, **THEN** it becomes an action point and a new empty field appears below it. The editor therefore always ends with exactly one empty field.

### Saving (FR-015, NFR-02)

- **IF** a change is typed, **THEN** it is sent to the core at most one second later, even if the user keeps typing without a pause. The save names the student and the vurdering's date, so a save sent twice leaves the same result.
- **IF** the user changes student, changes screen or closes the window, **THEN** any pending change is saved first.
- **IF** the user closes the window while a change cannot be saved, **THEN** the app asks before closing, with the choices "Prøv igen", "Luk uden at gemme" and "Annuller".
- **IF** a save fails, **THEN** the text stays in the field, the save status shows "Ikke gemt" with the error banner, and the app retries the save on the next change or when the user chooses "Prøv igen".

### Keyboard (FR-014)

- Alt+1, Alt+2 and Alt+3: choose or clear Grøn, Gul and Rød for Trivsel; Alt+4, Alt+5 and Alt+6 for Parathed. Only Alt without Ctrl counts, because Windows reports AltGr as Ctrl+Alt, and AltGr+2 types "@" on a Danish keyboard.
- Alt+N: "Start ny vurdering" for the current student, when it is offered, also while the latest vurdering of an earlier day is in the editor. It does nothing otherwise.
- Alt+↓ and Alt+↑: next and previous student. The cursor goes to the Trivsel text when that student's editor is open, and otherwise to "Start ny vurdering".
- Alt+1 to Alt+6, Alt+A and the editor's keys work while the editor is open, and do nothing without it. Alt+F and Alt+H work in both views.
- Alt+F: open the staff picker for the current student's Fokus, also while typing; closing it puts focus back where it was ([staff](staff.md)).
- Alt+A in an action point with text: open the staff picker for its responsible staff, with the student's Fokus staff first under "Elevens fokus"; closing it puts the cursor back in the action point, so Enter moves on. Alt+A does nothing in the empty field. The responsible staff are saved with the entry within the second, as typed text is.
- Tab and Shift+Tab: move through the Trivsel colours, the Trivsel text, the Parathed colours, the Parathed text and the action points.
- Enter in an action point: move to the next action point field, which is the empty last field after the last action point. Backspace in an empty action point other than the last field: remove it and move to the previous one.
- **IF** the user presses Alt+↓ on the last student, **THEN** nothing happens. Alt+↑ on the first student does nothing either.

## 5. Negative Paths & Edge Cases (The "What-Ifs")

### Error Handling

- **Save fails:** as in Saving above. The user can keep typing; nothing typed is discarded, and closing the window asks first.
- **A save to a vurdering that is no longer the student's latest:** only a mistake in the interface can send one. The core refuses it as a failure, which shows as "Ikke gemt".
- **A refused date:** the date field shows the reason, and the vurdering keeps its date.
- **Changing a date while what was typed cannot be saved:** the date does not change, and the dialog asks the user to choose "Prøv igen" at the top first.
- **Starting a new vurdering while what was typed in the latest cannot be saved:** nothing starts. A notice says "Det, du har skrevet om eleven, er ikke gemt endnu. Vælg Prøv igen øverst, før du starter en ny vurdering."

### Empty States

- **No current students who have started:** "Der er ingen elever at gennemgå", with "Tilføj elever under Elever."
- **A student without vurderinger:** "Ingen vurderinger endnu" in place of the latest vurdering, with "Start ny vurdering"; beside a new vurdering, "Ingen tidligere vurdering".

### Boundary Cases

- **The window is open past midnight:** the screen keeps the date it read until it is read again, for example after the user visits another screen. A new vurdering gets the date the screen shows.
- **A student archived during a meeting:** leaves the list the next time it is read. Their vurderinger stay in their history.
- **A text or action point at its length limit:** further typing is blocked and the field shows the limit.
- **50 students with 30 meetings' worth of vurderinger and more between them:** the screen opens, and switching student takes, under 200 ms (NFR-01).

### Interruptions

- **App killed or power lost while typing:** at most the last second of typing is lost (NFR-02). On the next start, a vurdering dated today opens in the editor.
- **"Start ny vurdering" chosen, then the app closed without typing:** nothing was stored, and the student shows their latest vurdering.
- **App closed normally:** pending changes are saved before the window closes. If that save fails, the app asks before closing.

## 6. Interface & Interaction (The "Look and Feel")

### Visual Style

Follows [DESIGN.md](../DESIGN.md): the review screen layout, the student list, the colour picker, the entry editor, the previous entry panel, the status swatches, the save status and the confirmation dialog. The status colours appear here for the first time.

### Layout

As the review screen in [DESIGN.md](../DESIGN.md#layout--spacing): the title "Gennemgang", the student list on the left with the progress line above it, and the current student in the main area: the colour history strips and the stored vurdering on the left, and on the right the editor, or "Start ny vurdering" in its place. Starting a vurdering changes only the left panel's title and the right panel's content. The Fokus button and "Alt+F" follow the semester on the name line, which wraps in a narrow window ([staff](staff.md)).

The header navigation gets "Gennemgang" as its first item, before "Elever".

### Copywriting

Danish. "Start ny vurdering" with "Alt+N"; "Seneste vurdering" without the editor and "Forrige vurdering" with it; the editor's title "Ny vurdering". The question before closing with unsaved changes: "Noget af det, du har skrevet, er ikke gemt. Hvis du lukker nu, går det tabt." Other wording follows [DESIGN.md](../DESIGN.md#words-and-tone) and is not otherwise contractual.

## 7. Acceptance Criteria (The "Mission Accomplished" Checklist)

- [ ] Gennemgang lists exactly the current students who have started by today, grouped by semester and sorted with Danish rules, without starting anything first (FR-011, UC-01)
- [ ] A student without a vurdering today shows their latest vurdering, read-only, and nothing is stored until "Start ny vurdering" or Alt+N and a change (FR-019, UC-13)
- [ ] A student whose latest vurdering is dated today opens with it in the editor, and no second one can be started that day (FR-019)
- [ ] "Redigér vurdering" opens the latest vurdering of any date in the editor, with the one before it beside it; the core refuses a change to an older one (FR-019)
- [ ] Starting a new vurdering while what was typed in the latest cannot be saved starts nothing and says why
- [ ] "Ret dato" moves the vurdering in the editor to a date not after today and after the one before it; any other date shows the reason and changes nothing (FR-010)
- [ ] For each student, the user can record a Trivsel and a Parathed colour and text and several action points (FR-012)
- [ ] "Forrige vurdering" is the student's latest stored vurdering beside a new one, and the one before it beside the latest (FR-013, UC-02)
- [ ] A meeting of 5 test students, including action points and one student skipped, can be done with the keyboard only (FR-014, FR-016, UC-01)
- [ ] The first action point can always be reached with Tab from the Parathed text, because one empty action point field is always shown
- [ ] AltGr+2 in a text types "@" and does not change a colour
- [ ] Changes are saved without a save action, and the save status shows "Gemmer …" then "Gemt" (FR-015)
- [ ] A vurdering left without colours, texts and action points is not stored (FR-016)
- [ ] A vurdering with content but no Trivsel colour is kept and marked "Mangler trivsel"
- [ ] Killing the app process one second after typing stops loses nothing; killing it during 10 seconds of continuous typing loses at most the last second (NFR-02)
- [ ] Reopening the app opens at the first student without a Trivsel colour today
- [ ] Returning to "Gennemgang" from another screen opens the student who was open before, with every open editor
- [ ] When every student has a Trivsel colour today, the progress line says so
- [ ] Closing the window while a change cannot be saved asks before closing
- [ ] With 50 students and 30 meetings' worth of vurderinger, switching student takes under 200 ms on the meeting laptop (NFR-01)
- [ ] A failed save keeps the typed text and shows "Ikke gemt" until a save succeeds
- [ ] No text or action point appears in the app log after a full test meeting
