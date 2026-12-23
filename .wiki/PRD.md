# Product Requirements Document: Elevgennemgang

> Authority: This document owns product-level requirements — goals, success metrics, user journeys, functional and non-functional requirements, and release criteria. It does not own product purpose or scope boundaries, feature-level design, the delivery schedule, or current architecture.

This document translates the vision in [CONCEPT.md](./CONCEPT.md) into testable requirements for **Elevgennemgang**. It answers: what must the product do, how well must it do it, and how do we know it is ready to ship?

For why the product exists and who it serves, see [CONCEPT.md](./CONCEPT.md). For detailed requirements of an individual feature, see its feature spec in [features/](features/README.md). For when work is scheduled, see [TODO.md](./TODO.md).

---

## 1. Overview

**Release target:** MVP

**Status:** Draft, reviewed with the user on 2026-12-09. Trivsel and Parathed added with the user on 2026-12-11. Staff, Fokus and responsible staff added with the user on 2026-12-20. Individual reviews added with the user on 2026-12-21. Automatic updates added with the user on 2026-12-21.

The MVP replaces the Excel sheet in the department's review meetings. It covers the four pillars in [CONCEPT.md](./CONCEPT.md#solution): fast recording during the meeting and of one student between meetings, a history per student, an overview with trends across all students, and an overview of action points. It runs as a Danish-language desktop app on the meeting laptop and stores all data in one local database file.

---

## 2. Goals and Non-Goals

### 2.1 Goals

1. **Replace the Excel sheet:** The department runs its review meetings in the app, and the Excel sheet is no longer updated.
2. **Keep the meeting on pace:** A regular review of all students fits in the planned 90 minutes, with time left for the students who need extra support.
3. **Make trends visible:** Staff can see how each student has developed across vurderinger, and the app points out students who have dropped.

### 2.2 Non-Goals

