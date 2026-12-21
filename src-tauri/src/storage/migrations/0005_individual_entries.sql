-- Individual reviews (features/individual-reviews.md): each entry, a
-- vurdering, belongs to its student with a date of its own, and the reviews
-- and their participants go. Every entry keeps its ID, its ratings, its
-- action points and their responsible staff, and takes its review's date.
--
-- The migration runs with foreign keys on, and dropping a table deletes its
-- rows first, which cascades to the tables that refer to it. So the tables
-- that hang off entries are built anew beside the old ones and filled, and
-- the old ones are dropped children first, when nothing refers to them any
-- more. Renaming the new tables then also renames them in the foreign keys
-- that name them.
--
-- Of two entries of a student on one date, which only reviews on the same
-- date can give, the one in the review started later has the higher ID: a
-- review could only be changed while it was the latest, so its entries were
-- made after those of every review before it. The core orders entries by
-- date and then by ID.

CREATE TABLE new_entries (
    id INTEGER PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students (id) ON DELETE CASCADE,
    held_on TEXT NOT NULL
        CHECK (held_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
    -- NULL when the entry has no colour on the scale.
    wellbeing_colour TEXT CHECK (wellbeing_colour IN ('green', 'yellow', 'red')),
    wellbeing_text TEXT NOT NULL CHECK (length(wellbeing_text) <= 2000),
    readiness_colour TEXT CHECK (readiness_colour IN ('green', 'yellow', 'red')),
    readiness_text TEXT NOT NULL DEFAULT '' CHECK (length(readiness_text) <= 2000)
) STRICT;

INSERT INTO new_entries (id, student_id, held_on,
        wellbeing_colour, wellbeing_text, readiness_colour, readiness_text)
    SELECT e.id, e.student_id, r.held_on,
           e.wellbeing_colour, e.wellbeing_text, e.readiness_colour, e.readiness_text
    FROM entries e JOIN reviews r ON r.id = e.review_id;

CREATE TABLE new_action_points (
    entry_id INTEGER NOT NULL REFERENCES new_entries (id) ON DELETE CASCADE,
    -- From 0, in the order typed.
    position INTEGER NOT NULL CHECK (position >= 0),
    text TEXT NOT NULL CHECK (length(text) BETWEEN 1 AND 300),
    PRIMARY KEY (entry_id, position)
) STRICT;

INSERT INTO new_action_points (entry_id, position, text)
    SELECT entry_id, position, text FROM action_points;

CREATE TABLE new_responsible_staff (
    entry_id INTEGER NOT NULL,
    position INTEGER NOT NULL,
    staff_id INTEGER NOT NULL REFERENCES staff (id) ON DELETE CASCADE,
    PRIMARY KEY (entry_id, position, staff_id),
    FOREIGN KEY (entry_id, position)
        REFERENCES new_action_points (entry_id, position) ON DELETE CASCADE
) STRICT;

INSERT INTO new_responsible_staff (entry_id, position, staff_id)
    SELECT entry_id, position, staff_id FROM responsible_staff;

-- Children first: each drop deletes rows only nothing refers to any more.
DROP TABLE responsible_staff;
DROP TABLE action_points;
DROP TABLE entries;
DROP TABLE review_participants;
DROP TABLE reviews;

ALTER TABLE new_entries RENAME TO entries;
ALTER TABLE new_action_points RENAME TO action_points;
ALTER TABLE new_responsible_staff RENAME TO responsible_staff;

-- A student's entries are read newest first.
CREATE INDEX entries_by_student ON entries (student_id, held_on);
-- Deleting a staff member finds their pairs by staff member.
CREATE INDEX responsible_staff_by_staff ON responsible_staff (staff_id);
