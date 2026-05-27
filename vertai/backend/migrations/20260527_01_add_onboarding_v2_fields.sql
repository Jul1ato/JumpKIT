-- Adds the 8 new onboarding v2 fields to the users table.
-- Paired with the 10-screen onboarding expansion.
-- Apply BEFORE deploying client code that sends these fields.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS plyo_experience TEXT,
  ADD COLUMN IF NOT EXISTS past_programs JSONB,
  ADD COLUMN IF NOT EXISTS sleep_hours REAL,
  ADD COLUMN IF NOT EXISTS sleep_quality TEXT,
  ADD COLUMN IF NOT EXISTS nutrition TEXT,
  ADD COLUMN IF NOT EXISTS coaching_style TEXT,
  ADD COLUMN IF NOT EXISTS preferred_training_time TEXT,
  ADD COLUMN IF NOT EXISTS recovery_habits JSONB;
