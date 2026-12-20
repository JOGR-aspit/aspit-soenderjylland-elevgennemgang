# Feature: Students

## Open Questions

None.

## 1. Executive Summary

**High-Level Goal:** Let the typist keep the list of students up to date (add, rename, archive and restore) and show each student's current semester, so every review lists the right students in the right groups.

**Context:** Milestone 2 in [TODO.md](../TODO.md). It builds on [project-foundation](project-foundation.md) and adds the first data table. Reviews (milestone 3) take their list of students and their grouping from this feature. The overview and history (milestone 4) and GDPR export and deletion (milestone 6) also start from a student in this list. [staff](staff.md) gives each student zero or more staff with Fokus, a special focus on them, chosen from their row.

**Non-Goals:**

- Permanent deletion and export of a student. Both belong to milestone 6 ([TODO.md](../TODO.md)).
- A student's history. It belongs to milestone 4; until then, archived students are listed but have nothing to open.
- Archiving students automatically when they graduate. The user decided the typist archives by hand ([PRD.md](../PRD.md), FR-003).
- Searching or filtering. The department has about 25 students.

**Requirements Covered:** FR-001, FR-002, FR-003, FR-004, FR-005, NFR-07 (Danish sorting of names), UC-06.

## 2. Information Architecture (The "Memory Bank")

### User Inputs

- **Navn:** the student's name in one field, typed as it is said, for example "Mads Hansen". Required. Leading and trailing spaces are removed. 1 to 100 characters after that.
- **Starttidspunkt:** the semester the student started, chosen as a term ("August" or "Januar") and a year (2000 to next year). Default: the most recent term start on or before today. On 9 December 2026 that is August 2026.

### Displayed Data

- **Active students:** grouped by their semester today, with semester 1 first. Within a group, names are sorted with Danish rules (`Intl.Collator('da')`), so æ, ø and å come after z.
- **Students who have not started yet:** a student whose start is after today has no semester yet. They are listed in a last group, "Starter senere", with their start term (for example "Starter august 2027").
- **Archived students:** shown only when the user turns on "Vis tidligere elever", in a separate section below the active students, sorted by name, with the date they were archived.
- **Semester label:** "1. semester", "2. semester" and so on.
- **Fokus:** each row, current and former, shows the staff with Fokus on the student as chips on its Fokus button, sorted by name, or "Ingen fokus" ([staff](staff.md)). The button opens the staff picker, where each tick is saved at once.

### Persistent Data

A new migration adds a `students` table to the database file:

