# Feature: Automatic Updates

## Open Questions

None.

## 1. Executive Summary

**High-Level Goal:** Keep every installed copy of the app on the newest version without anyone on the staff having to do or know anything.

**Context:** Until now a new version was installed by fetching the installer from GitHub by hand, which the staff cannot be expected to do. The app already installs per user in the user's own folders, so a new version needs no administrator rights. The feature sits before everything else at start: it runs before the remembered file opens ([project-foundation](project-foundation.md)), so an update never touches an open file, and a schema change runs when the new version opens the file, with its backup first ([gdpr](gdpr.md)).

This reverses a decision on purpose: [project-foundation](project-foundation.md) lists "No automatic updates" as a non-goal, because the app made no network connections.

The user decided on 2026-12-21:

- **An update is installed at start, before the file opens**, so staff always run the newest version. Installing when the app closes was ruled out: it would be invisible, but an app opened once a month would run the old version one more time.
- **The signing key lives in GitHub Actions**, so a release stays a tag and a published draft. Keeping it only on the developer's computer was ruled out: it would protect against a stolen GitHub account, at the cost of a manual signing step for each release.

**Non-Goals:**

- Code signing the installer. The first installation still shows the SmartScreen warning, as [project-foundation](project-foundation.md) decided.
- Updating versions 0.1.0 and 0.2.0 by themselves. They have no updater, so each computer needs one last installation by hand.
- Asking the user about an update, postponing one, or a setting to turn updates off.
- Showing what is new in the app. The release notes stay on GitHub.
- Going back to an older version. A mistake in a release is corrected with a newer one.
- Looking for updates while the app is open, or trying again before the next start.

**Requirements Covered:** FR-060, UC-14, NFR-01 (launch time only), NFR-03.

## 2. Information Architecture (The "Memory Bank")

### User Inputs

None. The staff do nothing. The developer publishes a release.

### Displayed Data

- **Update message:** shown from when a newer version is found until the window closes, or until the app gives up and opens the file.
- **The app's version:** in the settings menu, always, so anyone can read it aloud when asking for help.

### Persistent Data

- **The last attempt to install an update**, in the app configuration: the version and the local date. Written just before the installer starts, so a version that fails to install is not tried at every start.
- **The installer**, in the user's temporary folder, written by the updater when it starts it. It holds no student data.
- **App log:** that a version was found, that its installation started, and the kind of any failure.
- **The system must NOT persist** anything about updates in the database file, which is shared between versions and computers.

## 3. The User Journey (Step-by-Step)

### A start without an update

1. **Entry Point:** A staff member starts the app.
2. **System Response:** The window opens with the AspIT mark and the app's name while the core asks GitHub for the newest version.
3. **Success State:** There is none newer, so the remembered file opens as before. Nothing mentions updates.

### A start with an update

1. **Entry Point:** A staff member starts the app after a newer version was published.
2. **System Response:** The core finds the newer version, and the window shows the update message while it is downloaded.
3. **System Response:** The core checks the download's signature, starts the installer without any window, and the app closes.
4. **System Response:** The installer replaces the app and starts it again.
5. **Success State:** The new version opens the remembered file. The staff member has clicked nothing since step 1.

### Publish a new version (developer)

1. **Entry Point:** The developer pushes a version tag.
2. **System Response:** The release workflow runs all checks, builds and signs the installer, and makes a draft release with the installer, its signature and the file the app reads the newest version from (`latest.json`).
3. **Action:** The developer writes the release notes, tries the installer and publishes the draft.
4. **Success State:** From then on, each computer updates at its next start. Publishing the draft is what sends the version to the staff.

## 4. Logical Constraints (The "Rules of the Road")

### Order at start

- **IF** the app starts, **THEN** it looks for an update once, before any file is opened, also when no file is remembered.
- **IF** looking for an update or installing it ends in any way other than the app closing, **THEN** the app opens the remembered file in the installed version, in the same start.
- **IF** no answer has come from GitHub after 3 seconds, **THEN** the app stops waiting and goes on, so it is still ready within 5 seconds (NFR-01).
- **IF** a found update has not been downloaded after 20 seconds, **THEN** the app drops the download and goes on.
- **IF** the app is a development build, **THEN** it never looks for updates.

### Which version is installed

- **IF** the newest published release has a higher version than the app, **THEN** it is the update. An equal or lower version is not.
- **IF** a release is a draft or a pre-release, **THEN** no app finds it.
- **IF** the same version was already tried on this computer today, **THEN** it is not tried again until another day. A silent installation that fails leaves the app closed, so trying at every start would keep the staff out of the app.
- **IF** the attempt cannot be written to the app configuration, **THEN** the update is not installed, for the same reason.

### Signing

