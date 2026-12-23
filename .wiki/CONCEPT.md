# Product Concept Document: Elevgennemgang

> Authority: This document owns product purpose, users, principles, and boundaries. It does not own the implementation backlog or current architecture.

> Status: Draft, reviewed with the user on 2026-12-09. Trivsel and Parathed added with the user on 2026-12-11. Staff, Fokus and responsible staff added with the user on 2026-12-20. Individual reviews added with the user on 2026-12-21. Fokus and action points in the overview added with the user on 2026-12-21. The colour graph replaced the colour history strip with the user on 2026-12-21. Automatic updates added with the user on 2026-12-21.

---

## The Idea

Elevgennemgang is a Danish-language desktop app that replaces the Excel sheet AspIT Sønderjylland uses for its student welfare reviews ("elevgennemgange"). During a review meeting, one person types into the app on a projector while the staff discuss each student. Each student is rated on two scales, each with a status colour (red, yellow or green) and a short text: Trivsel, how the student is doing, and Parathed, how ready they are for their next step, such as a job, an internship or further education. Parathed can be left out for a student. Each student also gets any action points. Staff also use the app between meetings, to review one student when something comes up and to look students up.

Each student's review, a vurdering, is stored on its own with its date, and the app keeps every vurdering as history instead of overwriting the last one. Staff can then see how a student has moved over months and years. A student who is yellow after two years in the red has made progress. A student who was green for a long time and suddenly drops needs attention. The Excel sheet hides both patterns, and the app makes them visible.

## Problem Statement

The department reviews all of its students a few times per semester. The aim is two 90-minute afternoon reviews and one full-day thorough review per semester, but three reviews are not always realistic. All 8 staff attend. One person types the results into a shared Excel sheet shown on a projector. Between these meetings, staff sometimes need to review one student because something has happened, or to look up how a student is doing.

The Excel sheet causes two problems:

- **It is hard to work in during the meeting.** Typing, finding the right student and reading the previous entry are slow, and the meeting loses pace.
- **It does not show trends.** Earlier reviews are hard to compare with the current one. Staff cannot see at a glance how long a student has been red, whether a student is improving, or whether a stable student has suddenly dropped.

## Solution

### 1. Fast recording during the meeting

The app is built for one typist and a room full of readers. It steps through the students one at a time, starts each student's vurdering with one key, shows each student's previous vurdering next to the new one, and lets the typist record both colours, both texts and action points without leaving the keyboard. The same screen serves a review of one student between meetings, and looking students up without changing anything. The staff with Fokus on the student, a special focus on them, are shown with the student and can be changed there. Text and colours are large enough to read on a projector.

### 2. Student history

Every vurdering is stored on its own, for one student, with its own date. A meeting is the vurderinger written that day and is not stored itself. For each student, the app shows the colours, texts and action points from all their vurderinger as a timeline, so staff can see where the student came from.

### 3. Overview and trends across the student body

An overview shows all students at once, grouped by the semester they are in: a graph of their colours for Trivsel or Parathed over the last 12 months, switched with a toggle, and when their latest vurdering was. The graph places each vurdering at its date, so staff see how long a colour has lasted and who has gone a long time without a vurdering. The app highlights students whose status has dropped. Long-term improvement shows in the colour history. Each student also shows the staff with Fokus on them and what was agreed at their latest vurdering, with who is responsible, so the staff see who is already on a student. Staff can then decide which students need extra time at the next review.

### 4. Action point overview

Action points from all students appear in one easy-to-read list, so staff can see what is currently agreed for each student, the action points of their latest vurdering, without opening each student. Each action point can name the staff responsible for it, and the list can be read per staff member, so each person sees what they agreed to do. The list has no deadlines or checkboxes.

## Target Audience

Scope: a small internal tool for one department, built and maintained by one developer on the staff. It holds sensitive personal data about students, so data handling gets more care than a typical hobby project.

| Segment | Description | Key Need |
| --- | --- | --- |
| **Meeting typist** | The department head or the developer, who runs the app on the projector and types during the review. | Record each student quickly without losing the meeting's pace. |
| **Department staff** | The 8 staff in the meeting, who discuss each student and read the screen. | See a student's current situation and history at a glance, and spot who needs extra support. |
| **Other AspIT departments (later)** | Departments that might adopt the tool if it works well. | Use the same tool for their own students without changes to the code. Not a design target for the MVP. |

## Differentiation

| Alternative | Its strength | Our advantage |
| --- | --- | --- |
| **The current Excel sheet** | Everyone knows it, it is flexible and it costs nothing. | Built for the meeting flow, keeps every review as history and shows trends without manual work. |
| **Word documents or shared notes** | Free text with no structure to learn. | Fixed colours, texts and action points per student make reviews comparable over time. |
| **Microsoft 365 tools such as Lists or Forms** | Already available to the school, with data stored in the school's tenant. | Not tried, and not wanted: the staff prefer not to depend further on the Microsoft suite. A purpose-built app fits the meeting and the trend views without bending a generic tool. |