- **Name:** as entered, after trimming.
- **Start month:** stored as the first day of the start month, `YYYY-01-01` or `YYYY-08-01`. Only January and August are allowed.
- **Archived on:** the date the student was archived, or empty for an active student.
- **The system must NOT persist** the semester. It is always calculated from the start month and a date, so it can never go stale ([ARCHITECTURE.md](../ARCHITECTURE.md#1-system-shape)).

## 3. The User Journey (Step-by-Step)

### Add students

1. **Entry Point:** The user selects "Elever" in the header navigation. This is the app's start screen until milestone 3 adds reviews.
2. **Action:** The user chooses "Tilføj elev".
3. **System Response:** A form opens with "Navn" focused and "Startede" set to the default.
4. **Action:** The user types a name, adjusts the start term if needed and presses Enter.
5. **System Response:** The student is saved and appears in the list under their semester. The form stays open with the name cleared and the same start term, so the next student can be typed straight away.
6. **Success State:** The user presses Escape or "Luk" when done. All added students are in the list.

### Rename or change the start term

1. **Entry Point:** The user chooses "Redigér" on a student's row.
2. **Action:** The user changes the name or the start term and presses Enter.
3. **System Response:** The change is saved, and the student moves to the right group and position.
4. **Success State:** The list shows the new name and semester.

### Archive a student

1. **Entry Point:** The user chooses "Flyt til tidligere elever" on an active student's row.
2. **System Response:** The student is archived at once, without a confirmation, because archiving can be undone. The student leaves the active list.
3. **Success State:** The student appears in the archived section with today's date.

### Restore a student

1. **Entry Point:** The user turns on "Vis tidligere elever" and chooses "Flyt tilbage" on an archived student's row.
2. **System Response:** The archive date is cleared and the student returns to the active list.
3. **Success State:** The student is listed under their semester again.

## 4. Logical Constraints (The "Rules of the Road")

### Semester calculation (FR-005)

The calculation is a pure function in the Rust domain module, as [ARCHITECTURE.md](../ARCHITECTURE.md#2-rules) requires. The interface displays its result.

- **IF** the date is before the student's start month, **THEN** the student has no semester.
- **IF** the date is on or after the start month, **THEN** the semester is 1 plus the number of semester starts (1 January and 1 August) after the start month and on or before the date.
- Examples: a student who started in August 2025 is in semester 1 from 1 August 2025, semester 2 from 1 January 2026 and semester 3 from 1 August 2026. A student who started in January 2026 is in semester 1 from 1 January 2026 and semester 2 from 1 August 2026.
- **IF** the student stays longer than usual, **THEN** the count keeps going. There is no upper limit.

### Active and archived

- **IF** a student has an archive date, **THEN** they are archived: excluded from the active list and, from milestone 3, from new reviews.
- **IF** a student is restored, **THEN** their data is unchanged apart from the cleared archive date.
- **IF** a student's start term changes, **THEN** their semester changes everywhere it is calculated, including in earlier reviews shown later. This is intended: the start term was wrong, not the history.

### Names

- **IF** the trimmed name is empty or longer than 100 characters, **THEN** the form shows an error under the field and does not save.
- **IF** the trimmed name matches another student's name, active or archived, ignoring upper and lower case, **THEN** the app warns and names the other student's start term, and the user can choose to save anyway. Two students can share a name.
- **IF** a student is edited without changing their name, **THEN** the app saves without repeating the warning, even if another student shares the name. The user already confirmed the shared name when it was saved, and a new start term should not ask again.

## 5. Negative Paths & Edge Cases (The "What-Ifs")

### Error Handling

- **Saving fails (for example the database file has become read-only):** the form stays open with the input kept, and the save status and error banner from [DESIGN.md](../DESIGN.md#save-status) appear.

### Empty States

- **No students at all:** "Ingen elever endnu" with the action "Tilføj elev".
- **No archived students, with "Vis tidligere elever" on:** "Ingen tidligere elever".

### Boundary Cases

- **Name with æ, ø, å, hyphens or apostrophes:** stored and shown as typed, sorted with Danish rules.
- **Start term in the future:** allowed, so new students can be added before they start. They show under "Starter senere".
- **Start term changed to a later term than today:** the student moves to "Starter senere".
- **Semester boundary days:** a student who started in August is in semester 1 on 31 December and semester 2 on 1 January.

### Interruptions

- **App closed with the add form open and a name typed but not saved:** the unsaved name is lost. Only students saved with Enter or "Gem" are kept. Each save is its own transaction, so earlier students in the same batch are safe.

## 6. Interface & Interaction (The "Look and Feel")

### Visual Style

Follows [DESIGN.md](../DESIGN.md): buttons, text inputs, empty states, the save status, and list rows at `row-height` with semester headings in `label-lg`. Names use `body-md`. No status colours appear in this feature, because no reviews exist yet.

### Layout

- **Header:** the navigation gets its first item, "Elever".
- **Student list:** the action "Tilføj elev" and the toggle "Vis tidligere elever" above the list. One section per semester with a heading, then "Starter senere", then the archived section when shown. Each row has the name, the start term in `on-surface-variant`, the Fokus button ([staff](staff.md)), and the actions "Redigér" and "Flyt til tidligere elever" (or "Flyt tilbage" for archived students). Milestone 4 adds "Se historik" to every row, active and archived ([overview-and-history](overview-and-history.md)).
- **Add and edit form:** a dialog with "Navn", "Startede" as a term choice and a year field, and the buttons "Gem" and "Luk". The duplicate-name warning appears inside the dialog above the buttons, with "Gem alligevel".

### Copywriting

Danish, following the rules and word list in [DESIGN.md](../DESIGN.md#words-and-tone). In particular, archived students are called "tidligere elever" everywhere. Exact wording is not otherwise contractual.

## 7. Acceptance Criteria (The "Mission Accomplished" Checklist)

- [ ] The user can add a student with a name and a start term, and the student appears under the right semester (FR-001, UC-06)
- [ ] After adding a student, the form stays open with the same start term so several students can be added in a row
- [ ] An empty name or a name over 100 characters is rejected with an error under the field
- [ ] Adding a student whose name matches an existing student shows a warning, and the user can still save
- [ ] The user can change a student's name and start term, and the list updates (FR-002)
- [ ] The user can archive a student, who then leaves the active list and appears in the archived section with the date (FR-003)
- [ ] The user can list archived students and restore one, who returns to the active list unchanged (FR-004)
- [ ] Unit tests in Rust cover the semester calculation: August and January starts, 31 December and 1 January, 31 July and 1 August, a date before the start, and a student in semester 7 or later (FR-005)
- [ ] Students are grouped by semester with semester 1 first, and students who have not started are listed under "Starter senere"
- [ ] Within a group, names starting with Æ, Ø and Å are sorted after Z (NFR-07)
- [ ] A migration adds the students table, and opening a database from milestone 1 upgrades it
- [ ] No student name appears in the app log after adding, renaming, archiving and restoring students
