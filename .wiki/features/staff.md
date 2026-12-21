# Feature: Staff, Fokus and Responsible Staff

## Open Questions

None.

## 1. Executive Summary

**High-Level Goal:** Keep a list of the department's staff, each with initials and a photo, so that one or more of them can have Fokus on a student and be responsible for an action point, and so the staff can read the action points per person at the end of a meeting.

**Context:** Staff have no place in the app today. This feature adds them and puts them on two things that exist:

- [students](students.md): each student gets zero or more staff with Fokus, a special focus on that student. Fokus is the student's current state, like the start term, not part of a review.
- [review](review.md): the current student's Fokus staff show next to their semester, and each action point gets zero or more responsible staff ("Ansvarlig"), saved with the entry. The previous entry shows them.
- [action-points](action-points.md): each action point shows its responsible staff, and a switch lists the action points per staff member.
- [overview-and-history](overview-and-history.md): a history shows the student's Fokus staff and each action point's responsible staff. Since [overview-fokus-and-action-points](overview-fokus-and-action-points.md), the overview shows each student's Fokus staff and the responsible staff of their latest action points too.
- [gdpr](gdpr.md): the PDF names them, and deleting a student deletes their Fokus and their action points' responsible staff with them.

The staff list is reached from "Indstillinger", because it changes about once a semester and the header has no room for a fifth screen at 1280 px ([DESIGN.md](../DESIGN.md#layout--spacing)). The app still has no logins: the staff list says who the staff are, not who uses the app.

**Non-Goals:**

- User accounts, logins or a "my students" filter. The user decided on 2026-12-20 that the overview gets no filter by staff member for now.
- Deadlines for action points or checking them off ([CONCEPT.md](../CONCEPT.md#out-of-scope-mvp)).
- A history of who had Fokus when. Fokus is what holds now; changing it changes it everywhere, as a start term does.
- Former staff. A staff member who leaves is deleted, and their name leaves every student and action point, including those in earlier reviews. Keeping departed staff on old action points can be added later if the staff miss it.
- Clearing deleted staff from backups, or handling a staff member's own GDPR request. The user decided on 2026-12-20 that this is not a concern for now.
- Responsible staff for a whole entry or a scale. They belong to single action points.
- Filling in the responsible staff from the student's Fokus staff. Someone has to agree to do an action point.
- Fetching photos from another system. The user chooses each picture file by hand.
- Photos in the PDF or in the example file.
- Printing or exporting the list per staff member.

**Requirements Covered:** FR-006, FR-020, FR-030, FR-050, FR-051, FR-052, FR-053, FR-054, UC-10, UC-11, UC-12. The user accepted the CONCEPT.md and PRD.md edits for this feature on 2026-12-20.

## 2. Information Architecture (The "Memory Bank")

### User Inputs

- **Navn:** the staff member's name, typed as it is said. Required. Leading and trailing spaces are removed. 1 to 100 characters after that, as a student's name.
- **Initialer:** the staff member's initials, as the department uses them, for example "KASØ". Required. Leading and trailing spaces are removed, and the letters are stored in capitals. 2 to 4 letters, æ, ø and å included; no digits, spaces or other characters. No two staff members may have the same initials, ignoring upper and lower case.
- **Billede:** a picture file chosen in the system's file dialog, JPG or PNG, at most 20 MB. Optional. The core makes it a square from its middle, turns it upright if it carries an orientation mark, and shrinks it to at most 128 × 128 px.
- **Fokus:** zero or more staff for one student, ticked in the staff picker.
- **Ansvarlig:** zero or more staff for one action point, ticked in the staff picker.
- **Vis efter:** on Handlinger, "Elev" or "Medarbejder". Default "Elev".

### Displayed Data

- **Staff chip:** how a staff member is shown wherever they appear next to something else: the photo as a small round avatar, or a neutral placeholder without one, then the initials. The full name is the chip's tooltip and what screen readers hear, because a screen reader cannot read "KASØ" as a person.
- **Staff list (Medarbejdere):** every staff member, sorted by name with Danish rules (`Intl.Collator('da')`), with the avatar, the name and the initials.
- **Fokus:** on Elever, in each student's row, current and former; on the review screen, on the line with the current student's name and semester; in a history's header. The chips are sorted by name.
- **Responsible staff:** after each action point on the review screen, in the previous entry, in a history and on Handlinger, sorted by name.
- **Handlinger per staff member:** one group per staff member who is responsible for an action point in a current student's latest vurdering ([individual-reviews](individual-reviews.md)), sorted by name, with the avatar and full name, the number of action points, and each action point after the student's name. An action point with several responsible staff is in each of their groups and names the others. Action points without responsible staff come last, under "Uden ansvarlig".
- **Deletion warning:** the current students the staff member has Fokus on; the action points in current students' latest vurderinger that they are responsible for, each after the student's name; and how many other action points lose the name, in older vurderinger or of former students.

### Persistent Data

A new migration adds three tables to the database file, `STRICT`, with their rules repeated as CHECK constraints, as [ARCHITECTURE.md](../ARCHITECTURE.md#4-decisions-and-trade-offs) asks of new tables:

- **Staff:** the name, the initials (unique, in capitals) and the photo: the shrunk picture as JPEG bytes, or empty.
- **Fokus:** pairs of a student and a staff member, each pair once. Deleting either deletes the pair.
- **Responsible staff:** pairs of an action point and a staff member, each pair once. Deleting either deletes the pair, so they go when an entry's action points are saved again, when a student or review is deleted, and when the staff member is deleted.
- **The system must NOT persist** the chosen picture file, its path or the picture at its original size, because the photo is only ever shown small; the order of staff, which is worked out from the names when shown; or the Handlinger choice "Vis efter", which holds while the window is open, like the overview's scale.

## 3. The User Journey (Step-by-Step)

### Add the staff

1. **Entry Point:** The user opens "Indstillinger" in the header and chooses "Medarbejdere".
2. **System Response:** Pending changes are saved, and the staff list opens in place of the current screen, with "Tilbage" at the top. The navigation still marks the screen it was opened from.
3. **Action:** The user chooses "Tilføj medarbejder", types a name and initials, and presses Enter.
4. **System Response:** The staff member is saved and appears in the list. The dialog stays open with both fields cleared and the cursor in "Navn", so the next one can be typed straight away.
5. **Success State:** The user presses Escape or "Luk", then "Tilbage". The screen they came from opens again, with focus on "Indstillinger", and a review in progress comes back at the same student with what was typed.

### Give a staff member a photo

1. **Entry Point:** On the staff list, the user chooses "Vælg billede" on a staff member's row ("Skift billede" when they have one).
2. **System Response:** The system's file dialog opens for JPG and PNG files.
3. **Action:** The user picks a picture.
4. **System Response:** The core reads, crops, turns and shrinks it and stores it. The row shows the photo.
5. **Success State:** The photo shows in the staff member's chip everywhere. "Fjern billede" on the row removes it again, and the placeholder shows instead.

### Rename a staff member

1. **Entry Point:** The user chooses "Redigér" on a staff member's row.
2. **Action:** The user changes the name or the initials and presses Enter.
3. **Success State:** The change is saved, the list shows it in its place by name, and every screen shows the new name and initials.

### Choose Fokus for a student

1. **Entry Point:** On Elever, the user chooses the Fokus button in a student's row. During a review, the user presses Alt+F or chooses the Fokus button next to the current student's semester.
2. **System Response:** The staff picker opens, titled with the student's name, with a checkbox per staff member and the Fokus staff ticked.
3. **Action:** The user ticks or unticks staff with Space, or with the mouse.
4. **System Response:** Each change is saved at once.
5. **Success State:** The user presses Escape or "Luk". The Fokus button shows the chosen staff, and focus goes back to where it was before the picker opened.

### Choose who is responsible for an action point

1. **Entry Point:** During a review, the user has typed an action point and presses Alt+A in it, or chooses the Ansvarlig button after it.
2. **System Response:** The staff picker opens, titled with the action point, with the student's Fokus staff first under "Elevens fokus" and the other staff under "Andre medarbejdere".
3. **Action:** The user ticks the staff who agreed to do it, and presses Escape or "Luk".
4. **System Response:** The responsible staff are saved with the entry within a second, and the Ansvarlig button shows them.
5. **Success State:** The cursor is back in the action point, so Enter moves on to the next one as before.

### Read the action points per staff member

1. **Entry Point:** At the end of a review, the user opens "Handlinger" and chooses "Medarbejder" under "Vis efter".
2. **System Response:** The list shows the action points of the current students' latest vurderinger per staff member, then those without anyone under "Uden ansvarlig".
3. **Action:** The typist reads each person's list aloud, and the staff confirm.
4. **Success State:** Each staff member knows what they agreed to. The choice holds until the window closes; selecting a student's name opens the review screen at that student, as in the list by student.

### Delete a staff member

1. **Entry Point:** The user chooses "Redigér" on a staff member's row, then "Slet medarbejderen".
2. **System Response:** A question opens over the dialog. If the staff member has Fokus on current students, or is responsible for action points in current students' latest vurderinger, it lists them and says how many other action points also lose the name. Otherwise it says that the staff member has no Fokus and no action points.
3. **Action:** The user confirms with "Slet medarbejderen", or leaves with "Annuller" or Escape.
4. **System Response:** On confirmation, the staff member is deleted with their Fokus and responsibilities, both dialogs close, and the list's status text says that the staff member is deleted.
5. **Success State:** The staff member is gone from the list, from every student's Fokus and from every action point.

## 4. Logical Constraints (The "Rules of the Road")

The rules about names, initials and what a deletion warning lists are pure functions in the Rust domain module, as [ARCHITECTURE.md](../ARCHITECTURE.md#2-rules) requires. The interface shows their results.

### Names and initials

- **IF** the trimmed name is empty or longer than 100 characters, **THEN** the dialog shows an error under "Navn" and does not save.
- **IF** the trimmed initials are not 2 to 4 letters, **THEN** the dialog shows an error under "Initialer" and does not save.
- **IF** another staff member has the same initials, ignoring upper and lower case, **THEN** the dialog shows an error under "Initialer" that names that staff member, and does not save. Unlike a student's name, this cannot be saved anyway, because the initials tell staff apart.
- **IF** two staff members have the same name, **THEN** both are saved without a warning; their initials tell them apart.
- **IF** initials are typed in small letters, **THEN** they are stored and shown in capitals.

### Photos

- **IF** the picture is not a JPG or PNG the core can read, or the file is over 20 MB, **THEN** nothing is stored, the staff member keeps the photo they had, and the row says that the picture cannot be used.
- **IF** the picture is not square, **THEN** the largest square in its middle is kept.
- **IF** the picture carries an orientation mark, as phone photos do, **THEN** it is turned upright before it is cropped.
- **IF** the picture has transparent parts, **THEN** they become white.
- **IF** a staff member has no photo, **THEN** their chip shows the neutral placeholder.

### Fokus

- **IF** a staff member is ticked in a student's Fokus picker, **THEN** they have Fokus on that student until they are unticked or deleted.
- **IF** a student is moved to the former students, **THEN** their Fokus is kept and shown in their row and history, and can still be changed.
- **IF** Fokus changes, **THEN** every screen that shows the student shows the new Fokus, including the history of earlier reviews: Fokus has no history.

### Responsible staff

- **IF** an action point has no text, **THEN** it has no Ansvarlig button and Alt+A does nothing in it. The empty last field never has responsible staff.
- **IF** an action point with responsible staff loses its text and the user leaves it, **THEN** it is removed with its responsible staff, as today.
- **IF** the entry is saved, **THEN** each action point's responsible staff are saved with it, each staff member at most once per action point.
- **IF** the student has Fokus staff, **THEN** the picker lists them first, under "Elevens fokus"; otherwise it lists all staff in one group.
- **IF** the review is not the latest, **THEN** its responsible staff cannot be changed, like the rest of its entries ([review](review.md#4-logical-constraints-the-rules-of-the-road)).

### Staff picker

- **IF** the picker opens, **THEN** focus goes to its first checkbox, and Tab, Space, Escape and "Luk" work as in any dialog ([DESIGN.md](../DESIGN.md#dialogs)).
- **IF** the picker closes, **THEN** focus goes back to where it was before it opened: the Fokus button, the Ansvarlig button, or the action point or text where Alt+A or Alt+F was pressed.
- **IF** there are no staff, **THEN** the picker says so and how to add them, and the Fokus and Ansvarlig buttons still open it, so the way to staff is never hidden.

### Handlinger

- **IF** "Vis efter" is "Elev", **THEN** the list is the one from [action-points](action-points.md), with each action point's responsible staff after its text.
- **IF** "Vis efter" is "Medarbejder", **THEN** the list is grouped per staff member as described under Displayed Data, and the heading and count stay the same.
- **IF** the window closes, **THEN** Handlinger opens by student the next time.

### Deleting a staff member

- **IF** the staff member has Fokus on current students, **THEN** the question lists those students by name. Former students are not listed.
- **IF** the staff member is responsible for action points in current students' latest vurderinger, **THEN** the question lists each with the student's name. Action points of former students are not listed.
- **IF** the staff member is responsible for other action points, in older vurderinger or of former students, **THEN** the question gives their number.
- **IF** the user confirms, **THEN** the staff member, their Fokus and their responsibilities are deleted in one transaction, through the session's backup like any change ([ARCHITECTURE.md](../ARCHITECTURE.md#1-system-shape)). The action points themselves stay.
- **IF** what is typed on the review screen names the deleted staff member, **THEN** the window forgets them there too, so a later save never sends them.

## 5. Negative Paths & Edge Cases (The "What-Ifs")

### Error Handling

- **Saving a staff member fails:** the dialog stays open with the input kept, and the save status and error banner from [DESIGN.md](../DESIGN.md#save-status) appear, as for a student.
- **Saving Fokus or responsible staff fails:** the save status and error banner appear; responsible staff are sent again with the entry, as typed text is, and Fokus is sent again with the next change of that student's Fokus or with "Prøv igen".
- **Storing a photo fails because the file cannot be written:** the save banner appears, and the staff member keeps the photo they had.
- **Deleting a staff member fails:** the question stays open with a problem notice saying that nothing is deleted, and "Slet medarbejderen" tries again.
- **Reading the staff list or a screen that shows staff fails:** the screen's read problem with "Prøv igen", as on every screen ([DESIGN.md](../DESIGN.md#empty-and-error-states)).

### Empty States

- **No staff yet:** the staff list shows "Ingen medarbejdere endnu" with "Tilføj medarbejder". The picker says that there are no staff yet and that they are added under Indstillinger, Medarbejdere.
- **A student without Fokus:** the Fokus button says that no one is chosen.
- **An action point without responsible staff:** the Ansvarlig button shows only its icon, with the name "Vælg ansvarlige".
- **"Medarbejder" with no responsible staff in the latest vurderinger:** every action point is under "Uden ansvarlig".
- **No reviews or no action points:** Handlinger's empty states as today, in both views.

### Boundary Cases

- **More staff than fit on a button:** the Fokus and Ansvarlig buttons show the first chips by name and "+2" for the rest; the tooltip and the accessible name list everyone.
- **Many staff in the picker:** the list scrolls inside the dialog.
- **Two staff with the same name:** the picker and the deletion warning show the initials with the name.
- **Typing in the empty action point field:** the field keeps its width when it becomes an action point and its Ansvarlig button appears, because the button's place is kept in every row (DESIGN.md principle 4).
- **A very large or sideways picture:** shrunk and turned by the core without freezing the window, because commands run off the main thread ([ARCHITECTURE.md](../ARCHITECTURE.md#2-rules)).
- **The review screen at 1920 × 1080:** with Fokus staff on the name line and an action point with two responsible staff, the empty action point field still shows without scrolling.
- **A student deleted (GDPR):** their Fokus pairs and their action points' responsible staff are deleted with them; the staff members themselves stay.
- **A staff member deleted while the review screen remembers typed text:** see Deleting a staff member in section 4.

### Interruptions

- **App closed with the add or edit dialog open and changes not saved:** they are lost, as for students. Staff saved with Enter or "Gem" are kept.
- **App stopped while a picture is stored:** the transaction either stores the new photo or leaves the old one.
- **App stopped right after a tick in the picker:** at most the last second is lost, as for typed text (NFR-02).
- **App stopped during a deletion:** the transaction leaves the staff member either deleted with everything or untouched.

## 6. Interface & Interaction (The "Look and Feel")

### Visual Style

Follows [DESIGN.md](../DESIGN.md): buttons, text inputs, checkboxes, dialogs, notices, the empty and error states, the segmented control of the theme switch for "Vis efter", and the list rows of the Elever screen for the staff list. New components, to be added to DESIGN.md with this feature:

- **Staff Chip:** the avatar, 28 px and round, then the initials in `label-md`. The placeholder is a neutral circle in `surface-container-high` with Lucide's user icon in `on-surface-variant`, so it can never be taken for a status swatch. Not interactive by itself.
- **Staff Picker:** a dialog with one native checkbox per staff member: the chip, then the full name. Changes save at once, so the dialog closes with "Luk".
- **Staff button:** a quiet button that shows chips, used for Fokus and Ansvarlig.

DESIGN.md principle 6 forbids photographs. Staff photos are the one exception: they identify people and are never decoration, and they appear only inside the avatar. The overview, the screen principle 1 is checked on, showed no staff until [overview-fokus-and-action-points](overview-fokus-and-action-points.md) gave it Fokus and Handlinger columns, where staff are compact Staff Chips at the two ends of the row.

### Layout

- **Settings menu:** the secondary button "Medarbejdere" with the users icon, under "Brug en anden fil".
- **Staff list:** "Tilbage" at the top, as in a history; the title "Medarbejdere"; the toolbar with "Tilføj medarbejder" (primary) and the status text; then one Level 1 panel of rows: the avatar at 48 px, the name (30 % of the row), the initials, and the quiet buttons "Redigér", "Vælg billede" or "Skift billede", and "Fjern billede" when there is a photo.
- **Add and edit dialog:** "Navn" and "Initialer", then "Gem" and "Luk". The edit dialog also has the danger button "Slet medarbejderen", apart from the others, which opens the question over it.
- **Deletion question:** the title with the staff member's name and initials, the lists from the warning, then "Annuller" first and "Slet medarbejderen" (destructive), as in the delete student dialog.
- **Elever:** each row gets the Fokus button after the start term, before the row's other buttons.
- **Review screen:** after the semester, on the name line, "Fokus" with the Fokus button and its shortcut "Alt+F" in `body-sm` `on-surface-variant`, as "Se historik" shows "Alt+H". The line wraps in a narrow window. Each action point row has its field and, after it, the Ansvarlig button, whose place is kept in the empty last row too. The button's tooltip names Alt+A.
- **Previous entry and history:** chips after each action point; in a history, the Fokus chips in the header line.
- **Handlinger:** "Vis efter" with "Elev" and "Medarbejder" after the title, as the overview's scale toggle. In the staff view each group's heading has the avatar, the full name and the count; each action point is the student's name as a link, then the text, then "sammen med" and the other responsible staff's chips.

### Copywriting

Danish, following [DESIGN.md](../DESIGN.md#words-and-tone). New words for its word list: "medarbejder" and "Medarbejdere" (never "personale" or "lærer", since not all staff teach), "Initialer", "Fokus" for staff with a special focus on a student (the user's word), "Ansvarlig" for those responsible for an action point, "Tilføj medarbejder", "Vælg billede", "Skift billede", "Fjern billede", "Slet medarbejderen", "Uden ansvarlig" and "Vis efter: Elev, Medarbejder".

- **Deletion question:** must say what is lost: which students lose the staff member as Fokus, which action points lose them as responsible, and how many others. Intended wording: "Slet Karen Søgaard (KASØ)?", "Karen Søgaard har fokus på: …", "Karen Søgaard er ansvarlig for disse handlinger fra elevernes seneste vurderinger: …", "Navnet fjernes også fra 12 andre handlinger." and "Det kan ikke fortrydes." Other wording is not contractual.
- **Unusable picture:** says that the picture cannot be used, that nothing changed, and which files work. Intended: "Billedet kan ikke bruges. Vælg et JPG- eller PNG-billede på højst 20 MB."

## 7. Acceptance Criteria (The "Mission Accomplished" Checklist)

- **AC-1:** A file from the version before this feature opens with every review unchanged, gets the three new tables, and a backup is made before the migration.
- **AC-2:** "Medarbejdere" in Indstillinger opens the staff list in place of the current screen; "Tilbage" and Escape return to that screen with focus on "Indstillinger", and a review in progress comes back at the same student with what was typed.
- **AC-3:** The user can add staff with a name and initials; the dialog stays open with empty fields after each, and the list is sorted by name with Æ, Ø and Å after Z (FR-050, UC-10).
- **AC-4:** An empty name or one over 100 characters, initials that are not 2 to 4 letters, and initials another staff member has, ignoring case, are each refused with an error under the field; initials typed in small letters are stored in capitals (FR-050).
- **AC-5:** The user can change a staff member's name and initials, and the review screen, Elever, Handlinger and a history show the new ones (FR-050).
- **AC-6:** With no staff, the staff list shows its empty state, and the picker says how to add staff.
- **AC-7:** No staff name or initials appear in the app log after adding, renaming, giving a photo to and deleting staff.
- **AC-8:** The user can choose a JPG or PNG picture for a staff member, and it shows round in the staff list and in every chip of that staff member; "Fjern billede" removes it, and the placeholder shows (FR-050).
- **AC-9:** A stored photo is a square of at most 128 × 128 px taken from the picture's middle; a phone photo with an orientation mark shows upright, and a transparent PNG shows white where it was transparent.
- **AC-10:** A file that is not a readable JPG or PNG, or is over 20 MB, is refused with the message, and the staff member keeps the photo they had.
- **AC-11:** The security test allows `data:` only in `img-src` and nothing else new, and the photos show with that policy (NFR-03).
- **AC-12:** On Elever, each student's row, current and former, shows their Fokus staff, and its Fokus button opens the picker, where each tick or untick is saved at once (FR-052, UC-11).
- **AC-13:** On the review screen, the current student's Fokus staff show on the name line; Alt+F or the Fokus button opens the picker, and closing it puts focus back where it was, also in the Trivsel text while typing (FR-052, UC-11).
- **AC-14:** A history shows the student's Fokus staff in its header (FR-020, FR-052).
- **AC-15:** Each action point with text has an Ansvarlig button that shows its responsible staff; the empty last field has none, and typing in it does not change the field's width (FR-053, UC-12).
- **AC-16:** Alt+A in an action point with text opens its picker, with the student's Fokus staff first under "Elevens fokus"; in the empty field Alt+A does nothing; closing the picker puts the cursor back in the action point (FR-053).
- **AC-17:** Responsible staff are saved with the entry within a second and are there after a restart; an action point whose text is cleared and left is removed with its responsible staff (FR-053).
- **AC-18:** The previous entry and a history show each action point's responsible staff (FR-020, FR-053).
- **AC-19:** A full review of 5 test students, choosing Fokus for two and responsible staff for three action points, can be done with the keyboard only (FR-014).
- **AC-20:** At 1920 × 1080, with Fokus staff on the name line and an action point with two responsible staff, the name, both strips, both pickers, both texts and the empty action point field are visible without scrolling.
- **AC-21:** On Handlinger by student, each action point shows its responsible staff (FR-054).
- **AC-22:** "Vis efter: Medarbejder" lists the action points of the current students' latest vurderinger per staff member by name, an action point with two responsible staff under both with the other named, and the rest under "Uden ansvarlig"; the heading and count are the same as by student, and a student's name opens the review screen at that student (FR-030, FR-054, UC-12).
- **AC-23:** The "Vis efter" choice holds across visits to other screens and a history, and Handlinger opens by student after a restart.
- **AC-24:** Deleting a staff member asks first; the question lists the current students they have Fokus on and the action points in current students' latest vurderinger they are responsible for, gives the number of other action points, and lists no former students; a staff member with none of these gets a plain question (FR-051).
- **AC-25:** After a confirmed deletion, the staff member is gone from the staff list, from every student's Fokus and from every action point, the action points stay, and a later save from the review screen does not send them; "Annuller" and Escape delete nothing (FR-051).
- **AC-26:** A failed deletion leaves everything as it was and says so in the question.
- **AC-27:** The PDF of a student names their Fokus staff and each action point's responsible staff by full name (FR-006).
- **AC-28:** Deleting a student deletes their Fokus pairs and their action points' responsible staff, and leaves the staff members.
- **AC-29:** With the example file's 50 students and 30 reviews and 8 staff with photos, the review screen, Handlinger and a history each open in under 200 ms, and moving to the next student reads nothing (NFR-01).
- **AC-30:** The example file holds 8 made-up staff without photos, with Fokus on some students and responsible staff on some action points, and its check passes.
- **AC-31:** The README describes the staff list, photos, Fokus, responsible staff, the "Vis efter" switch and the shortcuts Alt+F and Alt+A, and its screenshots are taken again.
- **AC-32:** DESIGN.md, ARCHITECTURE.md and the specs [students](students.md), [review](review.md), [action-points](action-points.md), [overview-and-history](overview-and-history.md) and [gdpr](gdpr.md) describe staff, Fokus and responsible staff, and no longer list owners of action points as a non-goal.

## 8. Build Order

1. Refactor: an action point becomes a record with its text, in the core's types, the commands' JSON and the interface's types, instead of a bare string, in line with the typed records every other part of an entry already uses. Behaviour does not change. Needed by step 7.
2. Refactor: the shell's open history becomes an open sub-screen, which is a student's history for now, in line with section 4 of [ARCHITECTURE.md](../ARCHITECTURE.md#4-decisions-and-trade-offs), "A history replaces its screen", whose text says "a sub-screen" from this step. Behaviour does not change. Needed by step 4.
3. A migration adds the staff, Fokus and responsible-staff tables, with CHECK constraints and cascades, and ARCHITECTURE.md's data model lists them. Delivers AC-1. Needed by steps 4 to 11.
4. The staff list: "Medarbejdere" in the settings menu, the staff sub-screen, adding and renaming with the name and initials rules in a new domain module `domain::staff`, outcomes for the refused input, writes that answer with the whole list, and sorting by name with the Danish collator in one tested place. ARCHITECTURE.md's system shape gets the `staff` service and domain module, and its list of business rules the name and initials rules. DESIGN.md gets the staff list, the Staff Chip without photos and the new words. Delivers AC-2, AC-3, AC-4, AC-6 and AC-7. Handles Names and initials, the empty staff list, a failed save of a staff member, a failed read, and the app closed with the dialog open.
5. Photos: choosing and removing a picture on the staff list; the core reads the picked file, checks it, turns, crops and shrinks it with the `image` crate limited to JPEG and PNG, and stores it; reads send each photo, and the interface shows it as a `data:` URL. The security test and ARCHITECTURE.md's enforcement of the network rule allow `data:` in `img-src` only; the rule itself stays, because a `data:` image makes no connection (NFR-03). ARCHITECTURE.md records why photos live in the database file (one file holds everything, backups and the file's move include them) and that only the core reads picture files. DESIGN.md gets the avatar and its placeholder, and the exception to principle 6. Delivers AC-8, AC-9, AC-10 and AC-11. Handles Photos, a failed photo store, a very large or sideways picture, and the app stopped while a picture is stored.
6. Fokus: the Staff Picker, the Fokus button on Elever and on the review screen with Alt+F through `useWindowKeys`, Fokus in a history's header, and a keyed write for a student's Fokus. [students](students.md), [review](review.md) and [overview-and-history](overview-and-history.md) and DESIGN.md describe Fokus. Delivers AC-12, AC-13 and AC-14. Handles Fokus, Staff picker, a student without Fokus, many staff in the picker, more staff than fit on a button, two staff with the same name, and a failed Fokus save.
7. Responsible staff: the entry's action points carry their staff, saved with the entry; the Ansvarlig button with its place kept in every row; Alt+A in an action point; the picker's "Elevens fokus" group; chips in the previous entry and in a history. [review](review.md) describes them and drops owners from its non-goals. Delivers AC-15, AC-16, AC-17, AC-18, AC-19 and AC-20. Handles Responsible staff, an action point without responsible staff, typing in the empty action point field, the review screen at 1920 × 1080, a failed save of responsible staff, and the app stopped right after a tick. The review screen already overflowed by 58 px at 1920 × 1080 before this feature, so meeting AC-20 moves the strips and "Se historik" from their own row under the name into the left column, above the previous entry; the user chose this layout on 2026-12-20 over shorter text fields.
8. Handlinger: responsible staff after each action point by student, the "Vis efter" switch held by the shell, and the list per staff member. [action-points](action-points.md) describes both views and drops owners from its non-goals. Delivers AC-5, AC-21, AC-22 and AC-23. Handles Handlinger, "Medarbejder" with no responsible staff, and no reviews or action points. Renaming is checked here, because Handlinger is the last screen to show staff.
9. Deleting a staff member: the warning worked out in `domain::staff` from one read, the edit dialog's "Slet medarbejderen", the question, the deletion in one transaction through `change_file`, and the shell forgetting the staff member in what the review screen remembers. Delivers AC-24, AC-25 and AC-26. Handles Deleting a staff member, a failed deletion, a staff member deleted while the review screen remembers typed text, and the app stopped during a deletion.
10. GDPR: the PDF's text names the Fokus staff and the responsible staff, and the deletion of a student is tested to take its Fokus pairs and responsible staff with it. [gdpr](gdpr.md) describes both. Delivers AC-27 and AC-28. Handles a student deleted (GDPR).
11. The example file gets 8 made-up staff, Fokus and responsible staff and is written again; the timing test runs on it with 8 photos added to a copy; the README and its screenshots are brought up to date; and the documents are checked against the code. Delivers AC-29, AC-30, AC-31 and AC-32.