## Core Principles

1. **Meeting pace first:** The app must be faster than the Excel sheet in the meeting, or the staff will go back to Excel.
2. **History is never overwritten:** Each vurdering is a new entry. Earlier vurderinger stay readable, because trends are the main reason the app exists.
3. **Readable on a projector:** Every screen used in the meeting must be readable from across the room.
4. **Data stays local:** Student data lives in a database file that the school controls, never in a third-party cloud service. This keeps the app within what the school knows it may do under GDPR.
5. **Data can be handed over and erased:** On request, the school must be able to give a student all data the app holds about them, and to delete all of it. GDPR requires both, so neither may depend on manual work outside the app.
6. **Small and simple:** The app serves about 8 staff and 25 students. It has no user accounts and no feature that a department of this size does not need.

## Success Looks Like

It is the second afternoon review of the autumn semester. The department head opens Elevgennemgang on the meeting-room laptop and connects it to the projector. They open Gennemgang, which lists all 25 students.

Before the first student, the staff look at the overview. Two students have dropped from green to yellow since the last review, and the app marks them. One student has been red for three reviews in a row. The staff agree to spend extra time on these three today.

The head opens the first student and presses Alt+N to start the student's vurdering. The screen shows the colours, texts and action points from the student's previous vurdering, with the student's Trivsel and Parathed histories across the top. The staff discuss briefly. The head selects yellow for Trivsel and types two sentences, selects green for Parathed with a sentence about the student's coming internship, and adds one action point. They go to the next student without touching the mouse.

Students who are doing fine take a minute each. After 90 minutes, all 25 students have a new vurdering. The head opens the action point overview, reads the list aloud to confirm who does what, and closes the app. Every vurdering is saved, and each student's next vurdering will start from it.

Two weeks later, a student has a difficult week. A staff member opens the student on Gennemgang after school, starts a new vurdering and records what happened. The overview and the student's history show it straight away.

## Scope Boundaries

### In Scope (MVP)

- A Danish user interface.
- A desktop app that reads and writes a local database file.
- A register of students with their start dates: add students, and archive students who have left while keeping their history. The app calculates each student's semester and groups students by semester.
- Vurderinger: start a vurdering for one student, dated today, during a meeting or between meetings, and record a Trivsel colour and text, a Parathed colour and text, and action points. A student has at most one vurdering a day.
- The previous vurdering shown next to the new one while recording.
- A timeline of colours, texts and action points for each student.
- An overview of all students with a graph of each student's colours over the last 12 months for Trivsel or Parathed, the date of their latest, the staff with Fokus on them and the action points of their latest vurdering, with drops highlighted.
- An overview of the action points from each student's latest vurdering.
- A list of staff with initials and an optional photo, staff with Fokus on a student, and responsible staff on each action point.
- Export of all data about one student, for a GDPR access request.
- Permanent deletion of all data about one student, for a GDPR erasure request.
- The app updates itself from the project's GitHub releases.

### Out of Scope (MVP)

- User accounts, logins and per-user permissions. Everyone with access to the app sees all data. The staff list says who the staff are, not who uses the app, and anyone with the app can change it.
- More than one person editing at the same time.
- Access for students or parents.
- Integration with other school systems.
- Deadlines or completion tracking for action points.
- A record of the meetings, or of which students a meeting skipped.
- Support for several departments in one app.
- Mobile apps and hosted web versions.
- Importing earlier reviews from the Excel sheet. If old history turns out to matter, staff can enter it by hand.

## Risk Assumptions

1. **The database file can live on SharePoint.** The school is looking into storing the database file on SharePoint so it does not depend on one person's computer. A database file synced through SharePoint or OneDrive can be damaged or produce conflicting copies if two computers open it at the same time, even when only one of them writes. The architecture must account for this before the file moves to SharePoint.
2. **The school will approve the data setup.** It is known that a database file on a local machine is allowed. The rules for other setups are still unclear, and a later decision could force a different storage location.
3. **Two scales of three colours, each with a short text, are enough to see trends.** The colour scales are coarse. If staff need finer detail to see a trend, the app may need more fields, which would make the meeting slower. On 2026-12-11 the second scale, Parathed, was added with its own text, because one colour mixed how a student is doing with how ready they are for their next step. The extra colour and text must still fit the meeting's pace (assumption 4).
4. **The app will be faster than Excel in practice.** If recording takes longer than in Excel, staff will stop using the app. The meeting flow must be tested in a real review early.
5. **The app can erase every copy it controls.** Deleting a student removes them from the database file and from the app's own backups. Copies outside the app's control are not covered: earlier versions kept by SharePoint or OneDrive, exported files, and the old Excel sheet. If the database file moves to SharePoint, its version history must be handled before deletion can be trusted.
6. **Trends are useful without the Excel history.** The app starts with no earlier reviews, so trends only appear after a few reviews in the app. If that is too slow, staff can enter older reviews by hand.