- **IF** the download is not signed with the project's key, or is signed for another version than the one GitHub announced, **THEN** it is not installed.
- The private key and its password exist in two places: as secrets in the repository's GitHub Actions, and in the developer's own backup. They are never in git, in a log or in a release.
- **IF** the private key is lost, **THEN** no installed app can be updated again, and every computer needs a new installation by hand. **IF** it leaks, **THEN** whoever has it and can publish a release can run code on every computer with the app.
- Only the step of the release workflow that builds the installer gets the key, and every action that runs in that job is pinned to a commit, because a changed action could read it.

### Network and privacy

- **IF** the app uses the network, **THEN** it is the core, at start, over HTTPS, to read the newest version from this project's GitHub releases or to download it.
- The requests carry nothing about the students, the staff, the file or the computer's user. GitHub sees the school's IP address and the time, as for any download.
- The interface makes no connections and may not call the updater itself, only the app's own two commands.

### Rights

- **IF** an update is installed, **THEN** it is installed for the current Windows user, without a prompt for administrator rights.

## 5. Negative Paths & Edge Cases (The "What-Ifs")

### Error Handling

Every failure is logged by kind, and the staff see no error: they came to open the app, and it opens.

- **No internet, GitHub is down, or the school's network blocks it:** the app opens the file in the installed version and looks again at the next start.
- **The answer cannot be read, or has no installer for Windows:** as above.
- **The download is cut off or fails its signature:** as above. It does not count as an attempt, because the app never closed.
- **Windows refuses to start the installer**, for example because of a security program: the app stays open and opens the file. It counts as an attempt.
- **The installer starts but fails:** the app is closed and does not open again by itself. The staff member starts it, and it opens in the old version, because the attempt was recorded. The update message says beforehand to open the app again if it does not come back.

### Empty States

- **No release has a `latest.json`**, as before the first version with this feature: handled as an answer that cannot be read.

### Boundary Cases

- **Several versions behind:** the app goes straight to the newest, and the file's schema changes run in order when it opens.
- **A file from a newer version**, for example one a computer that is already updated has opened: it can only happen when this computer could not update. The message no longer asks the staff to install anything, but to open the app again with internet.
- **A release with a serious mistake:** the computers that have it get the correction at their next start, because the app looks for updates before it opens the file or shows a screen. If the mistake stops the app before that, the staff install the correction by hand.
- **The desktop shortcut:** an update does not bring back one the user has deleted.
- **A release is published while the app is open:** found at the next start.

### Interruptions

- **The user closes the window during the download:** the app closes, nothing is installed, and it does not count as an attempt.
- **The app is started again during the download:** the running window comes to the front, as always.
- **The app is started again while the installer runs:** the installer closes it and starts the new version. No file is open that early, so nothing is lost.
- **The laptop loses power while the installer runs:** the app may have to be installed again by hand. The file with students and vurderinger is never touched by an installer.

## 6. Interface & Interaction (The "Look and Feel")

### Visual Style

Follows [DESIGN.md](../DESIGN.md), in the remembered theme. It uses the File Screen's column, mark and title, and no new tokens. There is no progress bar: the download is about 4 MB and takes a second or two.

### Layout

- **While looking for an update:** the AspIT mark and "Elevgennemgang", centered as on the File Screen, in place of today's blank window. No text says that the app is looking, because it is over before it can be read.
- **While updating:** the update message under the name.
- **Settings menu:** the version as the last line, under the actions.

### Copywriting

Danish, following DESIGN.md's Words and Tone. A version is called "udgave", as the app's messages already do; DESIGN.md's word list gains it. The wording is not contractual, apart from saying that the app closes and opens again, that the data is safe, and what to do if it does not open.

- **Update message:** "Elevgennemgang henter en ny udgave. Programmet lukker og åbner igen af sig selv. Jeres elever og vurderinger bliver ikke ændret. Åbner det ikke igen, så start det selv." Screen readers hear it when it appears.
- **Version in the settings menu:** "Udgave 0.3.0".
- **A file from a newer version:** "Filen er lavet med en nyere udgave af Elevgennemgang. Filen er ikke ændret. Luk programmet, og åbn det igen, når computeren er på nettet. Så henter det selv den nyeste udgave."

## 7. Acceptance Criteria (The "Mission Accomplished" Checklist)

