# Feature: Trivsel and Parathed

## Open Questions

None.

## 1. Executive Summary

**High-Level Goal:** Rate each student on two separate scales in every review, each with a colour and a text: Trivsel (how they are doing) and Parathed (how ready they are for their next step: a job, an internship or whatever comes next for them). The staff can then follow both developments over time.

**Context:** Changes the core of the product. The colour and the summary every feature records and shows today become the Trivsel colour and the Trivsel text, and a Parathed colour and text are added beside them. Action points stay one list per student. It changes:

- [review](review.md): a Parathed colour picker and text field in the new entry, a second strip, both scales in the previous entry, and two swatches per student in the list.
- [overview-and-history](overview-and-history.md): a toggle in the overview between the two scales, a drop marker per scale, and two strips and both scales in a history.
- [action-points](action-points.md): both swatches per student.
- [gdpr](gdpr.md): both scales in the PDF; the Parathed text is deleted with the student.
- The example file `docs/elevgennemgang-eksempel.sqlite` and the README with its screenshots.

**Non-Goals:**

- A summary apart from the two texts. Today's summary becomes the Trivsel text.
- Action points per scale. They stay one list per student, as today.
- Recording what a student's next step is (job, internship, education). The Parathed text can say it.
- Showing both scales side by side in the overview. The user chose a toggle.
- Counting Parathed towards a review's progress. The user decided that Parathed may be left out for any student.
- Other colours or words for Parathed than Grøn, Gul and Rød.
- Remembering the overview's choice after the app closes.
- Sorting or filtering the overview by either scale (FR-025, in [BACKLOG.md](../BACKLOG.md)).

**Requirements Covered:** FR-006, FR-012, FR-013, FR-014, FR-015, FR-016, FR-020, FR-021, FR-022, FR-026, UC-01, UC-02, UC-03, UC-04, UC-08.

## 2. Information Architecture (The "Memory Bank")

### User Inputs

- **Trivsel colour:** one of Grøn, Gul and Rød, or none. This is the colour the app records today, with its shortcuts Alt+1, Alt+2 and Alt+3.
- **Trivsel text:** free text, up to 2,000 characters, line breaks allowed. It replaces today's summary, with the same rules.
- **Parathed colour:** one of Grøn, Gul and Rød, or none. Default none. Shortcuts Alt+4, Alt+5 and Alt+6.
- **Parathed text:** free text, up to 2,000 characters, line breaks allowed. Default empty.
- **Action points:** unchanged, one list per entry.
- **Overview scale:** Trivsel or Parathed. Default Trivsel.

### Displayed Data

- **Review screen student list:** two small swatches per student, Trivsel then Parathed, each the empty swatch when not chosen. "Mangler trivsel" under the name when the entry has content but no Trivsel colour.
- **Progress:** counts the students with a Trivsel colour and says that it counts Trivsel, for example "18 af 25 elever har en farve for trivsel".
- **Current student:** above the stored vurdering, two colour history strips labelled "Trivsel" and "Parathed", each for the student's own 6 most recent vurderinger. With the editor open, the last swatch of each follows the colour being chosen.
- **Previous entry:** the review date, then Trivsel with its colour and text, then Parathed with its colour and text, then the action points. A scale without a colour says "Ingen farve"; an empty text shows nothing.
- **Overview:** the swatches and drop markers of the chosen scale. When none of the vurderinger shown has a Parathed colour, the Parathed view says so above the table.
- **History:** two full strips, labelled "Trivsel" and "Parathed". Every entry is laid out as the previous entry.
- **Action point list:** both swatches before each student's name, Trivsel first.
- **PDF:** for every review, both colours as words, each with its text, then the action points.
- **Swatch names:** every swatch's accessible name and tooltip starts with its scale, for example "Parathed: Gul, 9. december 2026".

### Persistent Data

The database file, through a new numbered migration:

- **Entries:** the existing colour and summary become the Trivsel colour and text. Each entry gets a Parathed colour (red, yellow, green or none) and a Parathed text of up to 2,000 characters. A file made with v0.1.0 opens with its colours and summaries as Trivsel and no Parathed, after the backup the migration rules require.
- **The example file:** written again with made-up Parathed colours and texts. Some entries have neither, and the pattern differs from Trivsel, so switching the overview shows a different picture.
- **The system must NOT persist** the overview's choice of scale. It is kept while the window is open, including across visits to a history, and the app starts on Trivsel, so every meeting opens on the same view.

## 3. The User Journey (Step-by-Step)

### Record a student

1. **Entry Point:** A student is open on the review screen, with the cursor in the Trivsel text.
2. **Action:** The user presses Alt+1, Alt+2 or Alt+3 to choose the Trivsel colour, and types the Trivsel text.
3. **System Response:** The Trivsel picker, the last Trivsel swatch in the strip and the student's first swatch in the list show the colour, and the progress line counts the student.
4. **Action:** The user presses Alt+4, Alt+5 or Alt+6 to choose the Parathed colour, tabs to the Parathed text and types it, or leaves both out.
5. **System Response:** The Parathed picker, the last Parathed swatch and the student's second swatch in the list show the colour. The progress line does not change.
6. **Action:** The user adds action points as before and moves on with Alt+↓.
7. **System Response:** Pending changes are saved, and the next student opens with the cursor in the Trivsel text.
8. **Success State:** Both colours, both texts and the action points are saved with the entry, without a separate save step.

### Choose who needs extra time

1. **Entry Point:** The user opens "Overblik". It shows Trivsel.
2. **Action:** The user chooses "Parathed" in the toggle with the mouse, or with Tab and the arrow keys.
3. **System Response:** The swatches and drop markers change to Parathed at once. Nothing is read from the file again, so switching cannot fail.
4. **Action:** The user opens a student's history and goes back.
5. **System Response:** The overview still shows Parathed.
6. **Success State:** The staff have seen both scales and chosen whom to spend extra time on.

### Look up a student's history

1. **Entry Point:** As in [overview-and-history](overview-and-history.md).
2. **System Response:** The history shows the Trivsel strip, the Parathed strip and every entry with both colours, both texts and the action points.
3. **Action:** The user selects a swatch in either strip.
4. **Success State:** The view scrolls to that review's entry and focuses it, as for the single strip today.

## 4. Logical Constraints (The "Rules of the Road")

### The two scales

- **IF** a colour or text is changed on one scale, **THEN** the other scale is unchanged.
- **IF** the user presses the shortcut of the colour already chosen on a scale, **THEN** that scale's colour is cleared. Choosing it again with the mouse does the same.
- **IF** the user presses Alt+4, Alt+5 or Alt+6, or the same digits on the number pad, **THEN** Parathed becomes Grøn, Gul or Rød. As for Trivsel, only Alt without Ctrl counts, so AltGr+4 still types "$" and AltGr+5 "€".
- **IF** a text reaches 2,000 characters, **THEN** further typing is blocked and the field shows the limit, as the summary does today.
- **IF** a text holds only spaces, **THEN** it is stored as empty, as the summary is today.
- Both scales use the same colours in the same order: green is better than yellow, and yellow is better than red.

### Entries and progress

- **IF** an entry has no colours, no texts and no action points, **THEN** it is deleted, or never created (FR-016).
- **IF** an entry has any content but no Trivsel colour, **THEN** the student list marks it "Mangler trivsel", and the overview and history treat its Trivsel as no colour.
- **IF** an entry has no Parathed colour, **THEN** nothing marks it, also when it has a Parathed text, and its Parathed swatch is the empty swatch.
- **IF** every student on Gennemgang has a Trivsel colour today, **THEN** the progress line says so, whatever their Parathed ([individual-reviews](individual-reviews.md)).
- **IF** the user reopens the app, **THEN** the review screen opens at the first student without a Trivsel colour today.

### Keyboard and focus (FR-014)

