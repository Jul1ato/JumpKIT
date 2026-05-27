-- Removes the injury_notes column from the users table.
-- Legal/liability reasons: JumpKit does not collect or persist medical history.
--
-- Sequencing: deploy backend code changes that stop reading/writing
-- injury_notes FIRST, then run this migration. Doing it the other way
-- around breaks in-flight requests.
--
-- Before running in production, export any existing data if records-retention
-- is required by your jurisdiction:
--   COPY (SELECT id, injury_notes FROM users
--         WHERE injury_notes IS NOT NULL AND injury_notes != '')
--     TO '/tmp/injury_notes_export_YYYYMMDD.csv' CSV HEADER;
-- The DROP below is irreversible.

ALTER TABLE users DROP COLUMN IF EXISTS injury_notes;
