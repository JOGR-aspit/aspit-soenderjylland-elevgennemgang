# Feature: Project Foundation

## Open Questions

None.

## 1. Executive Summary

**High-Level Goal:** Set up the empty app, its database file handling, its look and its build pipeline, so every later milestone adds features to a working, installable app instead of setting up infrastructure.

**Context:** Milestone 1 in [TODO.md](../TODO.md). It builds the structure that [ARCHITECTURE.md](../ARCHITECTURE.md) describes and the themes, tokens and font that [DESIGN.md](../DESIGN.md) defines. Every later feature depends on it. It contains no student data features; students arrive in milestone 2.

**Non-Goals:**

- No students, reviews, overview, action points, backups or export. Those belong to milestones 2 to 6.
- No data tables. Each later feature adds the tables it needs through a migration.
- No code signing. The installer is unsigned; the user decided that clicking past the SmartScreen warning is acceptable.
- No automatic updates in this milestone. Since [auto-update](auto-update.md), the app finds and installs a new version itself when it starts, and that is its only use of the network.

**Requirements Covered:** FR-040, FR-041, NFR-01 (launch time only), NFR-03, NFR-06.

## 2. Information Architecture (The "Memory Bank")

### User Inputs

- **Database file to create:** a path chosen in a save dialog. The suggested file name is `elevgennemgang.sqlite`. The dialog filters on `.sqlite`.
- **Database file to open:** a path chosen in an open dialog, filtered on `.sqlite`.
- **Theme:** light or dark. Default light.

### Displayed Data

- **Current database file:** the file name in the settings menu, with the full path on hover.
- **Theme choice:** the selected option in the theme switch in the header.
- **Startup error:** when the remembered file cannot be opened, the reason and the full path.

### Persistent Data

Two places, as [ARCHITECTURE.md](../ARCHITECTURE.md) decides:

- **App configuration** (a JSON file in the Tauri app config directory for the current Windows user): the path of the last opened database file and the theme choice. Written when either changes.
- **Database file** (wherever the user put it): at this milestone it holds only SQLite's own settings: an `application_id` that marks it as an Elevgennemgang file, and `user_version` for the schema version. Later features add tables.
- **App log** (in the Tauri app log directory): error kinds and IDs only, never student data, as the logging rule in [ARCHITECTURE.md](../ARCHITECTURE.md#2-rules) requires.
- **The system must NOT persist** student data anywhere other than the database file. This includes the app configuration, the log and temporary files.

## 3. The User Journey (Step-by-Step)

### First start

1. **Entry Point:** The user installs the app from the installer and starts it. No database file is remembered.
2. **System Response:** The app opens maximized and shows a start screen with two actions: "Opret en ny fil" and "Åbn en fil, I allerede har".
3. **Action:** The user chooses "Opret en ny fil" and picks a location in the save dialog.
4. **System Response:** The core creates the file, sets its `application_id`, runs all migrations and remembers the path.
5. **Success State:** The app shows its main shell: the header with the AspIT mark, the app name, the save status "Gemt", the theme switch and the settings menu. The content area shows an empty state saying the database is open and that students are added in a later version.

### Later starts

1. **Entry Point:** The user starts the app. A database file is remembered.
2. **System Response:** The core opens the remembered file, checks that it is an Elevgennemgang file, runs any pending migrations and shows the main shell.
3. **Success State:** The main shell shows within 5 seconds of launch (NFR-01).

### Open another database file

1. **Entry Point:** The user opens the settings menu and chooses "Brug en anden fil".
2. **Action:** The user chooses to create a new file or open an existing one, as on first start.
3. **System Response:** The core closes the current file, opens the new one and remembers its path.
4. **Success State:** The main shell shows the new file's name in the settings menu.

### Switch theme

1. **Entry Point:** The user selects "Lys" or "Mørk" in the header.
2. **System Response:** The whole window changes theme at once and the choice is saved in the app configuration.
3. **Success State:** The next start opens in the chosen theme.

### Release a new version (developer)

1. **Entry Point:** The developer pushes a version tag such as `v0.1.0` to GitHub.
2. **System Response:** A GitHub Actions workflow on a Windows runner runs all checks, builds the installer and attaches it to a draft GitHub release for that tag.
3. **Success State:** The developer downloads the installer from the release and installs it on the meeting laptop.

## 4. Logical Constraints (The "Rules of the Road")

### Opening a database file

- **IF** the file has no `application_id` and no tables (a new, empty file), **THEN** the core sets the Elevgennemgang `application_id` and runs all migrations.
- **IF** the file's `application_id` is not Elevgennemgang's, **THEN** the core refuses to open it, does not change it, and the app shows that the file is not an Elevgennemgang database.
- **IF** the file's `user_version` is higher than the newest migration the app knows, **THEN** the core refuses to open it, does not change it, and the app says the file was made by a newer version of the app.
- **IF** the file's `user_version` is lower than the newest migration, **THEN** the core runs the missing migrations in order, each in its own transaction, and stops at the first failure without running later ones.
- **IF** a file is open, **THEN** every connection has `foreign_keys` on, `secure_delete` on and `journal_mode=DELETE`, as [ARCHITECTURE.md](../ARCHITECTURE.md#2-rules) requires.

### Remembered path

- **IF** the remembered file does not exist or cannot be opened at startup, **THEN** the app shows the startup error with the path and the actions "Prøv igen" and "Find filen", and does not create a new file at that path. Creating one silently could split the data across two files.
- **IF** opening a newly chosen file fails, **THEN** the app keeps the previous file open and the previous path remembered.

### One running app

- **IF** the app is started while it is already running, **THEN** the running window comes to the front and no second instance starts. Two instances could write to the same file at once.

### Security and network (NFR-03)

- **IF** the interface tries to load anything that is not part of the app, **THEN** the content security policy blocks it.
- The interface has permission to call the app's own commands and the file dialog only. It has no file-system, shell or HTTP permissions. The Rust core may use other Tauri plugins, such as the single-instance plugin, as long as the interface cannot call them.
- **IF** the user presses a built-in browser shortcut of the WebView2 window, such as Ctrl+P (print), F5 or Ctrl+R (reload), Ctrl+F (find) or the zoom keys, **THEN** nothing happens. The core turns off WebView2's browser accelerator keys. Printing would offer "Save as PDF" anywhere on disk, and a reload in the middle of a review would interrupt the typist.

### Checks

- **IF** a commit is pushed or a pull request is opened, **THEN** GitHub Actions runs formatting checks, linting, type checking and the tests of both the Rust core and the interface, and fails if any of them fail.
- **IF** code outside the interface's `api` module imports `invoke`, **THEN** linting fails.

## 5. Negative Paths & Edge Cases (The "What-Ifs")

### Error Handling

Intended wording follows [DESIGN.md](../DESIGN.md#words-and-tone). The path follows each message in smaller text.

- **Remembered file missing (for example on a removed USB stick or a renamed folder):** "Elevgennemgang kan ikke finde filen med jeres elever og vurderinger. Den kan være flyttet, omdøbt eller ligge på et USB-stik, der ikke er sat i." Actions: "Prøv igen" and "Find filen".
- **File is not an Elevgennemgang database:** "Den valgte fil er ikke fra Elevgennemgang. Filen er ikke ændret." Action: "Vælg en anden fil".
- **File made by a newer app version:** "Filen er lavet med en nyere udgave af Elevgennemgang. Installer den nyeste udgave for at åbne den. Filen er ikke ændret."
- **Migration fails:** "Filen kunne ikke gøres klar til denne udgave af Elevgennemgang. Jeres elever og vurderinger er ikke ændret." Action: "Prøv igen". The file stays at the last successful schema version.
- **File is read-only or the folder cannot be written:** "Elevgennemgang kan ikke gemme i filen. Måske er filen skrivebeskyttet, eller mappen er låst. Intet er ændret." Action: "Brug en anden fil".
- **App configuration file is missing or unreadable:** the app starts as on first start and does not show an error.

### Empty States

- **No database file chosen:** the start screen with "Opret en ny fil" and "Åbn en fil, I allerede har".
- **Database open, no features yet:** an empty state in the content area. Milestone 2 replaces it with the student list.

### Boundary Cases

- **Paths with æ, ø, å or spaces:** created, opened and remembered correctly.
- **Database file on a network drive or synced folder:** allowed. The app does not detect or block it. The risks are recorded in [ARCHITECTURE.md](../ARCHITECTURE.md#3-where-the-code-differs).
- **User cancels a file dialog:** nothing changes.
- **Window smaller than 1280 × 720:** the window cannot be resized below that size.

### Interruptions

- **App killed during a migration:** the transaction rolls back, the file stays at the last completed schema version, and the next start runs the remaining migrations.
- **App killed while the theme or path is being saved:** the app configuration is written to a temporary file and renamed, so it is either the old or the new version, never half-written. The temporary file contains no student data.

## 6. Interface & Interaction (The "Look and Feel")

### Visual Style

Follows [DESIGN.md](../DESIGN.md): the light and dark token sets, the Figtree font bundled with the app, Lucide icons, the header layout, buttons, the save status, the theme switch, and the empty and error states. The AspIT mark is the green logo in the light theme and the white logo in the dark theme, copied from the brand logos into the app's assets.

### Layout

- **Start screen:** centered on the canvas: the AspIT mark, the app name, a short explanation, "Elevgennemgang gemmer alle elever og vurderinger i én fil. Første gang opretter du filen. Bagefter åbner programmet den selv.", and the two actions stacked.
- **Main shell:** the header from [DESIGN.md](../DESIGN.md#layout--spacing), with the navigation area empty until later milestones add items. The content area holds the current empty state.
- **Settings menu:** at the right of the header. It shows "Fil:" with the current file name, and the action "Brug en anden fil".
- **Window:** opens maximized, title "Elevgennemgang", minimum size 1280 × 720.

### Copywriting

Danish, following [DESIGN.md](../DESIGN.md#words-and-tone): no technical words such as database or migration. The texts above are the intended wording. Every error says whether the data is safe and what to do, and then names the file path in smaller text.

## 7. Acceptance Criteria (The "Mission Accomplished" Checklist)

- [ ] On first start, the user can create a new database file at a chosen location, and the main shell appears (FR-040, FR-041)
- [ ] On first start, the user can open an existing Elevgennemgang database file (FR-041)
- [ ] After a restart, the app opens the last used file without asking (FR-041)
- [ ] From the settings menu, the user can switch to another database file, and the app remembers the new one (FR-041)
- [ ] A missing remembered file shows the startup error with its path, and no new file is created at that path
- [ ] A SQLite file from another program is refused and left unchanged
- [ ] A file with a higher schema version than the app knows is refused and left unchanged
- [ ] A test confirms that every connection has `foreign_keys` on, `secure_delete` on and `journal_mode=DELETE`
- [ ] A test migrates an empty database to the newest version, and a test shows that a failing migration leaves the file at the previous version
- [ ] The theme switch changes the whole window between light and dark, and the choice survives a restart
- [ ] All text in the app is Danish and uses Figtree, with no font or other resource loaded from the internet (NFR-03)
- [ ] The Tauri capabilities allow only the app's own commands and the file dialog, and the content security policy allows only the app's own resources (NFR-03)
- [ ] Starting the app a second time brings the running window to the front instead of opening a second one
- [ ] Ctrl+P, F5 and Ctrl+R do nothing in the app window
- [ ] With an existing database file, the main shell shows within 5 seconds of launch on the meeting laptop (NFR-01)
- [ ] GitHub Actions runs formatting, linting, type checking and tests for both the Rust core and the interface on every push and pull request
- [ ] Linting fails when `invoke` is imported outside the interface's `api` module
- [ ] Pushing a version tag produces an unsigned Windows installer on a draft GitHub release
- [ ] The installer installs without administrator rights, and the app runs on Windows 11 at 1920 × 1080 (NFR-06)
- [ ] The commands to install, run, test, type-check and lint are recorded in `CLAUDE.md`