- **IF** a student opens, by Alt+↓, Alt+↑, the student list or a return from another screen, **THEN** the cursor is in the Trivsel text, where the summary had it.
- **IF** a student opens from "Handlinger", **THEN** the cursor is in the first action point, as today.
- Tab moves through the Trivsel colour, the Trivsel text, the Parathed colour, the Parathed text and the action points, in that order.

### Saving (FR-015)

- **IF** the user types in either text, **THEN** the change reaches the core at most one second later, as the summary does today (NFR-02).

### Overview and drops (FR-021, FR-022)

- **IF** the overview shows a scale, **THEN** each swatch is the vurdering's colour on that scale, or the empty swatch if it has none. A place without a vurdering is blank.
- **IF** a student's most recent colour on the scale shown is worse than their colour on that scale before it, **THEN** the overview marks them "Faldet". The rule is the existing drop rule in the Rust domain module, applied to each scale on its own. Vurderinger without a colour on that scale are skipped.
- **IF** a student dropped on the other scale only, **THEN** the scale shown has no marker for them.

## 5. Negative Paths & Edge Cases (The "What-Ifs")

### Error Handling

- **A save fails:** as for any save in [review](review.md#saving-fr-015-nfr-02). The chosen colours and typed texts stay on screen, and "Ikke gemt" shows until a save succeeds.
- **Reading the overview fails:** the problem notice with "Prøv igen", as today. The toggle cannot fail by itself.
- **The migration fails:** the file stays at its previous version, as the migration rules in [ARCHITECTURE.md](../ARCHITECTURE.md#2-rules) require, and the file screen shows the problem.

### Empty States

- **No Parathed colours in the reviews shown:** the Parathed view shows the table with empty swatches, and a line above it says that no student has a colour for Parathed in these reviews. This is what every file made with v0.1.0 shows at first.
- **No reviews yet:** as today. The toggle is shown with the table of names and has nothing to switch.
- **A previous entry without Parathed:** shows "Parathed" with "Ingen farve" and no text.

### Boundary Cases

- **An entry with only Parathed content:** kept, marked "Mangler trivsel", and not counted in the progress.
- **A Parathed text without a Parathed colour:** kept and shown, with the empty swatch.
- **A Parathed drop many reviews back:** Parathed may be left out for months, so the two colours compared can lie far apart. The marker stays until a later Parathed colour replaces it, as the drop rule says for Trivsel.
- **50 students and 30 reviews:** the review screen, the overview and switching its scale, and a history each take under 200 ms (NFR-01).
- **The 1920 × 1080 projector:** with an entry that has no action points, the student's name, both strips, both pickers, both text fields and the empty action point field fit without scrolling.
- **The 1280 × 720 minimum window:** the current student scrolls on its own, as today, and nothing overflows sideways.

### Interruptions

- **App killed while recording:** as in [review](review.md). At most the last second of typing in either text is lost, and a colour is saved at once.
- **App closed and opened again:** the overview starts on Trivsel.

## 6. Interface & Interaction (The "Look and Feel")

### Visual Style

Follows [DESIGN.md](../DESIGN.md): the status swatch, the colour picker, the colour history strip, the drop marker, the entry editor, the previous entry, the student list, the action point list and the segmented control of the theme switch, reused for the overview's toggle. The build updates DESIGN.md for two scales: the entry editor's groups, the picker's legend, the strip's label, two swatches in the lists, the word list and the review screen layout.

### Layout

- **Review screen:** the two strips under the student's name, each with its label, and "Se historik" beside them. The new entry holds a Trivsel group (colour picker and text), a Parathed group (colour picker and text) and then the action points. The previous entry shows the same parts in the same order, so the room compares like with like. Both text fields are shorter than today's six-line summary, so the whole entry fits on the projector. Each scrolls inside itself and cannot be resized, so nothing below it moves while the typist types.
- **Overview:** the toggle in the title row, after "Overblik". The table keeps its columns. Only the swatches and markers change.
- **History:** the Trivsel strip, then the Parathed strip, above the entries. Each entry is laid out as the previous entry.

### Copywriting

Danish, following [DESIGN.md](../DESIGN.md#words-and-tone). The user named the scales: they are "Trivsel" and "Parathed" everywhere, and the colours stay "Grøn", "Gul" and "Rød" on both. The rest is not contractual. Intended wording:

- **Groups:** the scale's name, "Trivsel" or "Parathed", is the legend of its colours, and the text under them has the hint "Skriv om elevens trivsel" like an action point's. The text fields' accessible names name their scale: "Opsummering af trivsel" and "Opsummering af parathed".
- **Progress line:** "18 af 25 elever har en farve for trivsel", or "Alle 25 elever har en farve for trivsel".
- **Marker:** "Mangler trivsel".
- **Drop marker:** the tooltip names the scale, for example "Paratheden er faldet fra Grøn til Gul".

## 7. Acceptance Criteria (The "Mission Accomplished" Checklist)

- [ ] For each student the user can choose a Trivsel colour, type a Trivsel text, choose a Parathed colour, type a Parathed text and add action points; each colour can be cleared without changing the other (FR-012, UC-01)
- [ ] Alt+4, Alt+5 and Alt+6 choose Grøn, Gul and Rød for Parathed from anywhere on the review screen, and pressing the chosen one again clears it; AltGr+4 in a text types "$" and changes nothing (FR-014)
- [ ] When a student opens, the cursor is in the Trivsel text, also after Alt+↓, Alt+↑ and a return from another screen; Tab moves through both groups, then the action points (FR-014)
- [ ] A full review of 5 test students, with both scales on some and Parathed left out on others, can be done with the keyboard only (FR-014, UC-01)
- [ ] Both texts stop at 2,000 characters and show the limit
- [ ] Typing in either text is saved within a second without a save action; killing the app during continuous typing in the Parathed text loses at most the last second (FR-015, NFR-02)
- [ ] The previous entry shows both colours, both texts and the action points of the student's most recent earlier entry (FR-013, UC-02)
- [ ] The review screen shows both strips, and the last swatch of each follows the colour being chosen
- [ ] The student list shows both swatches per student; an entry with content but no Trivsel colour is marked "Mangler trivsel"
- [ ] The progress line counts Trivsel only, and a review where every student has a Trivsel colour shows as done
- [ ] An entry with no colours, no texts and no action points is not stored (FR-016)
- [ ] The overview shows Trivsel when the app starts; the toggle switches it to Parathed and back without reading the file again, and the choice holds across a visit to a history (FR-021, FR-026, UC-03)
- [ ] Rust unit tests show the drop rule applied to each scale on its own, and the overview marks the drops of the scale shown only (FR-022)
- [ ] The Parathed view says when no reviews shown have a Parathed colour
- [ ] A history shows both strips, a swatch in either scrolls to its entry, and every entry shows both colours, both texts and the action points (FR-020, UC-04)
- [ ] The action point list shows both swatches for each student
- [ ] The PDF gives both colours as words with their texts for every review (FR-006, UC-08)
- [ ] After deleting a test student, a byte search of the file and of the new backup finds none of their Parathed text, and the app log holds no Trivsel or Parathed text after a full test review (NFR-04)
- [ ] Every swatch's accessible name and tooltip names its scale
- [ ] A file made with v0.1.0 opens with its colours and summaries as Trivsel and no Parathed, and a backup is made before the migration
- [ ] The example file is written again with Parathed colours and texts, and its check passes
- [ ] At 1920 × 1080, with an entry without action points, the name, both strips, both pickers, both text fields and the empty action point field are visible without scrolling
- [ ] With 50 students and 30 reviews, the review screen, the overview, switching its scale and a history each take under 200 ms (NFR-01)
- [ ] The README describes both scales, their texts and the new shortcuts, and its three screenshots are taken again
- [ ] DESIGN.md, ARCHITECTURE.md's data model and the specs [review](review.md), [overview-and-history](overview-and-history.md), [action-points](action-points.md) and [gdpr](gdpr.md) describe the two scales
