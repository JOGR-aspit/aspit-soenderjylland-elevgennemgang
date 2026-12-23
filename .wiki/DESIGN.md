---
name: Elevgennemgang
reference:
    brand: "AspIT basic design system, as adapted by AspIT Sønderjylland"
    logos: "AspIT brand logos (logo-aspit-green.svg, logo-aspit-white.svg)"
colors:
    # Light theme (default). Brand anchors: deep green #194541, green #29675a, coral #ff5747.
    background: "#f4f7f5"
    on-background: "#18322d"
    surface: "#fbfdfc"
    surface-container: "#eef3f0"
    surface-container-high: "#e1e9e5"
    on-surface: "#18322d"
    on-surface-variant: "#526a63"
    outline: "#6b7f79"
    outline-variant: "#c7d4cf"
    primary: "#29675a"
    on-primary: "#ffffff"
    primary-strong: "#194541"
    primary-container: "#dbeae5"
    on-primary-container: "#194541"
    focus: "#194541"
    brand-coral: "#ff5747"
    error: "#9a3f55"
    on-error: "#ffffff"
    error-strong: "#7a2f42"
    # Student status. Used as fills and marks, never as text colour.
    status-red: "#c42f2f"
    status-yellow: "#e8b100"
    status-yellow-edge: "#8a6a00"
    status-green: "#22803a"
colors-dark:
    background: "#101714"
    on-background: "#edf3f0"
    surface: "#17211e"
    surface-container: "#1d2925"
    surface-container-high: "#24322d"
    on-surface: "#edf3f0"
    on-surface-variant: "#afc0ba"
    outline: "#5d736c"
    outline-variant: "#3a4d47"
    primary: "#78b8a7"
    on-primary: "#101714"
    primary-strong: "#a0d2c4"
    primary-container: "#1f3a33"
    on-primary-container: "#a0d2c4"
    focus: "#a0d2c4"
    brand-coral: "#ff5747"
    error: "#e58ca2"
    on-error: "#101714"
    error-strong: "#f0aebe"
    status-red: "#f26457"
    status-yellow: "#f5c84c"
    status-yellow-edge: "#f5c84c"
    status-green: "#4fb466"
typography:
    # Figtree is bundled with the app (SIL Open Font License). Fallback: Segoe UI.
    headline-lg: { fontFamily: "Figtree", fontSize: 36px, fontWeight: "700", lineHeight: "1.2" }
    headline-md: { fontFamily: "Figtree", fontSize: 28px, fontWeight: "700", lineHeight: "1.25" }
    headline-sm: { fontFamily: "Figtree", fontSize: 24px, fontWeight: "600", lineHeight: "1.3" }
    body-lg: { fontFamily: "Figtree", fontSize: 24px, fontWeight: "400", lineHeight: "1.5" }
    body-md: { fontFamily: "Figtree", fontSize: 20px, fontWeight: "400", lineHeight: "1.5" }
    body-sm: { fontFamily: "Figtree", fontSize: 18px, fontWeight: "400", lineHeight: "1.45" }
    label-lg: { fontFamily: "Figtree", fontSize: 20px, fontWeight: "600", lineHeight: "1.2" }
    label-md: { fontFamily: "Figtree", fontSize: 18px, fontWeight: "600", lineHeight: "1.2" }
rounded:
    none: 0
    sm: 0.375rem
    DEFAULT: 0.75rem
    full: 9999px
spacing:
    unit: 4px
    header-height: 72px
    gutter: 32px
    row-height: 56px
    status-swatch: 28px
    status-swatch-large: 56px
    status-point: 16px
    status-point-large: 24px
    avatar: 28px
    avatar-large: 48px
    scale-name-width: 6rem
    text-rows: 3
    stack-xs: 4px
    stack-sm: 8px
    stack-md: 16px
    stack-lg: 24px
    stack-xl: 40px
    content-max-width: none
---

## Brand & Style

**A quiet sheet of paper on the wall.** The app is projected in a meeting room while 8 staff talk about the students one by one. The screen supports the conversation and never competes with it. The content is people's wellbeing, so the interface is calm and plain: no decoration, no motion for its own sake, no celebratory feedback.

The style follows the AspIT brand as the web development project adapts it: green-neutral surfaces, deep green for structure, and the circular AspIT mark. The key tension is brand versus status. The red, yellow and green student status colours must be the loudest things on screen, so the brand colours stay muted and the brand coral appears only in the logo.

Hard stances:

- Desktop only, designed for a 1920 × 1080 projector. Minimum window size 1280 × 720.
- Light theme by default, with a switchable dark theme for a dimmed room.
- Everything readable from the back of the meeting room. Nothing smaller than 18 px.
- Danish interface text.

Recognisable cues:

- **The colour graph:** a student's colours on a time axis, a better colour higher, on the overview, the review screen and in a history, one for each scale (Trivsel and Parathed) where both are shown. It is the app's signature and the reason it exists. It never appears as decoration.
- **The large status swatch** on the review screen, which shows the colours being recorded.
- **The AspIT mark** in the header, once. Never as a watermark.

Expressiveness is low. Layouts are the same from screen to screen, and motion is limited to short colour and opacity transitions.

## Colors

The palette is the AspIT brand's green family on green-neutral surfaces, plus three status colours. Brand green marks navigation, actions and selection. Status colours mark only a student's status. Depth comes from tonal surfaces and borders, not shadows, because shadows disappear on a projector.

**Primary (green `#29675a`, dark `#78b8a7`):** main actions, the selected navigation item and the selected student in a list.

**Primary strong (deep green `#194541`, dark `#a0d2c4`):** headings and the keyboard focus ring. The web project uses coral for focus, but here coral would read as "red status".

**Brand coral (`#ff5747`):** the dot in the AspIT mark only.

**Status colours:** the three colours a student can have on each of the two scales, Trivsel and Parathed ([trivsel-and-parathed](features/trivsel-and-parathed.md)). Both scales use the same colours. They are shown as filled circles, never as text colour and never as large background fills.

| Status | Danish label | Light | Dark | Notes |
| --- | --- | --- | --- | --- |
| Red | Rød | `#c42f2f` | `#f26457` | |
| Yellow | Gul | `#e8b100` | `#f5c84c` | In the light theme, yellow swatches get a 2 px `#8a6a00` edge because the yellow alone does not reach 3:1 against the background. |
| Green | Grøn | `#22803a` | `#4fb466` | A purer green than the brand green, so status and brand do not blur together. |

**Error (`#9a3f55`, dark `#e58ca2`):** save failures, invalid input and permanent deletion. Plum rather than red, so an error is never mistaken for a red student. **Error strong (`#7a2f42`, dark `#f0aebe`)** is the destructive button's hover step, one tonal step from `error` as `primary-strong` is from `primary`.

**Borders:** `outline-variant` separates surfaces quietly. `outline` (3:1 or better) marks the edges of inputs and controls, which must stay visible on a washed-out projector.

### Accessibility of Colour

The user decided that a student's status is shown by colour, without a text label on the status swatches; in a colour graph the height of a point gives the colour as well, so a graph also reads in greyscale and for staff who cannot tell the colours apart. The swatch's accessible name still states the scale and the status in Danish (for example "Trivsel: Gul, 9. december 2026") for screen readers and tooltips. Where two swatches sit side by side, Trivsel comes first. Everything else follows the rule that colour is never the sole indicator: the selected student also has a marker bar, a drop is shown with an icon and the word "Faldet", and errors carry an icon and text.

**Contrast target:** WCAG 2.2 AA. Normal text at least 4.5:1, status swatches and control edges at least 3:1. Body text should reach 7:1 because projectors lose contrast. Measured pairings:

| Role | Foreground | Background | Ratio |
| --- | --- | --- | --- |
| Body text, light | `on-surface` `#18322d` | `background` `#f4f7f5` | 12.70:1 (AAA) |
| Secondary text, light | `on-surface-variant` `#526a63` | `background` `#f4f7f5` | 5.41:1 (AA) |
| Focus ring, light | `focus` `#194541` | `background` `#f4f7f5` | 9.89:1 |
| Button label, light | `on-primary` `#ffffff` | `primary` `#29675a` | 6.60:1 (AA) |
| Control edge, light | `outline` `#6b7f79` | `background` `#f4f7f5` | 3.94:1 |
| Error text, light | `error` `#9a3f55` | `background` `#f4f7f5` | 6.05:1 (AA) |
| Red swatch, light | `status-red` `#c42f2f` | `background` `#f4f7f5` | 5.13:1 |
| Green swatch, light | `status-green` `#22803a` | `background` `#f4f7f5` | 4.62:1 |
| Yellow swatch edge, light | `status-yellow-edge` `#8a6a00` | `background` `#f4f7f5` | 4.70:1 |
| Body text, dark | `on-surface` `#edf3f0` | `background` `#101714` | 16.18:1 (AAA) |
| Secondary text, dark | `on-surface-variant` `#afc0ba` | `background` `#101714` | 9.59:1 (AAA) |
| Focus ring, dark | `focus` `#a0d2c4` | `background` `#101714` | 10.83:1 |
| Button label, dark | `on-primary` `#101714` | `primary` `#78b8a7` | 7.98:1 (AAA) |
| Control edge, dark | `outline` `#5d736c` | `background` `#101714` | 3.58:1 |
| Error text, dark | `error` `#e58ca2` | `background` `#101714` | 7.45:1 (AAA) |
| Red swatch, dark | `status-red` `#f26457` | `background` `#101714` | 5.83:1 |
| Yellow swatch, dark | `status-yellow` `#f5c84c` | `background` `#101714` | 11.47:1 |
| Green swatch, dark | `status-green` `#4fb466` | `background` `#101714` | 6.97:1 |
| Quiet button label, light | `primary` `#29675a` | `surface` `#fbfdfc` | 6.46:1 (AA) |
| Quiet button label on a hovered row, light | `primary` `#29675a` | `surface-container` `#eef3f0` | 5.88:1 (AA) |
| Quiet button hover label, light | `primary-strong` `#194541` | `surface-container-high` `#e1e9e5` | 8.63:1 (AAA) |
| Secondary text on a hovered row, light | `on-surface-variant` `#526a63` | `surface-container` `#eef3f0` | 5.20:1 (AA) |
| Navigation item, light | `on-surface-variant` `#526a63` | `surface` `#fbfdfc` | 5.71:1 (AA) |
| Error text in a dialog, light | `error` `#9a3f55` | `surface` `#fbfdfc` | 6.39:1 (AA) |
| Warning notice text, light | `on-surface` `#18322d` | `surface-container` `#eef3f0` | 12.21:1 (AAA) |
| Quiet button label, dark | `primary` `#78b8a7` | `surface` `#17211e` | 7.24:1 (AAA) |
| Quiet button label on a hovered row, dark | `primary` `#78b8a7` | `surface-container` `#1d2925` | 6.60:1 (AA) |
| Quiet button hover label, dark | `primary-strong` `#a0d2c4` | `surface-container-high` `#24322d` | 7.97:1 (AAA) |
| Secondary text on a hovered row, dark | `on-surface-variant` `#afc0ba` | `surface-container` `#1d2925` | 7.93:1 (AAA) |
| Navigation item, dark | `on-surface-variant` `#afc0ba` | `surface` `#17211e` | 8.70:1 (AAA) |
| Error text in a dialog, dark | `error` `#e58ca2` | `surface` `#17211e` | 6.76:1 (AA) |
| Warning notice text, dark | `on-surface` `#edf3f0` | `surface-container` `#1d2925` | 13.38:1 (AAA) |
| Current review row text, light | `on-primary-container` `#194541` | `primary-container` `#dbeae5` | 8.59:1 (AAA) |
| Current review row text, dark | `on-primary-container` `#a0d2c4` | `primary-container` `#1f3a33` | 7.31:1 (AAA) |
| Weakest swatch on the current row, light | `status-green` `#22803a` | `primary-container` `#dbeae5` | 4.01:1 |
| Weakest swatch on the current row, dark | `status-red` `#f26457` | `primary-container` `#1f3a33` | 3.94:1 |
| Empty swatch ring on the current row, light | `on-surface-variant` `#526a63` | `primary-container` `#dbeae5` | 4.70:1 |
| Empty swatch ring on the current row, dark | `on-surface-variant` `#afc0ba` | `primary-container` `#1f3a33` | 6.47:1 |
| Weakest swatch on the previous entry, light | `status-green` `#22803a` | `surface-container` `#eef3f0` | 4.44:1 |
| Weakest swatch on the previous entry, dark | `status-red` `#f26457` | `surface-container` `#1d2925` | 4.82:1 |
| Weakest swatch in the overview, light | `status-green` `#22803a` | `surface` `#fbfdfc` | 4.88:1 |
| Yellow swatch edge in the overview, light | `status-yellow-edge` `#8a6a00` | `surface` `#fbfdfc` | 4.96:1 |
| Graph line in the overview, light | `on-surface-variant` `#526a63` | `surface` `#fbfdfc` | 5.71:1 |
| Weakest swatch in the overview, dark | `status-red` `#f26457` | `surface` `#17211e` | 5.29:1 |
| Graph line in the overview, dark | `on-surface-variant` `#afc0ba` | `surface` `#17211e` | 8.70:1 |
| Empty swatch ring on a hovered row, light | `on-surface-variant` `#526a63` | `surface-container` `#eef3f0` | 5.20:1 |
| Empty swatch ring on a hovered row, dark | `on-surface-variant` `#afc0ba` | `surface-container` `#1d2925` | 7.93:1 |
| Drop marker label, light | `on-surface` `#18322d` | `surface` `#fbfdfc` | 13.41:1 (AAA) |
| Drop marker label, dark | `on-surface` `#edf3f0` | `surface` `#17211e` | 14.68:1 (AAA) |
| Drop marker edge on a hovered row, light | `on-surface-variant` `#526a63` | `surface-container` `#eef3f0` | 5.20:1 |
| Drop marker edge on a hovered row, dark | `on-surface-variant` `#afc0ba` | `surface-container` `#1d2925` | 7.93:1 |
| Weakest point on a hovered point in a history graph, light | `status-green` `#22803a` | `surface-container-high` `#e1e9e5` | 4.03:1 |
| Weakest point on a hovered point in a history graph, dark | `status-red` `#f26457` | `surface-container-high` `#24322d` | 4.29:1 |
| Hovered name link in the action point list, light | `primary-strong` `#194541` | `surface` `#fbfdfc` | 10.44:1 (AAA) |
| Hovered name link in the action point list, dark | `primary-strong` `#a0d2c4` | `surface` `#17211e` | 9.83:1 (AAA) |
| Danger button label, light | `error` `#9a3f55` | `surface` `#fbfdfc` | 6.39:1 (AA) |
| Danger button hover label, light | `error` `#9a3f55` | `surface-container` `#eef3f0` | 5.82:1 (AA) |
| Destructive button label, light | `on-error` `#ffffff` | `error` `#9a3f55` | 6.53:1 (AA) |
| Destructive button hover label, light | `on-error` `#ffffff` | `error-strong` `#7a2f42` | 9.08:1 (AAA) |
| Danger button label, dark | `error` `#e58ca2` | `surface` `#17211e` | 6.76:1 (AA) |
| Danger button hover label, dark | `error` `#e58ca2` | `surface-container` `#1d2925` | 6.16:1 (AA) |
| Destructive button label, dark | `on-error` `#101714` | `error` `#e58ca2` | 7.45:1 (AAA) |
| Destructive button hover label, dark | `on-error` `#101714` | `error-strong` `#f0aebe` | 9.96:1 (AAA) |
| Saved check icon, light | `primary` `#29675a` | `background` `#f4f7f5` | 6.12:1 |
| Saved check icon, dark | `primary` `#78b8a7` | `background` `#101714` | 7.98:1 |

Ratios were calculated with the WCAG 2.2 relative-luminance formula. Recalculate any pair whose colours change.

## Typography

- **Figtree (geometric sans-serif):** all text. It is close in character to Sofia Pro, the AspIT brand font, and covers æ, ø and å.

Sofia Pro is licensed to AspIT through an Adobe Fonts web kit, which loads from the internet and does not cover embedding in a desktop app. The interface makes no network connections ([ARCHITECTURE.md](./ARCHITECTURE.md)), so the app bundles Figtree under the SIL Open Font License instead, with Segoe UI as the fallback. Switch to Sofia Pro only if the school obtains a desktop licence for it.

**Scale principle:** sizes are larger than a normal desktop app because the screen is read from across a room. An entry's texts and the student's name use `body-lg` and `headline-lg`. Lists use `body-md`. Nothing uses less than `body-sm` (18 px). Weight separates levels; colour does not.

**Dates:** Danish long format in headings ("9. december 2026"), short format in lists ("09-12-2026"). Semesters are written "1. semester", "2. semester".

## Words and Tone

The people using the app are teachers and staff, not IT people. Every text in the interface must make sense to someone who has never heard of a database. The texts are in Danish.