- Product-wide exclusions are listed in [CONCEPT.md](./CONCEPT.md#out-of-scope-mvp). The MVP adds no release-specific exclusions.

---

## 3. Success Metrics

The app has no telemetry. Metrics are measured by the meeting typist and the staff.

| Metric | Goal | Baseline | Target | Measurement method |
| --- | --- | --- | --- | --- |
| Meetings run in the app | 1 | 0 | Every meeting after the first trial meeting | Count of days on which most current students got a vurdering, compared with meetings held. |
| Regular review fits the time slot | 2 | Not measured in Excel | All active students recorded within 90 minutes | Typist notes start and end time for the first three reviews in the app. |
| Time to answer "how has this student developed?" | 3 | Not practical in Excel | Under 30 seconds from the overview | Typist times a few lookups during or after a review. |
| Staff opinion | 1, 2, 3 | — | Staff prefer the app to Excel | Short show of hands after the first and third meeting in the app. |

---

## 4. Users and Use Cases

Segments are defined in [CONCEPT.md](./CONCEPT.md#target-audience).

| ID | Segment | Use case | Priority |
| --- | --- | --- | --- |
| UC-01 | Meeting typist | As the typist, I want to record a Trivsel colour and text, a Parathed colour and text, and action points for each student in turn so that the review keeps pace with the discussion. | Must |
| UC-02 | Department staff | As a staff member, I want to see a student's previous entry while we discuss them so that we build on what we agreed last time. | Must |
| UC-03 | Department staff | As a staff member, I want to see all students' current and recent Trivsel and Parathed colours at once so that we can choose who needs extra time. | Must |
| UC-04 | Department staff | As a staff member, I want to see one student's full history so that I can tell whether they are improving or declining. | Must |
| UC-05 | Department staff | As a staff member, I want to see each student's current action points, from their latest vurdering, in one list so that we know what was agreed. | Must |
| UC-06 | Meeting typist | As the typist, I want to add new students with their start date and archive students who have left so that Gennemgang lists the right students, grouped by semester. | Must |
| UC-07 | Meeting typist | As the typist, I want to correct an entry after the meeting so that typos and mistakes do not stay in the history. | Should |
| UC-08 | Meeting typist | As the typist, I want to export all data about one student so that the school can answer the student's GDPR access request. | Must |
| UC-09 | Meeting typist | As the typist, I want to permanently delete all data about one student so that the school can carry out the student's GDPR erasure request. | Must |
| UC-10 | Meeting typist | As the typist, I want to keep a list of the staff with their initials and photos so that students and action points can be tied to them. | Must |
| UC-11 | Department staff | As a staff member, I want to see which staff have Fokus on a student so that we know who follows the student closely. | Must |
| UC-12 | Department staff | As a staff member, I want to see who is responsible for each action point, also as a list per staff member, so that each of us knows what we agreed to do. | Must |
| UC-13 | Department staff | As a staff member, I want to record a vurdering for one student between meetings, and to look a student up without changing anything, so that what happens between meetings is in the history too. | Must |
| UC-14 | Department staff | As a staff member, I want the app to keep itself up to date so that I never have to look for a new version. | Must |

---

## 5. User Journeys

### 5.1 Run a meeting

**Covers:** UC-01, UC-02

1. The typist opens Gennemgang, which lists every active student who has started.
2. The app opens the first student without a Trivsel colour today and shows their latest vurdering.
3. The typist presses Alt+N to start the student's vurdering, dated today, with their latest vurdering next to it.
4. The typist selects a Trivsel colour and types a Trivsel text, does the same for Parathed where it applies, and adds zero or more action points, using the keyboard only.
5. The typist moves to the next student. The app saves the vurdering without a separate save step. A student the staff skip gets no vurdering.
6. The progress line shows how many students have a Trivsel colour today, and says when all of them have one. Parathed may be left out for any student.

**Failure paths:** If the app closes or the laptop loses power mid-meeting, the typist reopens the app, and each student with a vurdering from today opens with it, with all entered data present. If the database file cannot be opened or written, the app shows a Danish error message that names the file keeps everything the typist has entered on screen, shows that it is not saved, and asks before the window is closed.

### 5.2 Choose who needs extra time

**Covers:** UC-03

1. The typist opens the overview before or during a meeting.
2. The app shows every active student with their current and recent Trivsel colours. The typist can switch to their Parathed colours.
3. Students whose most recent colour on the scale shown is worse than their colour on that scale before it are marked.
4. Each student also shows the staff with Fokus on them and the action points of their latest vurdering with who is responsible for each.
5. The staff choose which students to spend extra time on.

**Failure paths:** A student with no vurderinger yet shows as having no colour, not as an error.

### 5.3 Look up a student's history

**Covers:** UC-04

1. From the overview or the review screen, the user opens a student.
2. The app shows the student's Trivsel and Parathed colours from every vurdering in date order, and the texts and action points of each vurdering.

**Failure paths:** A student with one vurdering or none shows what exists, with no trend marked.

### 5.4 Review the action points

**Covers:** UC-05

1. At the end of a meeting, the typist opens the action point overview.
2. The app lists the action points of each current student's latest vurdering, grouped by student, each with the vurdering's date.

**Failure paths:** If no current student's latest vurdering has action points, the list says so.

### 5.5 Maintain the student list

**Covers:** UC-06

1. The typist adds a new student with their name and start date.
2. The student appears in the overview and on Gennemgang, under the semester the app calculates for them.
3. The typist archives a student who has left. The student no longer appears in the overview or on Gennemgang, but their history can still be opened.

**Failure paths:** The app warns before adding a student whose name matches an existing student.

### 5.6 Answer a GDPR request

**Covers:** UC-08, UC-09

1. The typist finds the student, whether active or archived.
2. For an access request, the typist exports the student's data. The app writes one file with every entry about the student, which the school can hand over.
3. For an erasure request, the typist chooses to delete the student. The app explains that the deletion cannot be undone and asks the typist to confirm by typing the student's name.
4. After deletion, the student no longer appears anywhere in the app, and no vurdering, action point or app backup contains their data.

**Failure paths:** If the export file cannot be written, the app says so and names the location. If the deletion fails partway, the app reports it, and running the deletion again completes it.

### 5.7 Review one student between meetings

**Covers:** UC-13

1. A staff member opens Gennemgang and chooses the student.
2. The app shows the student's latest vurdering, strips and Fokus, and changes nothing.
3. The staff member chooses "Start ny vurdering" and records the vurdering as in a meeting.
4. The overview, the student's history and the action point overview show it as the student's latest vurdering.

**Failure paths:** If the student already has a vurdering dated today, it opens for changing instead, because a student has at most one vurdering a day.

---

## 6. Functional Requirements

### 6.1 Students

| ID | Requirement | Priority | Use case | Feature spec |
| --- | --- | --- | --- | --- |
| FR-001 | The system shall let the user add a student with a name and a start date. Students start in August or January. | Must | UC-06 | [students](features/students.md) |
| FR-002 | The system shall let the user change a student's name and start date. | Must | UC-06 | [students](features/students.md) |
| FR-003 | The system shall let the user archive a student. An archived student is excluded from Gennemgang and from the overview, and their history is kept. The app never archives a student on its own, because students may graduate early or late. | Must | UC-06 | [students](features/students.md) |
| FR-004 | The system shall let the user list archived students and restore one. | Should | UC-06 | [students](features/students.md) |
| FR-005 | The system shall calculate which semester a student is in on a given date from their start date. A new semester starts on 1 August and on 1 January, so a student who started in August is in semester 2 from 1 January. The programme has no fixed length, so the count keeps going until the student is archived. For a vurdering, the semester is calculated for its date. | Must | UC-06 | [students](features/students.md) |
| FR-006 | The system shall export all data about one student, active or archived, to one file that can be read without the app: name, start date, the staff with Fokus on them (FR-052), and the date, Trivsel and Parathed colours and texts, and action points with their responsible staff (FR-053) of every vurdering. The file is a PDF in Danish. | Must | UC-08 | [gdpr](features/gdpr.md), [trivsel-and-parathed](features/trivsel-and-parathed.md), [staff](features/staff.md), [individual-reviews](features/individual-reviews.md) |
| FR-007 | The system shall permanently delete one student, active or archived, with all of their vurderinger and action points, after the user confirms by typing the student's name. | Must | UC-09 | [gdpr](features/gdpr.md), [individual-reviews](features/individual-reviews.md) |
| FR-008 | After a deletion (FR-007), no backup made by the app (FR-042) shall contain the deleted student's data. | Must | UC-09 | [gdpr](features/gdpr.md) |

### 6.2 Reviews

| ID | Requirement | Priority | Use case | Feature spec |
| --- | --- | --- | --- | --- |
| FR-010 | The system shall let the user start a vurdering for one student, dated today, and change the date of the student's latest vurdering: not after today, and after the date of the student's vurdering before it. | Must | UC-01 | [review](features/review.md), [individual-reviews](features/individual-reviews.md) |
| FR-011 | The review screen shall list every student who is active and has started, grouped by their semester today (FR-005) and alphabetical by name within each semester. | Must | UC-01 | [review](features/review.md), [individual-reviews](features/individual-reviews.md) |
| FR-012 | For each vurdering, the system shall record a Trivsel colour and a free-text Trivsel text, a Parathed colour and a free-text Parathed text, and zero or more action points, each a line of free text. Each colour is red, yellow or green, or none. Trivsel is how the student is doing; Parathed is how ready they are for their next step, such as a job, an internship or further education. | Must | UC-01 | [review](features/review.md), [trivsel-and-parathed](features/trivsel-and-parathed.md), [individual-reviews](features/individual-reviews.md) |
| FR-013 | While the user records a vurdering, the system shall show the student's vurdering before it. | Must | UC-02 | [review](features/review.md), [trivsel-and-parathed](features/trivsel-and-parathed.md), [individual-reviews](features/individual-reviews.md) |
| FR-014 | The user shall be able to record a vurdering and move between students using the keyboard only. | Must | UC-01 | [review](features/review.md), [trivsel-and-parathed](features/trivsel-and-parathed.md), [individual-reviews](features/individual-reviews.md) |
| FR-015 | The system shall save each change without a separate save action. | Must | UC-01 | [review](features/review.md), [trivsel-and-parathed](features/trivsel-and-parathed.md), [individual-reviews](features/individual-reviews.md) |
| FR-016 | A student shall get a vurdering only when the user starts one, so the user can leave a student without one. | Must | UC-01 | [review](features/review.md), [trivsel-and-parathed](features/trivsel-and-parathed.md), [individual-reviews](features/individual-reviews.md) |
| FR-017 | The system shall let the user change a vurdering older than the student's latest. | Should | UC-07 | — |
| FR-018 | The system shall let the user delete a vurdering made by mistake. | Should | UC-01 | — |
| FR-019 | The review screen shall show each student's latest vurdering without changing anything, and let the user start a new vurdering per student. A student has at most one vurdering a day, and each student's latest vurdering can be changed. | Must | UC-01, UC-13 | [individual-reviews](features/individual-reviews.md) |

### 6.3 History and overview

| ID | Requirement | Priority | Use case | Feature spec |
| --- | --- | --- | --- | --- |
| FR-020 | The system shall show, for one student, the staff with Fokus on them (FR-052), and the date, Trivsel and Parathed colours and texts, and action points with their responsible staff (FR-053) of every vurdering, in date order. | Must | UC-04 | [overview-and-history](features/overview-and-history.md), [trivsel-and-parathed](features/trivsel-and-parathed.md), [staff](features/staff.md), [individual-reviews](features/individual-reviews.md), [colour-graph](features/colour-graph.md) |
| FR-021 | The system shall show an overview of all active students, grouped by their semester today, with each student's Trivsel or Parathed colours (FR-026) from their vurderinger in the last 12 months, each at its date on a time axis that is the same for every student, the date of their latest vurdering, the staff with Fokus on them (FR-052), and the action points of their latest vurdering with their responsible staff (FR-053). | Must | UC-03 | [overview-and-history](features/overview-and-history.md), [trivsel-and-parathed](features/trivsel-and-parathed.md), [individual-reviews](features/individual-reviews.md), [overview-fokus-and-action-points](features/overview-fokus-and-action-points.md), [colour-graph](features/colour-graph.md) |
| FR-022 | The overview shall mark a student whose most recent colour on the scale shown (FR-026) is worse than their colour on that scale before it, comparing the student's two most recent vurderinger that have a colour on that scale. | Must | UC-03 | [overview-and-history](features/overview-and-history.md), [trivsel-and-parathed](features/trivsel-and-parathed.md), [individual-reviews](features/individual-reviews.md) |
| ~~FR-023~~ | ~~The overview shall mark a student whose latest colour is better than their colour over a longer period.~~ Retired 2026-12-09: staff read improvement from the colour history (FR-020, FR-021) without a flag. | — | UC-03 | — |
| FR-024 | The user shall be able to open a student's history from the overview and from the review screen. | Must | UC-03, UC-04 | [overview-and-history](features/overview-and-history.md) |
| FR-025 | The user shall be able to sort or filter the overview by latest colour. | Could | UC-03 | — |
| FR-026 | The user shall be able to switch the overview between Trivsel and Parathed colours. Trivsel is shown by default. | Must | UC-03 | [trivsel-and-parathed](features/trivsel-and-parathed.md) |

### 6.4 Action points

| ID | Requirement | Priority | Use case | Feature spec |
| --- | --- | --- | --- | --- |
| FR-030 | The system shall list the action points of each current student's latest vurdering, with its date, grouped by student or by staff member (FR-054). | Must | UC-05 | [action-points](features/action-points.md), [staff](features/staff.md), [individual-reviews](features/individual-reviews.md) |
| ~~FR-031~~ | ~~The user shall be able to choose an earlier review in the action point overview.~~ Retired 2026-12-21: vurderinger are stored per student, so there is no single earlier review to choose; the overview shows each student's latest vurdering (FR-030). | — | UC-05 | — |

### 6.5 Data file

| ID | Requirement | Priority | Use case | Feature spec |
| --- | --- | --- | --- | --- |
| FR-040 | The system shall store all data in one database file on the local file system. | Must | UC-01 | [project-foundation](features/project-foundation.md) |
| FR-041 | The user shall be able to choose which database file the app opens, and the app shall remember the choice. This lets the file move to another location later without code changes. | Must | UC-01 | [project-foundation](features/project-foundation.md) |
| FR-042 | The system shall make a backup copy of the database file before it changes the file for the first time in a session. It keeps the 10 latest copies next to the database file. | Should | UC-01 | [gdpr](features/gdpr.md) |

### 6.6 Staff

| ID | Requirement | Priority | Use case | Feature spec |
| --- | --- | --- | --- | --- |
| FR-050 | The system shall let the user add, rename and delete staff members, each with a name, initials of 2 to 4 letters that no other staff member has, and an optional photo. | Must | UC-10 | [staff](features/staff.md) |
| FR-051 | Deleting a staff member shall remove them from every student and action point, after a warning that names the current students they have Fokus on and the action points in current students' latest vurderinger they are responsible for. | Must | UC-10 | [staff](features/staff.md), [individual-reviews](features/individual-reviews.md) |
| FR-052 | The system shall let the user give a student zero or more staff with Fokus, a special focus on that student, from the student list and from the review screen. | Must | UC-11 | [staff](features/staff.md) |
| FR-053 | The system shall let the user make zero or more staff responsible for each action point while recording it. | Must | UC-12 | [staff](features/staff.md) |
| FR-054 | The action point overview shall show each action point's responsible staff, and let the user list the action points by staff member instead of by student. | Must | UC-12 | [staff](features/staff.md), [individual-reviews](features/individual-reviews.md) |

### 6.7 Updates

| ID | Requirement | Priority | Use case | Feature spec |
| --- | --- | --- | --- | --- |
| FR-060 | Each time the app starts, the system shall look for a newer version in the project's GitHub releases and, if there is one, install it before the file opens, without administrator rights and without any action by the user. If that is not possible, the app opens in the version that is installed. | Must | UC-14 | [auto-update](features/auto-update.md) |

---

## 7. Non-Functional Requirements

| ID | Category | Requirement | Verification |
| --- | --- | --- | --- |
| NFR-01 | Performance | Moving to the next student and opening a student's history each take under 200 ms with 50 students and 30 meetings' worth of vurderinger. The app is ready to use within 5 seconds of launch. A start that installs a new version may take longer. | Manual timing on the meeting laptop with generated test data. |
| NFR-02 | Reliability | No entered text is lost if the app or the laptop stops unexpectedly; at most the last second of typing may be lost. | Test that kills the app process during recording and checks the database. |
| NFR-03 | Security | The app's only network connections are to GitHub, when it starts, to find and download a new version of itself. They carry nothing about the students, the staff or the file. | Review of dependencies and a network monitor during a test session, which shows connections to GitHub at start and no others. |
| NFR-04 | Privacy | Student data exists only in the database file, its backups and files the user exports on purpose (FR-006). The app writes no student data to logs, temporary files or telemetry. After a deletion (FR-007), the deleted student's text cannot be recovered from the database file, for example from unused space in the file. | Code review and a check of the files the app writes during a test session. |
| NFR-05 | Accessibility | Every screen used in a meeting is readable on a projector from the back of the meeting room: body text at least 18 px at 100 % scaling, and text contrast meeting WCAG 2.2 AA. Details belong in [DESIGN.md](./DESIGN.md). | Contrast check, and a look at the projector in the meeting room. |
| NFR-06 | Compatibility | Runs on the meeting laptop: Windows 11, shown on the projector at 1920 × 1080. | Run the release build on the meeting laptop. |
| NFR-07 | Localisation | All interface text is Danish. Dates use the Danish format (e.g. 9. december 2026 or 09-12-2026). Names with æ, ø and å are stored, shown and sorted correctly. | Test with Danish names and a review of all interface text. |

---

## 8. Constraints and Dependencies

### 8.1 Constraints

- **Data stays local:** Student data may be stored in a database file on a local machine. Other locations need approval from the school. Source: the school's current GDPR position, as described in [CONCEPT.md](./CONCEPT.md#risk-assumptions).
- **One developer:** The app is built and maintained by one member of staff, so the design favours few moving parts and few dependencies.
- **No Microsoft dependency in the app:** The staff prefer not to depend further on the Microsoft suite, so the app does not require Microsoft 365 services. The school may still choose to store the database file on SharePoint.
- **One user at a time:** Only one person edits at a time, so the app does not need to handle simultaneous edits.

### 8.2 Dependencies

| Dependency | Used for | Risk if unavailable | Mitigation |
| --- | --- | --- | --- |
| The meeting laptop | All requirements | No meeting can be run in the app. | Any laptop that can open the database file can run the app (FR-041). |
| Storage location of the database file (local disk, later possibly SharePoint) | FR-040, FR-041 | Data is unavailable, or a synced copy is damaged. | Backups (FR-042). Moving the file to SharePoint needs an architecture decision first; see [CONCEPT.md](./CONCEPT.md#risk-assumptions). |
| GitHub releases | FR-060 | New versions do not arrive. | The app opens in the version that is installed. |

---

## 9. Release Criteria

- [ ] All **Must** functional requirements implemented and covered by passing tests
- [ ] All critical user journeys in section 5 verified end to end, including failure paths
- [ ] All non-functional requirements in section 7 measured and met
- [ ] Pre-delivery checklist in [DESIGN.md](./DESIGN.md) passes for all shipped UI
- [ ] [ARCHITECTURE.md](./ARCHITECTURE.md) lists every known gap between the shipped system and the intended architecture
- [ ] One real review meeting has been run in the app from start to finish, without falling back to Excel

---

## 10. Open Questions

| # | Question | Affects | Owner | Status |
| -- | --- | --- | --- | --- |
| — | No open questions. | — | — | — |

---

## Maintenance

- **Keep IDs stable.** Never renumber a requirement; retire it with a strikethrough and a note so references in specs, tests, and PRs stay valid.
- **Push detail down.** When a requirement grows beyond one testable sentence, move the detail into the feature spec and link to it.
- **Push purpose up.** If a change alters why the product exists or who it serves, update [CONCEPT.md](./CONCEPT.md) first, then reconcile this document.
- **Reconcile on ship.** When a release ships, mark its requirements as delivered and start the next release's goals from section 2.
