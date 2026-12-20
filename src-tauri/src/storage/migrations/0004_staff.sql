-- Staff, Fokus and responsible staff (features/staff.md). Deleting a staff
-- member, a student or an action point removes the pairs that name them;
-- the staff members and the action points themselves stay.
CREATE TABLE staff (
    id INTEGER PRIMARY KEY,
    -- As typed, without leading and trailing spaces.
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
    -- 2 to 4 capital letters of the Danish alphabet, unique.
    initials TEXT NOT NULL UNIQUE
        CHECK (length(initials) BETWEEN 2 AND 4 AND initials NOT GLOB '*[^A-ZÆØÅ]*'),
    -- The shrunk picture as JPEG bytes, or NULL without a photo.
    photo BLOB CHECK (photo IS NULL OR (length(photo) > 3 AND substr(photo, 1, 3) = x'FFD8FF'))
) STRICT;

-- The staff with Fokus on a student: the student's current state, with no
-- history.
CREATE TABLE focus (
    student_id INTEGER NOT NULL REFERENCES students (id) ON DELETE CASCADE,
    staff_id INTEGER NOT NULL REFERENCES staff (id) ON DELETE CASCADE,
    PRIMARY KEY (student_id, staff_id)
) STRICT;

-- The staff responsible for an action point. Saving an entry writes its
-- action points again, which removes these pairs until they are written
-- again with it.
CREATE TABLE responsible_staff (
    entry_id INTEGER NOT NULL,
    position INTEGER NOT NULL,
    staff_id INTEGER NOT NULL REFERENCES staff (id) ON DELETE CASCADE,
    PRIMARY KEY (entry_id, position, staff_id),
    FOREIGN KEY (entry_id, position)
        REFERENCES action_points (entry_id, position) ON DELETE CASCADE
) STRICT;

-- Deleting a staff member finds their pairs by staff member.
CREATE INDEX focus_by_staff ON focus (staff_id);
CREATE INDEX responsible_staff_by_staff ON responsible_staff (staff_id);
