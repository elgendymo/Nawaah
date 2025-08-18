-- Fix matches table schema to establish proper relationships with profiles
-- This addresses the "Could not find a relationship between 'matches' and 'profiles'" error

-- First, let's check if the matches table exists and what columns it has
-- DROP TABLE IF EXISTS matches CASCADE;

-- Recreate the matches table with proper column names and relationships
CREATE TABLE IF NOT EXISTS public.matches (
  id text NOT NULL DEFAULT (gen_random_uuid())::text,
  seeker_id text NOT NULL,
  candidate_id text NOT NULL,
  score integer NOT NULL DEFAULT 0,
  match_round bigint NOT NULL DEFAULT extract(epoch from now())::bigint,
  triggered_by text DEFAULT 'system',
  status text DEFAULT 'PENDING_REVIEW',
  community_pool_id text,
  compatibility_score real,
  compatibility_score_pct integer,
  reasons text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT matches_pkey PRIMARY KEY (id),
  CONSTRAINT matches_seeker_candidate_unique UNIQUE (seeker_id, candidate_id),
  CONSTRAINT fk_matches_seeker FOREIGN KEY (seeker_id) REFERENCES public.profiles(userId) ON DELETE CASCADE,
  CONSTRAINT fk_matches_candidate FOREIGN KEY (candidate_id) REFERENCES public.profiles(userId) ON DELETE CASCADE,
  CONSTRAINT fk_matches_community_pool FOREIGN KEY (community_pool_id) REFERENCES public.community_pools(id) ON DELETE SET NULL
);

-- If the table already exists with wrong column names, we need to alter it
-- Check current structure and rename columns if needed
DO $$
BEGIN
  -- Check if old columns exist and rename them
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'matches' AND column_name = 'seekerId') THEN
    ALTER TABLE matches RENAME COLUMN "seekerId" TO seeker_id;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'matches' AND column_name = 'candidateId') THEN
    ALTER TABLE matches RENAME COLUMN "candidateId" TO candidate_id;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'matches' AND column_name = 'communityPoolId') THEN
    ALTER TABLE matches RENAME COLUMN "communityPoolId" TO community_pool_id;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'matches' AND column_name = 'matchRound') THEN
    ALTER TABLE matches RENAME COLUMN "matchRound" TO match_round;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'matches' AND column_name = 'compatibilityScore') THEN
    ALTER TABLE matches RENAME COLUMN "compatibilityScore" TO compatibility_score;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'matches' AND column_name = 'compatibilityScorePct') THEN
    ALTER TABLE matches RENAME COLUMN "compatibilityScorePct" TO compatibility_score_pct;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'matches' AND column_name = 'createdAt') THEN
    ALTER TABLE matches RENAME COLUMN "createdAt" TO created_at;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'matches' AND column_name = 'updatedAt') THEN
    ALTER TABLE matches RENAME COLUMN "updatedAt" TO updated_at;
  END IF;
END$$;

-- Add missing columns if they don't exist
DO $$
BEGIN
  -- Add score column if it doesn't exist
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'matches' AND column_name = 'score') THEN
    ALTER TABLE matches ADD COLUMN score integer NOT NULL DEFAULT 0;
  END IF;

  -- Add triggered_by column if it doesn't exist
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'matches' AND column_name = 'triggered_by') THEN
    ALTER TABLE matches ADD COLUMN triggered_by text DEFAULT 'system';
  END IF;

  -- Add reasons column if it doesn't exist
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'matches' AND column_name = 'reasons') THEN
    ALTER TABLE matches ADD COLUMN reasons text;
  END IF;
END$$;

-- Drop existing foreign key constraints if they exist (to recreate them properly)
DO $$
BEGIN
  -- Drop existing constraints that might have wrong names
  IF EXISTS (SELECT 1 FROM information_schema.table_constraints
             WHERE constraint_name = 'fk_matches_seeker' AND table_name = 'matches') THEN
    ALTER TABLE matches DROP CONSTRAINT fk_matches_seeker;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.table_constraints
             WHERE constraint_name = 'fk_matches_candidate' AND table_name = 'matches') THEN
    ALTER TABLE matches DROP CONSTRAINT fk_matches_candidate;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.table_constraints
             WHERE constraint_name = 'fk_matches_community_pool' AND table_name = 'matches') THEN
    ALTER TABLE matches DROP CONSTRAINT fk_matches_community_pool;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.table_constraints
             WHERE constraint_name = 'matches_seeker_candidate_unique' AND table_name = 'matches') THEN
    ALTER TABLE matches DROP CONSTRAINT matches_seeker_candidate_unique;
  END IF;