- **AC-1:** On Windows, an installed older version that starts while a newer one is published installs it and opens again as the newer version, without a click, a prompt for administrator rights or an installer window (FR-060, UC-14).
- **AC-2:** With no newer version, the app opens the remembered file, or the start screen when none is remembered, and shows nothing about updates.
- **AC-3:** Without internet, without an answer in 3 seconds, and with an answer that cannot be read, the app opens the remembered file in the installed version and shows no error.
- **AC-4:** On Windows, an update signed with another key, and one signed for another version than announced, are not installed, and the app opens the file.
- **AC-5:** The file opens only after the app has finished looking for an update, and the update message shows from when one is found, in both themes, and is announced to screen readers.
- **AC-6:** If the installer cannot be started, the app opens the file in the same start. A version that was tried today is not tried again until the next day, and a newer one is.
- **AC-7:** If the attempt cannot be written to the app configuration, the installer is not started.
- **AC-8:** A test fails if the interface gets a permission for the updater, if the updater's address is anything but this project's GitHub releases over HTTPS, if the check of the signed version is turned off, or if code outside the `updater` module uses the updater (NFR-03).
- **AC-9:** A development build makes no network connection.
- **AC-10:** The settings menu shows the version of the running app.
- **AC-11:** A file from a newer version is refused as before, and the message says to open the app again with internet.
- **AC-12:** Pushing a version tag makes a draft release with the installer, its signature and `latest.json`. Installed apps find the version once the draft is published, and not before.
- **AC-13:** On the meeting laptop, a published version arrives by itself over the school's Wi-Fi, without a warning from Windows, and the new window opens in front.
- **AC-14:** On the meeting laptop, the app is ready within 5 seconds of launch when there is no update, also without internet (NFR-01).
- **AC-15:** The README says that the app updates itself, what it uses the internet for, and that versions 0.1.0 and 0.2.0 need one last installation by hand.

## 8. Build Order

The build uses Tauri's own updater, `tauri-plugin-updater` 2.14 or later, whose signed versions, silent installation and separate download and installation this spec relies on. It needs the key pair from the user before step 3: the public key goes into `tauri.conf.json`, the private key and its password into the repository's secrets.

1. Rule change: "The app's only network connections are the core's, at start, to find and download a new version of the app from this project's GitHub releases over HTTPS. Only the `updater` module uses the network. The interface makes none: the content security policy allows only the app's own resources, and `data:` images for the staff photos the core sends." The old rule forbade every connection to keep student data on the machine (NFR-03). That still holds, but the user decided that the staff cannot be expected to fetch new versions, so NFR-03 now allows this one use. The system shape's "no network" follows, and so does DESIGN.md's reason for bundling Figtree, which cites the old rule. Needed by step 3.
2. New rule: "The app installs only an update signed with the project's key for the version announced. The private key is only in the repository's GitHub Actions secrets and the developer's backup, and only the step that builds the installer gets it." Enforced by the updater, which cannot run without a public key, by the test of `tauri.conf.json` in `security_config.rs`, and by review of the workflows. Without it, anyone who can change a release, or a changed action in the workflow, could run code on every computer that holds student data. Needed by steps 3 and 5.
3. The core. The `updater` module, next to `window` because it needs Tauri, is the only code that uses the plugin: it looks for a version within 3 seconds, downloads it within 20, and starts the silent installer. `domain::updates` decides whether a version may be tried today. `services::updates` ties them together and records the attempt in the app configuration, which has to report a failed write here. It takes the updater as a trait, so its tests use a fake. Two commands: one answers with the version found or nothing, and one installs it and answers only if the app is still open. Neither gives the interface an error. Delivers AC-3, AC-6, AC-7, AC-8 and AC-9. Handles Which version is installed, Network and privacy, Rights, No internet, The answer cannot be read, The download is cut off, Windows refuses to start the installer, No release has a `latest.json` and Several versions behind. Needed by steps 4 and 6.
4. The interface. `App` looks for an update before it opens the remembered file, with the start view and the update message. The settings menu shows the version, which the core hands over with the theme. The message for a file from a newer version changes. DESIGN.md gains the start view, the version line and "udgave". Delivers AC-2, AC-5, AC-10 and AC-11. Handles Order at start, A file from a newer version, The user closes the window during the download, The app is started again during the download and A release is published while the app is open.
5. The release workflow signs the installer and adds the signature and `latest.json` to the draft, with its actions pinned to commits. `AGENTS.md` says that publishing the draft sends the version to every computer. Delivers AC-12. Handles Signing and A release with a serious mistake.
6. A check on a Windows runner that installs an older build, offers it a newer one from a local address with a throwaway key, and waits for the newer version to run, and that offers it wrongly signed ones. It runs on every pull request that changes the updater, its configuration or the workflows, and before each release is drafted, because a mistake in the updater is the one mistake an update cannot correct. Delivers AC-1 and AC-4. Handles The installer starts but fails, The desktop shortcut and The app is started again while the installer runs.
7. The README, and the checks on the meeting laptop. Delivers AC-13, AC-14 and AC-15. Handles The laptop loses power while the installer runs, with the README's steps for installing by hand. Comes last because AC-13 needs two published versions: the first with this feature, installed by hand, and the next one, which arrives by itself.
