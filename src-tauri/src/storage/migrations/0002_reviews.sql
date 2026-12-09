-- Milestone 3: reviews (features/review.md). Deleting a student or a review
-- removes everything that belongs to it (ARCHITECTURE.md).
CREATE TABLE reviews (
    -- Also the creation sequence, which orders reviews on the same date.
    id INTEGER PRIMARY KEY,
    held_on TEXT NOT NULL
        CHECK (held_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
) STRICT;

-- The students in a review, written once when it starts (FR-011).
CREATE TABLE review_participants (
    review_id INTEGER NOT NULL REFERENCES reviews (id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES students (id) ON DELETE CASCADE,
    PRIMARY KEY (review_id, student_id)
) STRICT;

-- One per participant who got a colour, a summary or action points. The
-- key to review_participants means only a participant can have an entry,
-- and removing the participant removes the entry.
CREATE TABLE entries (
    id INTEGER PRIMARY KEY,
    review_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    -- NULL when the entry has text but no colour.
    colour TEXT CHECK (colour IN ('green', 'yellow', 'red')),
    summary TEXT NOT NULL CHECK (length(summary) <= 2000),
    UNIQUE (review_id, student_id),
    FOREIGN KEY (review_id, student_id)
        REFERENCES review_participants (review_id, student_id) ON DELETE CASCADE
) STRICT;

CREATE TABLE action_points (
    entry_id INTEGER NOT NULL REFERENCES entries (id) ON DELETE CASCADE,
    -- From 0, in the order typed.
    position INTEGER NOT NULL CHECK (position >= 0),
    text TEXT NOT NULL CHECK (length(text) BETWEEN 1 AND 300),
    PRIMARY KEY (entry_id, position)
) STRICT;

-- The previous entry of a student is looked up by student.
CREATE INDEX entries_by_student ON entries (student_id);
