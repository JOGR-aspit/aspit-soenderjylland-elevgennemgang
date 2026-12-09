-- Milestone 2: the students (features/students.md). The semester is never
-- stored; it is calculated from the start month and a date.
CREATE TABLE students (
    id INTEGER PRIMARY KEY,
    -- As typed, without leading and trailing spaces.
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
    -- The first day of the start term: YYYY-01-01 or YYYY-08-01.
    start_month TEXT NOT NULL
        CHECK (start_month GLOB '[0-9][0-9][0-9][0-9]-0[18]-01'),
    -- The day the student was moved to the former students, or NULL.
    archived_on TEXT
        CHECK (archived_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
) STRICT;