1. **Say what it is for, not how it works:** name things by what they mean to the staff. Never use technical words such as database, databasefil, SQLite, migration, eksport, synkronisering, cache or konfiguration in the interface.
2. **Use the same word for the same thing everywhere:** see the word list below. A new screen does not invent a synonym.
3. **Buttons say what happens:** a button is a verb and its object, for example "Opret en ny fil", not "OK" or "Fortsæt". A destructive button names the consequence, for example "Slet eleven for altid".
4. **Messages answer three questions:** what happened, whether the data is safe, and what to do now. Example: "Elevgennemgang kan ikke gemme i filen. Det, du har skrevet, er ikke gemt endnu. Lad programmet stå åbent, og vælg Prøv igen." A file path may follow in smaller text for whoever helps, never as the only explanation.
5. **Short and calm:** sentences under about 15 words, no exclamation marks, no blame ("Du har valgt en forkert fil"), no jokes. The subject is people's wellbeing.
6. **Address the user as "du"**, and the department as "I" or "jeres" when talking about shared data ("jeres elever").

### Word list

| Concept | Write | Never write |
| --- | --- | --- |
| The SQLite database file | filen, filen med jeres elever og vurderinger | databasefil, database, datafil |
| Choosing another database file | Brug en anden fil | Skift databasefil |
| Archived students | tidligere elever | arkiverede elever |
| Archiving / restoring | Flyt til tidligere elever / Flyt tilbage | Arkivér / Gendan |
| Active students | nuværende elever | aktive elever |
| A meeting where the staff go through the students, which the app does not store | gennemgang; the review screen is "Gennemgang" | session, runde |
| One student's record, with its date | vurdering | entry, post, registrering, gennemgang |
| Starting a student's vurdering | Start ny vurdering | Ny gennemgang, Opret vurdering |
| Status colour | farve (Grøn, Gul, Rød) | status, niveau |
| The two things a student is rated on | Trivsel, Parathed (the user's names; "trivslen" and "paratheden" in a sentence) | Velbefindende, Jobparathed, Kategori |
| A scale's text in an entry | Opsummering (for screen readers "Opsummering af trivsel"); hint "Skriv om elevens trivsel" | Kommentar, Note |
| Action point | handling | action point, opgave |
| Backup | sikkerhedskopi | backup |
| Hiding a message that needs no action | Skjul beskeden | OK, Luk (Luk leaves a dialog) |
| PDF export | Gem som PDF | Eksportér |
| Permanent deletion | Slet eleven helt / Slet eleven for altid | Slet permanent, purge |
| A saved change | Gemt | Synkroniseret, Committed |
| Settings | Indstillinger | Konfiguration, Opsætning |
| A version of the app | udgave (Udgave 0.3.0) | version, opdatering, release |
| Light or dark appearance | Tema: Lys, Mørk | Farvetema (farve means a student's colour) |
| Adding a student | Tilføj elev | Opret elev, Ny elev |
| Changing a student's name or start | Redigér | Ret, Opdatér |
| Correcting a vurdering's date (a mistake, not an edit of content) | Ret dato | Redigér dato |
| The panels of the review screen | Seneste vurdering without the editor; Forrige vurdering and Ny vurdering with it | Sidste gang, Denne gang |
| A day on which every student has a Trivsel colour | I dag har alle 25 elever fået en farve for trivsel | Færdig, Afsluttet (each latest vurdering stays open for corrections) |
| A student's start term | Startede august 2025; Starter august 2027 before the start | Startdato, Optag |
| Students who have not started yet | Starter senere | Kommende elever |
| Leaving a dialog whose changes are already saved | Luk | Annuller (that leaves without changing anything) |
| Saving despite a warning | Gem alligevel | Fortsæt, OK |
| Every current student's recent colours | Overblik | Dashboard, Oversigt |
| The action points of each student's latest vurdering | Handlinger (Fra hver elevs seneste vurdering) | Opgaveliste, To-do |
| One student's earlier vurderinger | historik (Se historik) | log, tidslinje |
| Leaving a history | Tilbage | Luk, Annuller |
| A student whose colour got worse | Faldet | Forværret, Advarsel |
| A member of the department's staff ([staff](features/staff.md)) | medarbejder; the list: Medarbejdere | personale, lærer (not all staff teach) |
| A staff member's short name, such as "KASØ" | Initialer | Forkortelse, Kode |
| Staff with a special focus on a student (the user's word) | Fokus | Kontaktperson, Mentor |
| Staff responsible for an action point | Ansvarlig | Ejer, Tovholder |
| Adding a staff member | Tilføj medarbejder | Opret medarbejder, Ny medarbejder |
| A staff member's picture | Vælg billede, Skift billede, Fjern billede | Upload, Foto, Profilbillede |
| Deleting a staff member | Slet medarbejderen | Fjern medarbejder, Arkivér |
| Action points no staff member is responsible for | Uden ansvarlig | Ikke tildelt, Ingen ejer |
| Reading Handlinger per student or per staff member | Vis efter: Elev, Medarbejder | Sortér efter, Gruppér |

## Design Principles

1. **Status is the loudest thing on screen:** no other element uses the status hues or a fill as saturated. Check: in a greyscale screenshot of the overview, the status swatches are still the strongest marks.
2. **The keyboard is enough:** every action in a review can be done without the mouse. Check: run a full review of five test students with the mouse unplugged.
3. **Readable from the back of the room:** no text under 18 px, body text at 7:1 contrast or better. Check: view each meeting screen on the real projector from the back row.
4. **The screen never changes under the typist's hands:** no layout shift while typing, no auto-reordering of a list being worked through, no pop-ups during recording. Check: type a text while the app saves; nothing moves.
5. **Quiet feedback:** saving is shown by a small, steady status text, never by toasts, sounds or animation. Errors are the exception and stay visible until resolved.
6. **No decoration:** no illustrations, gradients, watermarks or photographs. Staff photos are the one exception: they identify people and are never decoration, and they appear only inside the avatar (Staff Chip). The overview, the screen principle 1 is checked on, shows staff only in its Fokus and Handlinger columns, at the two ends of the row, away from the swatches, and principle 1's greyscale check of the overview is made with staff photos in it. The AspIT mark appears once per screen: in the header (48 px high), or on the start view and the file screen, which have no header.

## Layout & Spacing

One window with a fixed header and one content area. The header holds the AspIT mark, the app name, the main navigation (Gennemgang, Overblik, Handlinger, Elever) and, at the right, the save status and the theme switch. Settings, including the database file location, sit behind a menu at the far right. Below 1440 px wide the app name is left out, so the four screens and "Ikke gemt" fit at the 1280 px minimum; the window's title still names the app. The save status never wraps.

Content fills the window width; it is not clamped, because a projector is the only screen. Side padding is `gutter` (32 px). Related elements are separated by `stack-sm`, groups by `stack-md`, and sections by `stack-xl`. List rows are at least `row-height` (56 px) so a row is easy to point at in the conversation ("the third one").

**Review screen:** a title row across the top with "Gennemgang" (`headline-md`) only: the screen lists every current student, and nothing is started for all of them at once ([individual-reviews](features/individual-reviews.md)). Below it, a narrow column on the left lists the students, grouped by semester today, each with two small status swatches for the colours of their vurdering from today, Trivsel then Parathed. The main area shows the current student: name (`headline-lg`), semester (`body-lg` `on-surface-variant`) and, on the same line, the Fokus button (Staff Button) with its shortcut "Alt+F" (`body-sm` `on-surface-variant`), wrapping in a narrow window. Then two columns side by side. The left column starts with the student's Colour Graphs of the last 12 months, Trivsel above Parathed over one axis; with the editor open, the vurdering in it is a point at its date, in the colours being chosen. The quiet button "Se historik" (history icon) and its shortcut "Alt+H" (`body-sm` `on-surface-variant`) follow on a row of their own under the axis. The graphs fill the column's width and are as high for every student, so the button stays in place from student to student. Under them comes the stored vurdering (read-only, on `surface-container`): "Seneste vurdering" without the editor, "Forrige vurdering" with it. The right column is a Level 1 panel titled "Ny vurdering" (on `surface`), which starts right under the name line: without the editor it holds "Start ny vurdering" (primary, add icon) with "Alt+N" beside it and "Vurderingen får dagens dato, 9. december 2026." under it (`body-md` `on-surface-variant`); with the editor, the editor takes its place, with the vurdering's date and "Ret dato" after the title (Entry Editor). Starting a vurdering changes only the left panel's title and the right panel's content, so the room's eyes stay where they were.

The view fills the window below the header, and the list and the current student each scroll on their own, so moving to a student far down the list never moves the editor. The list column is `clamp(18rem, 22vw, 24rem)` wide: 24 rem on the projector, narrower at the 1280 px minimum, so the entry column keeps room for the three colours side by side. At 1920 × 1080 the whole new entry fits without scrolling, down to the empty action point field after one action point, also with Fokus on the name line and two staff responsible for that action point. That is why the colours sit in the left column: the strips before the graphs, on a row of their own under the name, pushed the new entry 63 px too far down.

**Review screen without students:** with no current student who has started, the screen has the title "Gennemgang" and the empty state "Der er ingen elever at gennemgå" (`headline-sm`) with "Tilføj elever under Elever."

**Overview:** the title "Overblik" (`headline-md`) with the toggle "Trivsel" / "Parathed" after it (the segmented control of the Theme Switch, named "Vis farver for"), then a table in a Level 1 panel that fills the window below the header and scrolls on its own. The header row has "Elev", "Fokus", the axis of the colour graphs, "Seneste vurdering" (on two lines, so its column stays narrow) and "Handlinger" (`label-md` `on-surface-variant`, the axis in `body-sm`), and stays at the top while the rows scroll, so the months stay in view. Semester headings (`label-lg`, as `h2`) head each group, semester 1 first and "Starter senere" last. The columns have fixed widths, so they line up in every group, and narrow in a narrow window: the name (`body-md`, 18 rem at 1920 px and 13 rem at 1280 px, wide enough for a usual name on one line; a long name wraps); the staff with Fokus on the student as compact Staff Chips sorted by name, all of them, named "Fokus" for screen readers (12 rem at 1920 px, enough for two chips with initials or three or more photos on one line, 8 rem at 1280 px; more wrap within the cell); the student's Colour Graph of the last 12 months, small, without lanes (24 rem at 1920 px, 18 rem at 1280 px, with `stack-xs` at its sides, so the axis still has room for quarters at 1280 px), the same period for every student, so their graphs can be compared down the column; the date of their latest vurdering in the short format (`body-md` `on-surface-variant`, 8 rem); the drop marker (8.5 rem); and the action points of their latest vurdering, which take the rest of the row's width. Each action point starts on a line of its own, a list item without a bullet in `body-md` `on-surface`, `stack-xs` apart, followed `stack-sm` after its text by the compact Staff Chips of its responsible staff, sorted by name; a long one wraps and is never cut off. The action points are named "Handlinger" for screen readers, and each one's chips "Ansvarlige". Each row is at least `row-height` and grows with its action points or its Fokus; every cell starts at the top with its first line centred in the first `row-height`, so the name, the graph, the date, the drop marker and the first action point line up across rows. At 1920 × 1080 a row with two staff with Fokus and one short action point with two responsible staff is `row-height` tall; at 1280 px action points and chips wrap onto more lines and the table never scrolls sideways. Each point's tooltip gives its scale, colour and date. The whole row opens the student's history, also from an action point or a chip: hover fills it with `surface-container` and shows a pointer, and the name is the row's button for the keyboard. The graphs and drop markers are those of the scale chosen; Trivsel when the app starts, and the choice holds while the window is open. Fokus and the action points do not change with the scale. When no vurdering in the last 12 months has a colour on the chosen scale, "Ingen elever har fået en farve for parathed i de seneste 12 måneder." (`body-md` `on-surface-variant`) sits above the table. Before the first vurdering the text "Ingen vurderinger endnu." sits there instead, above a table of names, any Fokus and empty graphs.

**History:** the secondary button "Tilbage" (arrow-left icon) at the top, then the student's name (`headline-lg`), a line in `body-lg` `on-surface-variant` ("3. semester · Startede august 2025"; for a former student "Startede august 2024 · Tidligere elev siden 02-11-2026", because their semester today means nothing) followed, when anyone has Fokus on the student, by "Fokus" (`label-md` `on-surface-variant`) and their Staff Chips, and the Colour Graphs of every vurdering, Trivsel above Parathed over one axis, as wide as the entries below (at most 60 rem). Their period starts at the first vurdering, or a year before its end if that is earlier, so a short history shows the same 12 months as the other screens, and ends "i dag", or for a former student on the day they left ("02-11-2026"); a vurdering dated later moves the end to its date, labelled with it. The top row has "Tilbage" at the start and, at the end, "Gem som PDF" (secondary, file-download icon) and "Slet eleven helt" (danger, bin icon). After a PDF is saved, "PDF'en er gemt." follows under the row with a check icon in `primary` and the path in `body-sm` `on-surface-variant`; if it cannot be saved, a problem notice there says "PDF'en kunne ikke gemmes. Elevens oplysninger er ikke ændret. Vælg et andet sted, og prøv igen." with the place chosen. These stay in place, and the entries below them scroll on their own, so the graphs are always there to choose from. The vurderinger are one column at most 60 rem wide, newest first, each laid out as the previous entry: on `surface-container`, the date as its heading, each scale's swatch and colour with its text, and the action points; "Ingen vurderinger endnu" for a student without any. The column is narrower than the window so the summaries keep a readable line length on the projector. The history takes the place of the screen it was opened from; the navigation still marks that screen. "Tilbage" or Escape, from anywhere but the settings menu, returns to it.

**Staff list (Medarbejdere):** opened from the settings menu ([staff](features/staff.md)), in place of the screen it was opened from, like a history; the navigation still marks that screen. The secondary button "Tilbage" (arrow-left icon) at the top, then the title "Medarbejdere" (`headline-md`), the toolbar with "Tilføj medarbejder" (primary, add icon) and the status text at the right, as on Elever, then one Level 1 panel of rows sorted by name (Staff List below). "Tilbage" or Escape, from anywhere but the settings menu, returns to the screen with focus on "Indstillinger".

**Action point list (Handlinger):** the title "Handlinger" (`headline-md`) with the toggle "Elev" / "Medarbejder" after it (the segmented control of the Theme Switch, named "Vis efter"; by student when the app starts, and the choice holds while the window is open), the count under it ("12 handlinger for 8 elever", `body-lg` `on-surface-variant`) and the line "Fra hver elevs seneste vurdering" (`body-md` `on-surface-variant`), then the Action Point List: a Level 1 panel at most 60 rem wide, like a history's entries, that fills the window below the title and scrolls on its own.

## Elevation & Depth

Depth is shown with tonal surfaces and borders only. Shadows are not used, because projectors render them as smudges.

- **Level 0 (canvas):** `background`. The window behind everything.
- **Level 1 (panel):** `surface` with an `outline-variant` border. Lists, the new entry, the overview table.
- **Level 2 (recessed):** `surface-container`. Read-only content such as the previous entry.
- **Level 3 (dialog):** `surface` with an `outline` border over a scrim of `on-background` at 40 % opacity.

### Z-Index Scale

| Layer | Value | Usage |
| --- | --- | --- |
| Base | `z-0` | Content area, lists, panels |
| Sticky | `z-10` | Header, sticky semester headings |
| Dropdown | `z-20` | Menus, date picker |
| Overlay | `z-40` | Dialog scrim |
| Modal Content | `z-50` | Dialogs |

## Shapes

**Soft technical**, as in the AspIT web project, but with fewer rounded elements.

- **Inputs and buttons:** `rounded-sm` (0.375rem).
- **Panels and dialogs:** `DEFAULT` (0.75rem).
- **Status swatches:** `full`. The circle echoes the AspIT mark and is reserved for status; the only other circle is a staff member's avatar, which always holds a photo or the user icon, so it can never be taken for a swatch (Staff Chip).
- **Focus ring:** 3 px solid `focus`, 2 px offset, on `:focus-visible` only. Thicker than usual so the typist and the room can see where the cursor is.

## Components

### Status Swatch

A filled circle in a status colour. Used as the points of the colour graph, in the review list, on the review screen and in the action point list.

- **Container:** `status-swatch` (28 px) in lists, `status-swatch-large` (56 px) on the review screen, and as a colour graph's points `status-point` (16 px) on the overview and `status-point-large` (24 px) elsewhere. Yellow in the light theme has a 2 px `status-yellow-edge` border.
- **Variants:** red, yellow, green, and empty (no colour): a 2 px `on-surface-variant` ring with no fill. Not `outline`, which reaches only 2.4:1 on the current row in the dark theme.
- **Content:** no text. The accessible name and tooltip give the scale, the status and the date.
- **Behaviour:** not interactive by itself.

### Colour Picker

Three large status swatches for one scale in the new entry, in the order Grøn, Gul, Rød, with the Danish word under each (`label-lg`) and the shortcut beside the word ("Alt+1", `body-sm` `on-surface-variant`). The group's legend is the scale's name, "Trivsel" or "Parathed" (`label-lg`), in a `scale-name-width` column to the left of the swatches, so the two pickers line up. Where the entry column is narrower than 30 rem, as at the 1280 px minimum, the name goes above the swatches instead, so the three stay side by side.

- **States:** the selected swatch gets a 3 px `on-surface` ring with 3 px offset; unselected swatches are shown at full colour. Hover fills the option with `surface-container`. Focus uses the standard focus ring around the option.
- **Behaviour:** a radio group. Arrow keys move between options; Alt+1, Alt+2 and Alt+3 select Grøn, Gul and Rød for Trivsel, and Alt+4, Alt+5 and Alt+6 for Parathed, from anywhere on the review screen, including while typing in a text field. Only Alt without Ctrl counts, so AltGr (which Windows reports as Ctrl+Alt) still types characters such as "@" and "$". Choosing the colour that is already chosen clears it, with the mouse as with its shortcut. If the column is too narrow for the three side by side, they wrap rather than overflow.

### Colour Graph

A student's colours on one scale over a period, on a time axis ([colour-graph](features/colour-graph.md)), so staff see when each vurdering was, how long a colour lasted and how long ago the latest was.

- **Period:** decided by the core and the same for every graph on a screen: the last 12 months on the overview and the review screen, and the student's whole history, at least 12 months, in a history.
- **Points:** each vurdering in the period is a Status Swatch at its date, `status-point` (16 px) on the overview and `status-point-large` (24 px) elsewhere, small enough for points two weeks apart. Its lane gives the colour too: Grøn on the top lane, Gul in the middle, Rød at the bottom, so a better colour is higher and a graph reads in greyscale. The distance between two points is proportional to the days between them. A later point is drawn over an earlier one. A vurdering without a colour on the scale is the empty swatch on the line, which keeps the colour before it; before the first colour it sits on that colour's lane, and in a graph without any colour on the middle lane.
- **Lanes:** 16 px apart on the overview, so a graph is 48 px high and fits in `row-height`, and 32 px apart elsewhere (88 px high), where each lane is a 1 px `outline-variant` line across the graph. The overview draws no lanes, because three lines in each of 25 rows would compete with the points.
- **Two scales:** on the review screen and in a history, the Trivsel graph sits above the Parathed graph, `stack-lg` apart so they read as two, each after its scale's name (`label-md` `on-surface-variant`, `scale-name-width` wide), with one axis `stack-xs` under both.
- **Lines:** the step line, 2 px `on-surface-variant`, is level from each point until the next one's date, then goes straight up or down to its lane; it starts at the first colour. From the latest point a dotted line of the same colour and width runs at its height to the period's end, unless that point is on the end. A graph without any colour has neither. Neither uses a status colour, so the points stay the loudest marks (principle 1).
- **Axis:** one line in `body-sm` `on-surface-variant`, which lines up with the points: each month's label starts at its first day. Every month is labelled when the months are at least 4 rem apart, otherwise the first month of each quarter ("jan", "apr", "jul", "okt"), and only the Januaries when quarters are closer than 4 rem too. January is labelled with its year ("2026"), so a change of year shows. The end label, at the right end, is "i dag", or where the period ends on another day, that day in the short format (a former student's last day, "02-11-2026"); a month whose label would come within 3 rem of it is left out.
- **Names:** each graph is a list of its points in date order, named by its scale and period ("Trivsel de seneste 12 måneder", "Trivsel i alle vurderingerne"). Each point's accessible name and tooltip give the scale, the colour and the date ("Trivsel: Gul, 9. december 2026", "Parathed: Ingen farve, 9. december 2026"). The lines and the axis are hidden from screen readers, and the points carry no visible text.
- **Behaviour:** the points are not interactive by themselves. In a student's history each point is a button without a frame that reaches halfway to the points beside it, at most 44 px wide and the graph's full height, so a click chooses the nearest vurdering; hover fills it with `surface-container-high`. Tab reaches the points in date order, Trivsel's first. Choosing a point, with a click, Enter or Space, scrolls that vurdering to the top of the entries and moves focus to it. The chosen entry shows the focus ring, also after a click, so the room sees which entry it is; a click into another entry's text moves focus without a ring.

### Drop Marker

Shown next to a student whose colour on the scale shown got worse at their latest review (PRD FR-022).

- **Anatomy:** a downward arrow icon and the word "Faldet" in `label-md`, `on-surface`, inside a 1 px `rounded-full` edge of `on-surface-variant`. Not `outline`, which reaches only 2.96:1 on a hovered row in the dark theme.
- **Behaviour:** not interactive. It does not use a status colour, so it never looks like a status. Its tooltip says on which scale and what changed ("Paratheden er faldet fra Grøn til Gul"), and screen readers hear that text instead of the bare word.

### Entry Editor

The right-hand column of the review screen.

- **Container:** a Level 1 panel titled "Ny vurdering" (`headline-sm`) for a vurdering dated today, otherwise "Vurdering fra 12. august 2026", followed on the title's line by the vurdering's date when the title does not name it (`label-lg` `on-surface-variant`) and, once the vurdering is stored, the quiet button "Ret dato" (calendar icon). The line keeps the editor within 1920 × 1080; a row of its own under the title pushed the empty action point field 5 px out of view. While the latest vurdering of an earlier day is in it, the quiet button "Start ny vurdering" (add icon) and "Alt+N" follow on that line, because a new one can still be started for the student; the line wraps in a narrow column. If what was typed in the latest cannot be saved when a new one is started, a problem notice under the title says "Det, du har skrevet om eleven, er ikke gemt endnu. Vælg Prøv igen øverst, før du starter en ny vurdering."
- **Anatomy:** a group for Trivsel and one for Parathed, `stack-lg` apart, then the action point list "Handlinger". Each group is the scale's colour picker and, under its swatches, the scale's text (`body-lg`). Like an action point, the text has a hint ("Skriv om elevens trivsel") instead of a visible label of its own, because the scale's name heads the group; screen readers hear "Opsummering af trivsel". Tab goes from the Trivsel colours to the Trivsel text, the Parathed colours, the Parathed text and the action points.
- **Texts:** `text-rows` (3) lines high, scrolling, not resizable, so nothing below moves while they are typed. Low enough that both groups and the first action point fit on the projector.
- **Action points:** each action point is a single-line field with its Ansvarlig button (Staff Button, user-check icon) after it, and the list always ends with one empty field that is never saved, so Tab from the Parathed text always reaches an action point field. The button's place, at least as wide as the button without chips, is kept in every row, also the empty last one, so a field keeps its width when its first letter makes it an action point; a row whose button has chips gives its field less room. Alt+A in an action point with text opens its Staff Picker, titled "Ansvarlig for: Ring til mor", with the student's Fokus first under "Elevens fokus" and the rest under "Andre medarbejdere"; the button's tooltip names Alt+A. The empty field shows the hint "Skriv en handling"; for screen readers the fields are named "Handling 1", "Handling 2" … and "Ny handling". Typing in the empty field turns it into an action point and adds a new empty field below. Enter moves to the next field; Backspace in an empty field other than the last moves focus to the previous one (or the next, for the first), and leaving an empty field other than the last removes it.
- **Limits:** a full field stops further typing, and a note says so in `body-sm` `on-surface-variant`: under the scale's name beside a full text ("Højst 2.000 tegn."), or at the end of the name's line where the name sits above the swatches; beside the label "Handlinger" for an action point ("En handling kan højst have 300 tegn."). The note uses space that is there anyway, so nothing moves when it appears.
- **Behaviour:** Alt+↓ moves to the next student and Alt+↑ to the previous, with focus in the Trivsel text when that student's editor is open and otherwise on "Start ny vurdering". Moving on saves the vurdering. A student can be left without a vurdering (PRD FR-016) by moving on without Alt+N, or without choosing a colour or typing anything after it; the editor stays open for them while the window is open. An entry with content but no Trivsel colour is kept and marked "Mangler trivsel" in the student list; Parathed may be left out, so nothing marks it ([trivsel-and-parathed](features/trivsel-and-parathed.md)).

### Previous Entry

The stored vurdering in the left-hand column of the review screen. Read-only.

- **Container:** `surface-container`, `DEFAULT` radius, no inputs.
- **Anatomy:** the title (`headline-sm`): "Seneste vurdering", the student's latest, without the editor, with the quiet button "Redigér vurdering" (pencil icon) at the end of the title row, and "Forrige vurdering", the one before the vurdering in the editor, with it; the vurdering's date ("12. august 2026", `label-lg`); for Trivsel, then Parathed, the small status swatch with the scale and colour ("Trivsel: Gul", "Parathed: Ingen farve", `label-md`) and the scale's text in `body-lg` with its line breaks; then "Handlinger" (`label-md`) and the action points as a plain list, each followed by the Staff Chips of its responsible staff, `stack-md` after the text, or "Ingen handlinger".
- **Empty state:** "Ingen vurderinger endnu" for a student without any, and "Ingen tidligere vurdering" beside their first.
- **Reuse:** each entry in a student's history has the same parts, with the date line as the entry's heading.

### Student List (review screen)

The left column of the review screen.

- **Container:** a Level 1 panel that scrolls on its own.
- **Anatomy:** the progress line at the top (`label-lg`: "I dag har 18 af 25 elever fået en farve for trivsel", or "I dag har alle 25 elever fået en farve for trivsel" after a check icon in `primary` when every student has one), semester headings (`label-lg`), then one row per student with the name (`body-md`), "Mangler trivsel" under it (`body-sm` `on-surface-variant`) when their vurdering from today has content but no Trivsel colour, and at the right two small swatches `stack-sm` apart for the colours of their vurdering from today, Trivsel then Parathed (empty variant if none).
- **States:** the current student has a 4 px `primary` bar on the left edge, `primary-container` background and `on-primary-container` text. Hover uses `surface-container`.
- **Behaviour:** clicking a row or using Alt+↑/↓ changes student and puts the cursor where the student starts: in the Trivsel text with the editor open, otherwise on "Start ny vurdering". The current row is scrolled into view. The list never reorders while the screen is open.

### Buttons

- **Variants:** primary (`primary` fill, `on-primary` label), secondary (`outline` border, `on-surface` label), quiet (no fill and no border, `primary` label with its icon, `stack-md` side padding; hover fills `surface-container-high` and darkens the label to `primary-strong`), danger (a secondary button with its label and icon in `error`; hover fills `surface-container`), destructive (`error` fill, `on-error` label; hover fills `error-strong`).
- **Danger and destructive** are for permanent deletion only. Danger opens the question, so the action reads as dangerous before the dialog opens; destructive answers it, only inside the dialog that asks ("Slet eleven helt" and "Slet eleven for altid"; "Slet medarbejderen" for both).
- **Quiet** is for actions repeated on every row of a list, such as "Redigér", so the list reads as names first. Its icon and green verb mark it as an action; never use it for a screen's main action.
- **Container:** `rounded-sm`, minimum height 48 px, `label-lg`.
- **States:** hover darkens or lightens the fill by one tonal step; disabled uses 40 % opacity; focus uses the standard focus ring. No scale or movement.

### Text Inputs

- **Container:** `surface` fill, 1 px `outline` border, `rounded-sm`, 12 px padding, `body-md`. The visible label sits above in `label-md` `on-surface`; placeholders are never labels.
- **States:** focus adds the focus ring; error swaps the border to `error` and shows an error text below with an icon, in `body-sm` `error`, tied to the field as its description.
- **Select:** a native select with the same container, for choices with more than about four options, such as a year (newest first).
- **Checkbox:** a native checkbox at 24 px with `accent-color: primary`, its label to the right in `label-lg`. Used for "show more" switches such as "Vis tidligere elever".

### Save Status

A short text in the header: "Gemt" when everything is saved, "Gemmer …" while a typed change waits to be sent (at most 750 ms) or a save is in progress.

- **Behaviour:** steady text, no animation. If a save fails, it changes to "Ikke gemt" in `error` with an icon, and an error banner appears under the header: "Elevgennemgang kan ikke gemme i filen. Det, du har skrevet, er ikke gemt endnu. Lad programmet stå åbent, og vælg Prøv igen." The file's path follows the message, and the banner ends with the secondary button "Prøv igen", which repeats every failed save. The header and the banner stay in view while the content scrolls. Inside a dialog, the dialog also shows the failure as a problem notice, because the banner behind the scrim cannot be reached.
- **What clears it:** a failure stays until the same thing is saved. A failed save of a student's entry is sent again with the next change, whichever student it is for, and with "Prøv igen"; saving another student alone does not clear it, because every typed change must reach the file. The Elever screen's saves count as one thing and are repeated only by "Prøv igen", so a dialog the user gave up on never saves behind their back; any successful save there clears a failed one, which is then dropped, as when a dialog is closed after a failed save.
- **Trade-off:** the banner pushes the screen down when it appears, the one time the screen moves under the typist's hands. It is the exception to principle 4, because a failed save must be seen.

### Delete Student Dialog

The confirmation for permanent deletion (PRD FR-007, [gdpr](features/gdpr.md)).

- **Anatomy:** title "Slet Mads Hansen helt?" with the student's name; the name and start term in `body-md` `on-surface-variant` ("Mads Hansen · Startede august 2025"), so two students with the same name can be told apart; then the explanation in `body-md`, one sentence group per line: "Alle vurderinger og handlinger for Mads Hansen bliver slettet. Det kan ikke fortrydes.", "Programmets sikkerhedskopier bliver også slettet og erstattet af en ny kopi uden Mads Hansen.", "PDF'er, kopier af filen og det gamle regneark skal I selv slette." and "Hvis Mads Hansen er nævnt i andre elevers vurderinger, bliver det ikke slettet. Tjek dem selv."; the text field "Skriv elevens navn for at bekræfte"; any notice; then "Annuller" (secondary) and "Slet eleven for altid" (destructive). "Annuller" comes first here, unlike other dialogs, so the safe choice is the first one reached.
- **Behaviour:** "Slet eleven for altid" is disabled until the typed name, without leading and trailing spaces, matches the name exactly. Escape and "Annuller" close the dialog and delete nothing. Focus starts in the text field and is trapped in the dialog. Like the start dialog, it refuses while something typed cannot be saved: "Noget af det, du har skrevet, er ikke gemt endnu. Vælg Annuller og derefter Prøv igen øverst, før du sletter eleven." A backup that cannot be deleted gives the problem notice "En sikkerhedskopi kunne ikke slettes, så eleven er ikke slettet. Luk det program, der bruger filen, og prøv igen." with the copy's path in `body-sm` `on-surface-variant`; any other failure "Elevgennemgang kan ikke slette eleven i filen. Eleven er ikke slettet. Vælg Slet eleven for altid for at prøve igen." Afterwards Elever opens with focus on its heading and the status text "Eleven er slettet.", without the name.

### Delete Staff Question

The question before a staff member is deleted ([staff](features/staff.md), FR-051). "Slet medarbejderen" (danger, bin icon) in the edit dialog, apart from "Gem" and "Luk" at the end of the row, opens it over that dialog.

- **Anatomy:** the title with the name and initials, "Slet Karen Søgaard (KASØ)?", so two staff with one name are told apart; then, in `body-md`, "Karen Søgaard har fokus på:" with the current students as a list, "Karen Søgaard er ansvarlig for disse handlinger fra elevernes seneste vurderinger:" with each action point after its student's name, "Navnet fjernes også fra 12 andre handlinger." for those in older vurderinger or of former students, and "Det kan ikke fortrydes."; a staff member tied to no one gets "Karen Søgaard har ikke fokus på nogen elever og er ikke ansvarlig for nogen handlinger." instead. Long lists scroll inside the question. Then "Annuller" first and "Slet medarbejderen" (destructive), as in the delete student dialog. No name is typed to confirm: nothing about a student is lost, and the action points stay.
- **Behaviour:** Escape and "Annuller" close only the question. A failed deletion keeps it open with the problem notice "Elevgennemgang kan ikke slette medarbejderen i filen. Medarbejderen er ikke slettet. Vælg Slet medarbejderen for at prøve igen." After the deletion both dialogs close, focus goes to the staff list's heading, and its status text says "Medarbejderen er slettet."

### Backup Warning

A strip under the header, under any save banner, when a backup could not be made ([gdpr](features/gdpr.md)). It is the warning notice drawn across the window: `surface-container`, a 1 px `outline` line under it and the triangle icon in `on-surface`, never the error colour, because nothing the user typed is at risk.

- **Text:** "Der kunne ikke laves en sikkerhedskopi. Dine ændringer er stadig gemt." then the reason ("Mappen til sikkerhedskopierne kan ikke skrives i." or "Kopien kunne ikke laves.") and "Programmet prøver igen, næste gang filen åbnes.", with the backup folder below in `body-sm` `on-surface-variant` for whoever helps.
- **Behaviour:** the secondary button "Skjul beskeden" hides it. Nothing needs doing during a meeting, so a strip that stayed for the whole session would only push the screen down; the next session tries again and shows it again if the backup still fails.

### Review Date Dialog

Correcting the date of the vurdering in the editor ("Ret dato", [individual-reviews](features/individual-reviews.md)).

- **Anatomy:** title "Ret dato"; the date field "Dato for vurderingen" with the vurdering's date, the picker offering no day after today; "Det, I har skrevet, bliver i vurderingen. Dens semester følger den nye dato."; then "Gem dato" (primary) and "Annuller" (secondary).
- **Behaviour:** a date the core refuses shows its reason under the field ("Datoen skal ligge efter 12. august 2026, hvor elevens forrige vurdering er fra."), and cancelling changes nothing. The browser's own form check is off, because it would answer in English. The dialog opens once what was typed for the student is saved; if it cannot be, a problem notice says "Det, du har skrevet om eleven, er ikke gemt endnu. Vælg Annuller og derefter Prøv igen øverst, før du retter datoen." and "Gem dato" is disabled. A date change that cannot be saved says "Elevgennemgang kan ikke gemme i filen. Datoen er ikke rettet. Vælg Gem dato for at prøve igen."

### Unsaved Changes Dialog

Asked before the window closes, or another file opens, while a change cannot be saved.

- **Anatomy:** title "Noget er ikke gemt"; "Noget af det, du har skrevet, er ikke gemt. Hvis du lukker nu, går det tabt." (or "Hvis du skifter til en anden fil nu, går det tabt."); then "Prøv igen" (primary), "Luk uden at gemme" or "Skift fil uden at gemme" (secondary) and "Annuller" (secondary).
- **Behaviour:** "Prøv igen" saves again and goes on if that works; otherwise "Det kan stadig ikke gemmes." appears under the buttons. Pending changes that can be saved never show this dialog: they are saved and the window closes.

### Main Navigation

The screens in the header, after the app name: "Gennemgang", the start screen, "Overblik", "Handlinger" and "Elever".

- **Item:** a button the full height of the header, `label-lg`, `stack-md` side padding, `on-surface-variant`; hover fills `surface-container`.
- **Current screen:** `primary-strong` label and a 4 px `primary` bar along the bottom edge, so colour is never the only sign; marked `aria-current="page"`.

### Dialogs

A native modal `<dialog>` (Level 3 above): the rest of the window is inert, Escape closes it, and focus returns to the button that opened it.

- **Container:** at most 40 rem wide, `stack-xl` padding, `surface`, 1 px `outline` border, `DEFAULT` radius. The title is an `h2` in `headline-sm`.
- **Form anatomy:** fields, then any notice, then the buttons: the main action (primary) first, then "Luk" (secondary). A short confirmation of what was just saved ("Mads Hansen er tilføjet.", `body-md` with a check icon in `primary`) sits to the right of the buttons, where nothing moves when it appears.
- **Focus:** starts in the first field and stays there after a save, so the next entry can be typed straight away.

### Notice

A panel that answers something the user did: icon and message, `stack-lg` padding, `DEFAULT` radius, announced at once.

A file or folder path after a message, in a notice, a banner or a status, is set in `body-sm` `on-surface-variant` and wraps anywhere (`FilePath`): it is for whoever helps find the file, never the only explanation.

- **Problem:** `surface`, 1 px `error` border, the error icon in `error`. Used when a file cannot be opened or read and when a save fails.
- **Warning:** `surface-container`, 1 px `outline` border, a triangle icon in `on-surface`. Used for questions such as "another student has this name". Never uses the error or status colours.

### Student List (Elever screen)

Keeping the list of students up to date ([students](features/students.md)).

- **Toolbar:** "Tilføj elev" (primary, add icon), the checkbox "Vis tidligere elever", and at the right a status text in `body-md` `on-surface-variant` that says where a moved student went.
- **Groups:** one per semester, semester 1 first, then "Starter senere", then "Tidligere elever" when shown. Each group is a titled region: the title in `label-lg`, then a Level 1 panel of rows separated by `outline-variant` lines.
- **Row:** at least `row-height`; four columns: the name (`body-md`, 30 % of the row, so columns line up in every group), the start term and, for former students, "Tidligere elev siden 09-12-2026" (`body-sm` `on-surface-variant`), the Fokus button (Staff Button), which starts at the same place in every row because the start term has a fixed width, or goes on a second line under the name where one line cannot hold it and the buttons, as at 1280 px, then quiet buttons "Se historik", "Redigér" and "Flyt til tidligere elever" or "Flyt tilbage". Back from a history, focus returns to the row's "Se historik", with the former students shown if the student is one. Hover fills the row with `surface-container`, so it is clear which student a button acts on across a wide screen.
- **Moving a student:** happens at once, without a confirmation, because it can be undone. Focus moves to the same button on the next row, or the previous one at the end, and the status text says where the student went.
- **Empty:** "Ingen elever endnu" in `headline-sm` with "Vælg Tilføj elev for at komme i gang." in a Level 1 panel; "Ingen nuværende elever" when only former students exist; "Ingen tidligere elever" in the former section.

### Staff List (Medarbejdere)

Keeping the list of staff up to date ([staff](features/staff.md)).

- **Row:** the rows of the Elever list: at least `row-height`, `outline-variant` lines between them, hover fills `surface-container`. Three columns: the avatar at `avatar-large` (48 px) and the name (`body-md`), together 30 % of the row; the initials (`label-lg`); then the quiet buttons "Redigér", "Vælg billede" (image-plus icon; "Skift billede" when there is a photo) and, with a photo, "Fjern billede" (image-minus icon). The rows share the list's columns, so each button lines up with the same button in every row, also where a row has no "Fjern billede". After a change, focus returns to the button the user pressed, or to "Vælg billede" when "Fjern billede" is gone.
- **Picture:** "Vælg billede" opens the system's file dialog, titled "Vælg et billede af Karen Søgaard", for JPG and PNG files. A picture the core cannot use leaves the photo as it was, and the row says so under its columns, as a field's error: "Billedet kan ikke bruges. Vælg et JPG- eller PNG-billede på højst 20 MB." in `body-sm` `error` with the error icon. A file dialog that cannot open says "Vinduet til at vælge et billede kunne ikke åbnes. Billedet er ikke ændret. Prøv igen." in the same place.
- **Empty:** "Ingen medarbejdere endnu" in `headline-sm` with "Vælg Tilføj medarbejder for at komme i gang." in a Level 1 panel.
- **Dialog:** "Tilføj medarbejder" or "Redigér medarbejder" with the fields "Navn" and "Initialer", then "Gem" (primary) and "Luk". Adding keeps the dialog open with both fields cleared and the cursor in "Navn", and says "Karen Søgaard er tilføjet." to the right of the buttons. A refused name or initials show their problem under the field; initials another staff member has name them ("Karen Søgaard har allerede initialerne KASØ.") and cannot be saved anyway.

### Staff Chip

How a staff member is shown next to something else ([staff](features/staff.md)).

- **Anatomy:** the avatar, `avatar` (28 px) and `rounded-full`, then the initials in `label-md`, `stack-xs` apart. The avatar is the staff member's photo, cropped to the circle, or without one a neutral circle in `surface-container-high` with Lucide's user icon in `on-surface-variant`.
- **Name:** the full name is the chip's tooltip and what screen readers hear, because a screen reader cannot read "KASØ" as a person. The avatar itself is hidden from screen readers.
- **Behaviour:** not interactive by itself.
- **Compact:** where a column of chips must stay narrow, the overview's Fokus and Handlinger columns, a staff member with a photo is the avatar alone, and one without keeps the whole chip, the placeholder and the initials: an empty placeholder would not say who it is, and initials inside the 28 px circle would be under 18 px. Compact chips sit `stack-sm` apart. Same name, tooltip and screen-reader behaviour as the chip.

### Staff Button

A quiet button that shows the chips of the staff chosen for something and opens the Staff Picker ([staff](features/staff.md)): Fokus on a student, or Ansvarlig on an action point.

- **Content:** the first Staff Chips, sorted by name, `stack-sm` apart, then "+2" (`label-md`) for the rest: three on the Fokus button, two on the Ansvarlig button, which sits beside a field. The Fokus button starts with the word "Fokus" and says "Ingen fokus" when no one is chosen; the Ansvarlig button starts with the user-check icon and shows only the icon when no one is chosen, the one button without visible text.
- **Name:** its accessible name and tooltip list everyone, also those it has no room for: "Fokus: Bo Ravn og Karen Søgaard", "Fokus: ingen valgt", "Ansvarlige: Bo Ravn og Karen Søgaard", "Vælg ansvarlige". The Ansvarlig button's tooltip adds "(Alt+A)".

### Staff Picker

Choosing staff for a student's Fokus or an action point ([staff](features/staff.md)). A Dialog titled with what is chosen for ("Fokus på Mads Hansen").

- **Anatomy:** one native checkbox per staff member, at least `row-height`, with the Staff Chip, then the full name in `label-lg`; the chips sit in a column of their own, so the names line up. Two staff with the same name get their initials after the name. Groups, when there are more than one, are headed in `label-md` `on-surface-variant`. Then the secondary button "Luk".
- **Behaviour:** each tick or untick is saved at once (Fokus) or with the entry within the second (Ansvarlig), so there is no "Gem" and the dialog only closes, with "Luk" or Escape; focus goes back where it was before it opened, also into a text being typed. Focus starts on the first checkbox, also when the list scrolls. Many staff scroll inside the dialog. Without staff, it says "Der er ingen medarbejdere endnu. Du tilføjer dem under Indstillinger, Medarbejdere."

### Action Point List

The action points of each current student's latest vurdering, grouped by student, read aloud at the end of a meeting ([action-points](features/action-points.md)).

- **Container:** a Level 1 panel, at most 60 rem wide so long action points keep a readable line length on the projector, scrolling on its own.
- **Group:** one per student whose latest vurdering has action points, in Gennemgang's order (semester today, then name) but without semester headings, because the list is read as one sequence. `stack-lg` padding, with `outline-variant` lines between groups.
- **Anatomy:** a heading row with the two 28 px status swatches, Trivsel then Parathed, `stack-sm` apart (the empty variant without a colour), the student's name, `stack-md` after them, and the vurdering's date in the short format (`body-sm` `on-surface-variant`), so a student the meeting skipped shows how old their action points are; under it the action points as a bulleted list in `body-md` `on-surface`, in the order they were typed, the bullets hanging under the name. Long action points wrap; nothing is cut off.
- **Name:** a link to the review screen: `label-lg` in `primary`, underlined, `primary-strong` on hover. Choosing it opens the review screen at that student with their latest vurdering in the editor and the cursor in its first action point; opening another student from there puts the cursor where they start, as usual. A student whose start term was moved to after today is not on the review screen, so their name is plain `label-lg` in `on-surface`.
- **Responsible staff:** the Staff Chips of each action point's responsible staff follow its text, `stack-md` after it.
- **By staff member:** with "Vis efter: Medarbejder" the same panel holds one group per staff member, sorted by name: a heading row with the 28 px avatar, the full name (`label-lg`) and the count ("2 handlinger", `body-md` `on-surface-variant`); under it each action point on a line of its own, indented past the avatar: the student's name as the link above, the text, then "sammen med" (`on-surface-variant`) and the other responsible staff's chips. The last group, headed "Uden ansvarlig" with its count, holds the action points no one is responsible for.

### Theme Switch

A two-option control in the header: "Lys" and "Mørk". Light is the default. The choice is stored in the app's configuration, not in the database.

- **Anatomy:** a segmented control of two native radio buttons in a 1 px `outline` frame on `surface`, `rounded-sm`. The selected option is filled with `primary` and labelled in `on-primary`, in `label-md`. Its accessible name is "Tema".
- **Behaviour:** arrow keys move between the options, and the whole window switches at once.

### Settings Menu

The secondary button "Indstillinger" with the settings icon, at the far right of the header.

- **Anatomy:** it opens a panel below the button, right edges aligned: "Fil:" in `label-md` `on-surface-variant`, the file name in `body-md` with the full path as its tooltip, the secondary button "Brug en anden fil", and under it the secondary button "Medarbejdere" with the users icon, which closes the menu and opens the staff list. The last line is the app's version, "Udgave 0.3.0" (`body-sm` `on-surface-variant`), so anyone can read it aloud when asking for help.
- **Container:** `surface`, 1 px `outline` border, `DEFAULT` radius, `stack-lg` padding, no shadow.
- **Behaviour:** a light-dismiss popover: Escape, a click outside or the button closes it.

### Start View

What the window shows until the file opens, while the app looks for a newer version of itself ([auto-update](features/auto-update.md)). It is the File Screen's column with the AspIT mark and the app name, and nothing else: it is over before a text could be read.

- **While updating:** the update message under the name, in `body-md` `on-surface`: that a new version is being fetched, that the app closes and opens again, that the data is not changed, and what to do if it does not open. No progress bar and no icon, because it takes a second or two and asks for nothing.
- **Behaviour:** the message's three lines are reserved from the start, so the mark and the name do not move when it appears. Screen readers hear it at once, because the window closes soon after.

### File Screen

Choosing the file with the students and reviews: on first start, after "Brug en anden fil", and whenever a file cannot be opened. It has no header.

- **Anatomy:** a centred column, at most 40 rem wide: the AspIT mark at 112 px, the app name in `headline-lg`, then either the explanation in `body-md` and the two stacked actions ("Opret en ny fil" primary, "Åbn en fil, I allerede har" secondary, 26 rem wide), or the problem and its actions.
- **Problem:** a panel with `surface` fill, a 1 px `error` border and the error icon, the message in `body-md`, and the file path below it in `body-sm` `on-surface-variant`. Its actions follow, the first one primary.
- **Behaviour:** when a file is already open, "Annuller" returns to it unchanged. Buttons are disabled while a file dialog or an opening is in progress.

### Empty and Error States

Every list has an empty state with one sentence and, where it makes sense, one action, in a Level 1 panel at most 48 rem wide: the title in `headline-sm`, a hint in `body-md` `on-surface-variant`, then the action. Examples: "Ingen elever endnu" with "Tilføj elev"; "Ingen handlinger i denne gennemgang" with "Handlingerne skrives for hver elev under Gennemgang.", and before the first review "Ingen gennemgange endnu" with "Når I har holdt en gennemgang, står dens handlinger her.". The overview without current students says "Ingen elever endnu" or, when only former students exist, "Ingen nuværende elever", with the secondary button "Gå til Elever". A history without reviews says "Ingen gennemgange endnu" in `body-md` `on-surface-variant`. A screen whose data cannot be read shows a problem notice, ending with the file's path, with "Prøv igen" (primary) and "Brug en anden fil" in place of the data, so nothing partial looks complete. Errors that block work (the database file cannot be opened) fill the content area with an explanation, the file path, and the action "Find filen".

### Student PDF

The PDF a student's data is handed over in ([gdpr](features/gdpr.md)). A plain document, not a screen: A4 portrait with 2 cm margins, Figtree Regular and Bold embedded, black text on white, no logo and no status colours, so it prints well in black and white.

- **Sizes:** the student's name 20 pt bold; each vurdering's heading 13 pt bold with 20 pt above it; the scales' colours and "Handlinger" 11 pt bold; text and action points 11 pt; the line saying when and where the PDF was made 9 pt. Lines are 1.4 times the size. Action points hang under a bullet, 14 pt in.
- **Order:** the name, "Startede august 2025" (and "· Tidligere elev siden 02-11-2026" for a former student), "Fokus: Bo Ravn og Karen Søgaard" when anyone has Fokus on the student, "Gemt den 10. december 2026 fra Elevgennemgang, AspIT Sønderjylland.", then every vurdering newest first: "9. december 2026 · 3. semester" as its heading, then "Trivsel: Gul" and "Parathed: Ingen farve" as labels, each followed by its text, then "Handlinger" with the action points, each followed by its responsible staff by full name ("Ring til mor (ansvarlig: Karen Søgaard)"), or "Ingen handlinger". A student without vurderinger gets "Eleven har ingen vurderinger endnu". Where the student's start term was moved to after a vurdering's date, "Ikke startet på vurderingens dato" takes the semester's place.
- **Pages:** a heading or label never ends a page. A word wider than a line breaks between letters.
- **Characters:** only what Figtree covers (Latin, with æ, ø and å) prints; an emoji or a letter from another script shows as an empty box, because the PDF has no fallback font.
- **File name:** "Elevgennemgang - Mads Hansen - 2026-12-10.pdf", leaving out the characters Windows does not allow.

### Icons

One outline icon set (Lucide), 24 px, 2 px stroke, always next to visible text. Used for: drop marker (arrow down), error (circle with !), warning (triangle), settings, add (plus), edit (pencil), move to former students (archive box), move back (archive box with arrow), saved (check), history (clock with a back arrow), back (arrow left), delete (bin), save as PDF (file with a down arrow), staff (users), responsible staff (user with a check), choose and remove a picture (image with a plus, image with a minus), and the avatar's placeholder (user), drawn inside the avatar at 70 % of its size, next to the initials or the name.

### Motion

Colour, opacity and border transitions of 150 ms. Nothing else moves. With `prefers-reduced-motion: reduce`, transitions are removed.

---

## Pre-Delivery Checklist

### Fit to the Product

- [ ] Every colour, radius, spacing and type value comes from this document's tokens
- [ ] Status hues appear only in status swatches
- [ ] Brand coral appears only in the AspIT mark
- [ ] No shadows, gradients, illustrations or watermarks

### Projector

- [ ] No text under 18 px at 100 % scaling
- [ ] All text-on-background pairs meet the contrast table, and new pairs are measured and added
- [ ] The screen is checked on the real projector, in light theme with the lights on

### Interaction

- [ ] A full review can be run with the keyboard only (Alt+1/2/3, Alt+↑/↓, Alt+F, Enter, Tab)
- [ ] Nothing moves or reorders while the typist is typing
- [ ] Every save shows in the save status; a failed save shows an error that stays until resolved
- [ ] Deleting a student requires the typed-name confirmation; every destructive action asks first and says what is lost
- [ ] Hover changes colour only, never size or position

### Accessibility

- [ ] All interactive elements are reachable by Tab in reading order
- [ ] Focus is visible via `:focus-visible` with the 3 px ring
- [ ] Dialogs trap focus, close on Escape and return focus to their trigger
- [ ] Every status swatch has a Danish accessible name with status and date
- [ ] `prefers-reduced-motion: reduce` removes transitions

### States

- [ ] Every list has an empty state and an error state
- [ ] Both light and dark themes are checked for every screen
