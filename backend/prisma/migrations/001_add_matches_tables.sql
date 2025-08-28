-- Migration: Add Matches and Preferences Tables
-- Generated on: 2025-08-18
-- Description: Adds new tables for matching functionality including matches, partner preferences, and match tracking

-- Add partner_preferences table for storing user preferences
CREATE TABLE IF NOT EXISTS partner_preferences (
  id SERIAL PRIMARY KEY,
  user_id INTEGER UNIQUE NOT NULL,
  accept_cities TEXT, -- JSON array of acceptable cities
  accept_relocate TEXT, -- JSON array of acceptable relocation preferences
  accept_prayer TEXT, -- JSON array of acceptable prayer frequencies
  accept_education TEXT, -- JSON array of acceptable education levels
  accept_smoking TEXT, -- JSON array of acceptable smoking preferences
  accept_has_children TEXT, -- JSON array of acceptable children preferences
  accept_wants_children TEXT, -- JSON array of acceptable future children preferences
  age_min INTEGER, -- Minimum acceptable age
  age_max INTEGER, -- Maximum acceptable age
  importance_overrides TEXT, -- JSON object for importance weight overrides
  deal_breakers TEXT, -- JSON object for deal-breaker configurations
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_partner_preferences_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- Add matches table for storing match records
CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY, -- UUID for match identification
  seeker_id TEXT NOT NULL, -- User who is seeking matches
  candidate_id TEXT NOT NULL, -- User who is being matched
  compatibility_score REAL, -- Calculated compatibility score (0-10)
  status TEXT DEFAULT 'PENDING_REVIEW' CHECK (status IN ('PENDING_REVIEW', 'INTEREST_SHOWN', 'MUTUAL_INTEREST', 'DECLINED', 'EXPIRED')),
  match_round INTEGER, -- Round/batch number for this match
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_matches_seeker FOREIGN KEY (seeker_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_matches_candidate FOREIGN KEY (candidate_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT unique_match_pair UNIQUE (seeker_id, candidate_id, match_round)
);

-- Add match_explanations table for storing detailed match reasons
CREATE TABLE IF NOT EXISTS match_explanations (
  id TEXT PRIMARY KEY, -- UUID for explanation identification
  match_id TEXT NOT NULL,
  explanation TEXT, -- JSON object containing detailed compatibility explanation
  reason_codes TEXT, -- JSON array of reason codes for this match
  score_breakdown TEXT, -- JSON object with detailed scoring breakdown
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_match_explanations_match FOREIGN KEY (match_id) REFERENCES matches (id) ON DELETE CASCADE
);

-- Add match_history table for tracking all matching attempts
CREATE TABLE IF NOT EXISTS match_history (
  id TEXT PRIMARY KEY, -- UUID for history record
  seeker_id TEXT NOT NULL,
  candidate_id TEXT NOT NULL,
  compatibility_score REAL, -- Raw compatibility score
  match_round INTEGER, -- Round when this match was attempted
  reasons TEXT, -- JSON array of compatibility reasons
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_match_history_seeker FOREIGN KEY (seeker_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_match_history_candidate FOREIGN KEY (candidate_id) REFERENCES users (id) ON DELETE CASCADE
);

-- Add match_rounds table for tracking current match round per user
CREATE TABLE IF NOT EXISTS match_rounds (
  seeker_id TEXT PRIMARY KEY,
  match_round INTEGER DEFAULT 1, -- Current match round for this seeker
  last_match_date TIMESTAMP, -- When the last match was generated
  next_match_date TIMESTAMP, -- When the next match can be generated (cooldown)
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_match_rounds_seeker FOREIGN KEY (seeker_id) REFERENCES users (id) ON DELETE CASCADE
);

-- Add match_decisions table for tracking user decisions on matches
CREATE TABLE IF NOT EXISTS match_decisions (
  id TEXT PRIMARY KEY, -- UUID for decision record
  match_id TEXT NOT NULL,
  user_id TEXT NOT NULL, -- User who made the decision
  decision TEXT NOT NULL CHECK (decision IN ('INTERESTED', 'DECLINED', 'MAYBE')),
  notes TEXT, -- Optional notes from the user
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_match_decisions_match FOREIGN KEY (match_id) REFERENCES matches (id) ON DELETE CASCADE,
  CONSTRAINT fk_match_decisions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT unique_user_match_decision UNIQUE (match_id, user_id)
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_matches_seeker_id ON matches (seeker_id);
CREATE INDEX IF NOT EXISTS idx_matches_candidate_id ON matches (candidate_id);
CREATE INDEX IF NOT EXISTS idx_matches_status ON matches (status);
CREATE INDEX IF NOT EXISTS idx_matches_created_at ON matches (created_at);
CREATE INDEX IF NOT EXISTS idx_matches_round ON matches (match_round);

CREATE INDEX IF NOT EXISTS idx_match_history_seeker_id ON match_history (seeker_id);
CREATE INDEX IF NOT EXISTS idx_match_history_candidate_id ON match_history (candidate_id);
CREATE INDEX IF NOT EXISTS idx_match_history_round ON match_history (match_round);
CREATE INDEX IF NOT EXISTS idx_match_history_created_at ON match_history (created_at);

CREATE INDEX IF NOT EXISTS idx_match_decisions_match_id ON match_decisions (match_id);
CREATE INDEX IF NOT EXISTS idx_match_decisions_user_id ON match_decisions (user_id);
CREATE INDEX IF NOT EXISTS idx_match_decisions_decision ON match_decisions (decision);

CREATE INDEX IF NOT EXISTS idx_partner_preferences_user_id ON partner_preferences (user_id);

CREATE INDEX IF NOT EXISTS idx_match_rounds_seeker_id ON match_rounds (seeker_id);
CREATE INDEX IF NOT EXISTS idx_match_rounds_next_match_date ON match_rounds (next_match_date);

-- Add comments for documentation
COMMENT ON TABLE partner_preferences IS 'Stores user preferences for their ideal partner including filters and deal-breakers';
COMMENT ON TABLE matches IS 'Core table storing match records between seekers and candidates';
COMMENT ON TABLE match_explanations IS 'Detailed explanations for why specific matches were made';
COMMENT ON TABLE match_history IS 'Historical record of all matching attempts for analytics and debugging';
COMMENT ON TABLE match_rounds IS 'Tracks current match round and cooldown periods for each seeker';
COMMENT ON TABLE match_decisions IS 'Records user decisions (interested/declined/maybe) on their matches';

COMMENT ON COLUMN matches.compatibility_score IS 'Calculated compatibility score from 0-10 (lower is better match)';
COMMENT ON COLUMN matches.status IS 'Current status of the match in the workflow';
COMMENT ON COLUMN matches.match_round IS 'Round/batch number when this match was generated';
COMMENT ON COLUMN partner_preferences.deal_breakers IS 'JSON object defining unacceptable characteristics';
COMMENT ON COLUMN match_explanations.explanation IS 'JSON object with human-readable match explanation';
COMMENT ON COLUMN match_history.reasons IS 'JSON array of compatibility factors that contributed to this match';
