# Feature: Backups and GDPR

## Open Questions

None.

## 1. Executive Summary

**High-Level Goal:** Keep recent backup copies of the database file, and let the school answer a student's GDPR requests: export everything the app holds about the student as a Danish PDF, and delete all of it permanently, including from the backups.

**Context:** Milestone 6 in [TODO.md](../TODO.md). It covers the principle "Data can be handed over and erased" in [CONCEPT.md](../CONCEPT.md#core-principles) and the deletion design in [ARCHITECTURE.md](../ARCHITECTURE.md#1-system-shape). Export and deletion start from the history screen in [overview-and-history](overview-and-history.md). They cover all data stored by [students](students.md) and [review](review.md).

**Non-Goals:**

- Restoring a backup from inside the app. To restore, close the app and copy the backup over the main database file. A backup is a normal Elevgennemgang file and can also be opened with "Brug en anden fil" from [project-foundation](project-foundation.md) to look at it, but it should not be used as the working file.
- Deleting copies the app does not control: exported PDFs, database files copied or moved by hand, older versions kept by a sync service such as SharePoint, and the old Excel sheet ([CONCEPT.md](../CONCEPT.md#risk-assumptions)). The deletion dialog reminds the user of these.
- Finding the student's name inside other students' texts and action points. A mention of the student in another student's entry belongs to that entry, so it is neither exported nor deleted. The deletion dialog says so, so the staff can check by hand.
- Removing traces from the raw disk after the app deletes a file. Deleted files go straight past the Recycle Bin, but recovering them with forensic disk tools is outside what an application can prevent.
- Deleting a single review (FR-018, in [BACKLOG.md](../BACKLOG.md)).
- An audit log of exports and deletions.

**Requirements Covered:** FR-006, FR-007, FR-008, FR-042, NFR-04, UC-08, UC-09.

## 2. Information Architecture (The "Memory Bank")

### User Inputs

- **Export location:** a path chosen in a save dialog. Suggested file name: `Elevgennemgang - <name> - <YYYY-MM-DD>.pdf`.
- **Deletion confirmation:** the student's name, typed by the user.

### Displayed Data

- **Backup warning:** if a backup cannot be made, a warning banner: "Der kunne ikke laves en sikkerhedskopi. Dine ændringer er stadig gemt.", with the reason. Work continues.
- **Deletion dialog:** what will be deleted, that it cannot be undone, and which copies the app cannot delete.

### Persistent Data

- **Backups:** copies of the database file in a folder next to it, named after the file, for example `elevgennemgang-sikkerhedskopier` next to `elevgennemgang.sqlite`. Each copy is named with the date and time to the second, for example `elevgennemgang-2026-12-09-140512.sqlite`; if that name exists, `-2`, `-3` and so on is added. While a copy is being made, it has the extra ending `.ufaerdig`, which is removed when the copy is complete. The 10 newest complete copies in each folder are kept.
- **Known backup folders:** the app configuration lists every backup folder the app has written to (paths only, no student data), so a deletion can clear backups made next to earlier database files too.
- **Exported PDF:** written only to the path the user chose.
- **The system must NOT persist** the PDF anywhere else, including temporary files, and must not keep any record of a deleted student, including their name in a log or a deletion record.

## 3. The User Journey (Step-by-Step)

### Automatic backup (FR-042)

1. **Entry Point:** The user makes the first change in a session (a session lasts from opening a database file until the app closes or another file is opened).
2. **System Response:** Before writing the change, the core copies the database file into the backup folder with SQLite's `VACUUM INTO`, adds the folder to the known backup folders if it is new, and deletes the oldest complete copies beyond 10.
3. **Success State:** The change is saved, and the backup folder holds at most 10 copies, the newest made just before this session's first change.

### Export a student's data (FR-006)

1. **Entry Point:** The user opens a student's history, active or archived, and chooses "Gem som PDF".
2. **Action:** The user picks a location in the save dialog.
3. **System Response:** The core builds the PDF and writes it to that location.
4. **Success State:** The app shows "PDF'en er gemt" with the file path. The PDF can be handed to the student.

### Delete a student permanently (FR-007, FR-008)

1. **Entry Point:** The user opens a student's history, active or archived, and chooses "Slet eleven helt".
2. **System Response:** The deletion dialog from [DESIGN.md](../DESIGN.md#delete-student-dialog) opens. It says that all the student's reviews and action points will be deleted, that this cannot be undone, that all backups will be replaced by one new backup, that exported PDFs and other copies outside the app must be deleted by hand, and that mentions of the student in other students' entries are not deleted.
3. **Action:** The user types the student's name and chooses "Slet eleven for altid".
4. **System Response:** The core deletes all backups in every known backup folder, then deletes the student and everything belonging to them in one transaction with `secure_delete` on, then makes one new backup.
5. **Success State:** The app shows the "Elever" list with the message "Eleven er slettet". The student no longer appears anywhere in the app.

## 4. Logical Constraints (The "Rules of the Road")

### Backups

- **IF** a change is the first in a session, **THEN** a backup is made before the change is written.
- **IF** a migration is about to run, **THEN** a backup is made first, as [ARCHITECTURE.md](../ARCHITECTURE.md#2-rules) requires.
- **IF** the backup folder holds more than 10 complete copies, **THEN** the oldest are deleted until 10 remain. Only files the app named in that folder are counted or deleted.
- **IF** a backup cannot be made, **THEN** the change is still saved and the backup warning is shown. The next session tries again.
- **IF** a file with the `.ufaerdig` ending is found in a known backup folder when the app starts, **THEN** it is deleted. It is a copy that was interrupted.

### Export

- **IF** the user exports a student, **THEN** the PDF contains: the student's name, start term, archive date if archived, the staff with Fokus on them by full name ("Fokus: Bo Ravn og Karen Søgaard", left out when no one has; [staff](staff.md)), and for every review the student took part in, newest first: the date, the semester then, each scale's colour written as a word with the scale ("Trivsel: Gul", "Parathed: Ingen farve") followed by its text ([trivsel-and-parathed](trivsel-and-parathed.md)), and the action points, each with its responsible staff by full name ("Ring til mor (ansvarlige: Bo Ravn og Karen Søgaard)"). Reviews where the student had no entry say "Ingen vurdering i denne gennemgang". The PDF also gives the export date and "AspIT Sønderjylland" as the source.
- **IF** the student has never taken part in a review, **THEN** the PDF contains their details and the sentence "Eleven har ikke deltaget i nogen gennemgang".
- The PDF is generated in the Rust core with Figtree embedded, so it shows æ, ø and å correctly without network access ([ARCHITECTURE.md](../ARCHITECTURE.md#4-decisions-and-trade-offs)).
- Export reads data only. It changes nothing in the database file and does not trigger a backup.

### Deletion

- **IF** the typed name does not exactly match the student's name after removing leading and trailing spaces, **THEN** "Slet eleven for altid" stays disabled.
- **IF** the user confirms, **THEN** the steps run in this order: delete every app-made backup, complete or `.ufaerdig`, in every known backup folder; delete the student in one transaction; make one new backup next to the current database file.
- **IF** a known backup folder no longer exists, **THEN** it is removed from the list and the deletion continues.
- **IF** deleting a backup fails, **THEN** the deletion stops before the student is touched, and the app reports which backup file could not be deleted. Nothing about the student has been deleted, so the user can fix the cause (for example close a program holding the file) and try again.
- **IF** the database transaction fails, **THEN** it rolls back, the student is unchanged, and the user can try again. Backups are already gone at that point, which is acceptable: the session counts as having no backup again, so the next change makes a new one.
- **IF** the deletion succeeds, **THEN** the session's normal first-change backup is not made from before the deletion. The new backup made after the deletion counts as the session's backup.
- **IF** the student took part in a review in progress, **THEN** they disappear from that review, and its progress count changes.
- **IF** staff had Fokus on the student or were responsible for their action points, **THEN** those pairs go with the student in the same transaction; the staff members themselves stay ([staff](staff.md)).

## 5. Negative Paths & Edge Cases (The "What-Ifs")

### Error Handling

- **Export location cannot be written:** "PDF'en kunne ikke gemmes" with the path. If a partial file was written, the core deletes it.
- **A backup file is locked or read-only during deletion:** as in Deletion above, naming the file.
- **New backup after deletion fails:** the deletion stands, and the backup warning is shown. No copy containing the student exists.

### Empty States

- **No backups yet:** nothing is shown; the backup folder is created with the first backup.

### Boundary Cases

- **Student name with characters that are not allowed in Windows file names** (such as `/` or `?`): those characters are left out of the suggested PDF file name.
- **Two students with the same name:** the typed confirmation is the same for both. The dialog shows the start term as well, so the user can see which student is being deleted.
- **The backup folder contains files the app did not make:** they are left alone and not counted.
- **The database file is on a synced folder:** backups are made next to it and are synced too. The deletion removes them locally; older versions kept by the sync service are outside the app's control, as the dialog says.
- **The database file was moved or renamed:** backups next to the earlier file are still in the known backup folders and are deleted too. A copy of the database file itself left at the old location is outside the app's control.
- **Deleted text in the database file:** with `secure_delete` on, SQLite overwrites the deleted content, so a search of the file for the student's name finds nothing (NFR-04).

### Interruptions

- **App killed while making a backup:** the copy keeps its `.ufaerdig` ending and is deleted on the next start, so it never counts as one of the 10.
- **App killed during deletion after the backups are deleted but before the transaction commits:** the student is still there, unchanged. The user runs the deletion again.
- **App killed during export:** the core writes the PDF straight to the chosen path, with no temporary file. A hard kill can leave an incomplete PDF there; it is at the location the user chose and can be deleted by hand.

## 6. Interface & Interaction (The "Look and Feel")

### Visual Style

Follows [DESIGN.md](../DESIGN.md): the delete student dialog, the destructive button, secondary buttons, the error banner and the save status. The PDF is a plain document: Figtree, black text on white, no logo and no status colours, so it prints well in black and white.

### Layout

- **History screen header:** "Gem som PDF" (secondary button) and "Slet eleven helt" (secondary button with its text in the error colour, a deliberate variant so the action reads as dangerous before the dialog opens). The destructive fill is used only inside the dialog.
- **Deletion dialog:** heading, the student's name and start term, the explanation, the confirmation field, then "Annuller" and "Slet eleven for altid".

### Copywriting

Danish, following [DESIGN.md](../DESIGN.md#words-and-tone). The words "PDF" and "sikkerhedskopi" are fine; "backup", "eksport" and "database" are not. The deletion dialog's text is contractual in meaning: it must say that the deletion cannot be undone, that it removes all reviews and action points for the student, that the app's backups are replaced, that exported PDFs and other copies outside the app must be deleted by hand, and that mentions in other students' entries are not deleted. Intended wording, with the student's name filled in:

> **Slet Mads Hansen helt?**
> Alle vurderinger og handlinger for Mads Hansen bliver slettet. Det kan ikke fortrydes.
> Programmets sikkerhedskopier bliver også slettet og erstattet af en ny kopi uden Mads Hansen.
> PDF'er, kopier af filen og det gamle regneark skal I selv slette.
> Hvis Mads Hansen er nævnt i andre elevers vurderinger, bliver det ikke slettet. Tjek dem selv.
> Skriv elevens navn for at bekræfte:

## 7. Acceptance Criteria (The "Mission Accomplished" Checklist)

- [ ] The first change in a session creates a backup in the backup folder before the change is written, and the folder never holds more than 10 complete app-made copies (FR-042)
- [ ] Two backups made in the same second get different names
- [ ] A failed backup shows the warning and the change is still saved
- [ ] A backup is made before a migration runs
- [ ] The user can export an active or archived student to a PDF at a chosen location, with every review, both scales' colours as words with their texts, and action points, and æ, ø and å shown correctly (FR-006, UC-08)
- [ ] Exporting writes no file anywhere except the chosen location
- [ ] "Slet eleven for altid" stays disabled until the student's name is typed exactly (FR-007)
- [ ] After deleting a test student, a byte search of the database file for the student's name, Trivsel and Parathed texts and an action point finds nothing (FR-007, NFR-04)
- [ ] After deleting a test student, the backup folder holds exactly one backup, and a byte search of it finds none of the student's text (FR-008, UC-09)
- [ ] After moving the database file to a new folder, deleting a student also deletes the backups next to the old location (FR-008)
- [ ] If a backup file cannot be deleted, the student is not deleted and the error names the file
- [ ] After deleting a test student, the app log contains none of the student's text (NFR-04)
- [ ] Deleting a student who is in the review in progress removes them from that review's list