END$$;

-- Add proper foreign key constraints
ALTER TABLE matches
  ADD CONSTRAINT fk_matches_seeker
  FOREIGN KEY (seeker_id) REFERENCES public.profiles(userId) ON DELETE CASCADE;

ALTER TABLE matches
  ADD CONSTRAINT fk_matches_candidate
  FOREIGN KEY (candidate_id) REFERENCES public.profiles(userId) ON DELETE CASCADE;

ALTER TABLE matches
  ADD CONSTRAINT fk_matches_community_pool
  FOREIGN KEY (community_pool_id) REFERENCES public.community_pools(id) ON DELETE SET NULL;

-- Add unique constraint to prevent duplicate matches
ALTER TABLE matches
  ADD CONSTRAINT matches_seeker_candidate_unique
  UNIQUE (seeker_id, candidate_id);

-- Update match_round to bigint if it's not already
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'matches' AND column_name = 'match_round' AND data_type != 'bigint') THEN
    ALTER TABLE matches ALTER COLUMN match_round TYPE bigint USING match_round::bigint;
  END IF;
END$$;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_matches_seeker_id ON matches(seeker_id);
CREATE INDEX IF NOT EXISTS idx_matches_candidate_id ON matches(candidate_id);
CREATE INDEX IF NOT EXISTS idx_matches_score ON matches(score DESC);
CREATE INDEX IF NOT EXISTS idx_matches_created_at ON matches(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_matches_community_pool ON matches(community_pool_id);

-- Also fix partner_preferences table to use consistent naming
DO $$
BEGIN
  -- Ensure foreign key exists for partner_preferences
  IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints
                 WHERE constraint_name = 'fk_partner_preferences_user' AND table_name = 'partner_preferences') THEN
    ALTER TABLE partner_preferences
      ADD CONSTRAINT fk_partner_preferences_user
      FOREIGN KEY (user_id) REFERENCES public.profiles(userId) ON DELETE CASCADE;
  END IF;
END$$;

-- Fix users table to have proper foreign key to community_pools
DO $$
BEGIN
  -- Add foreign key for communityPoolId if it doesn't exist
  IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints
                 WHERE constraint_name = 'fk_users_community_pool' AND table_name = 'users') THEN
    ALTER TABLE users
      ADD CONSTRAINT fk_users_community_pool
      FOREIGN KEY (communityPoolId) REFERENCES public.community_pools(id) ON DELETE SET NULL;
  END IF;

  -- Also add for community_pool_id column if it exists
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'users' AND column_name = 'community_pool_id') AND
     NOT EXISTS (SELECT 1 FROM information_schema.table_constraints
                 WHERE constraint_name = 'fk_users_community_pool_id' AND table_name = 'users') THEN
    ALTER TABLE users
      ADD CONSTRAINT fk_users_community_pool_id
      FOREIGN KEY (community_pool_id) REFERENCES public.community_pools(id) ON DELETE SET NULL;
  END IF;
END$$;

-- Add foreign key for profiles -> users relationship
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints
                 WHERE constraint_name = 'fk_profiles_user' AND table_name = 'profiles') THEN
    ALTER TABLE profiles
      ADD CONSTRAINT fk_profiles_user
      FOREIGN KEY (userId) REFERENCES public.users(id) ON DELETE CASCADE;
  END IF;
END$$;

-- Verify the relationships are properly established
SELECT
  tc.table_name,
  tc.constraint_name,
  tc.constraint_type,
  kcu.column_name,
  ccu.table_name AS foreign_table_name,
  ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
WHERE tc.table_name = 'matches' AND tc.constraint_type = 'FOREIGN KEY'
ORDER BY tc.table_name, tc.constraint_name;
