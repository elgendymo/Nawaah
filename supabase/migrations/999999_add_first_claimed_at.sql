-- Add first_claimed_at column and index for access codes
ALTER TABLE access_codes ADD COLUMN IF NOT EXISTS first_claimed_at timestamptz;
CREATE INDEX IF NOT EXISTS idx_access_codes_code ON access_codes (code);
-- Backfill existing rows
UPDATE access_codes SET first_claimed_at = used_at WHERE first_claimed_at IS NULL AND used_at IS NOT NULL;
