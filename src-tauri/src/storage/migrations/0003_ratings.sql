-- Trivsel and Parathed (features/trivsel-and-parathed.md): the colour and
-- the summary become the Trivsel colour and text, and each entry gets a
-- Parathed colour and text. Renaming a column also renames it in the
-- table's CHECK constraints.
ALTER TABLE entries RENAME COLUMN colour TO wellbeing_colour;
ALTER TABLE entries RENAME COLUMN summary TO wellbeing_text;

-- NULL when the student has no Parathed colour, which may be left out.
ALTER TABLE entries ADD COLUMN readiness_colour TEXT
    CHECK (readiness_colour IN ('green', 'yellow', 'red'));
ALTER TABLE entries ADD COLUMN readiness_text TEXT NOT NULL DEFAULT ''
    CHECK (length(readiness_text) <= 2000);
