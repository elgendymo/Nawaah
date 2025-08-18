-- Complete Database Schema Fix for Nawaah Matching System
-- This script ensures all tables and columns exist with correct naming conventions

-- =========================================================
-- 1) Fix users table - add missing community_pool_id column
-- =========================================================

-- Check if community_pool_id column exists, if not add it
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users'
        AND column_name = 'community_pool_id'
        AND table_schema = 'public'
    ) THEN
        -- Add the missing column
        ALTER TABLE public.users ADD COLUMN community_pool_id text;

        -- If communityPoolId exists, copy data over
        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_name = 'users'
            AND column_name = 'communityPoolId'
            AND table_schema = 'public'
        ) THEN
            UPDATE public.users SET community_pool_id = "communityPoolId";
        END IF;

        RAISE NOTICE 'Added community_pool_id column to users table';
    ELSE
        RAISE NOTICE 'community_pool_id column already exists in users table';
    END IF;
END $$;

-- =========================================================
-- 2) Create match_history table if it doesn't exist
-- =========================================================

CREATE TABLE IF NOT EXISTS public.match_history (
    id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
    seeker_id text NOT NULL,
    candidate_id text NOT NULL,
    match_round integer NOT NULL DEFAULT 1,
    compatibility_score numeric(5,4),
    compatibility_score_pct integer,
    reasons text,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),

    -- Foreign key constraints
    CONSTRAINT fk_match_history_seeker
        FOREIGN KEY (seeker_id) REFERENCES public.users(id) ON DELETE CASCADE,
    CONSTRAINT fk_match_history_candidate
        FOREIGN KEY (candidate_id) REFERENCES public.users(id) ON DELETE CASCADE
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_match_history_seeker_id ON public.match_history(seeker_id);
CREATE INDEX IF NOT EXISTS idx_match_history_candidate_id ON public.match_history(candidate_id);
CREATE INDEX IF NOT EXISTS idx_match_history_match_round ON public.match_history(match_round);

-- =========================================================
-- 3) Create match_rounds table if it doesn't exist
-- =========================================================

CREATE TABLE IF NOT EXISTS public.match_rounds (
    id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
    seeker_id text NOT NULL UNIQUE,
    match_round integer NOT NULL DEFAULT 1,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),

    -- Foreign key constraint
    CONSTRAINT fk_match_rounds_seeker
        FOREIGN KEY (seeker_id) REFERENCES public.users(id) ON DELETE CASCADE
);

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_match_rounds_seeker_id ON public.match_rounds(seeker_id);

-- =========================================================
-- 4) Create matches table if it doesn't exist
-- =========================================================

CREATE TABLE IF NOT EXISTS public.matches (
    id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
    seeker_id text NOT NULL,
    candidate_id text NOT NULL,
    community_pool_id text,
    compatibility_score numeric(5,4),
    compatibility_score_pct integer,
    match_round integer NOT NULL DEFAULT 1,
    status text DEFAULT 'PENDING_REVIEW',
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),

    -- Foreign key constraints
    CONSTRAINT fk_matches_seeker
        FOREIGN KEY (seeker_id) REFERENCES public.users(id) ON DELETE CASCADE,
    CONSTRAINT fk_matches_candidate
        FOREIGN KEY (candidate_id) REFERENCES public.users(id) ON DELETE CASCADE
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_matches_seeker_id ON public.matches(seeker_id);
CREATE INDEX IF NOT EXISTS idx_matches_candidate_id ON public.matches(candidate_id);
CREATE INDEX IF NOT EXISTS idx_matches_status ON public.matches(status);

-- =========================================================
-- 5) Create match_explanations table if it doesn't exist
-- =========================================================

CREATE TABLE IF NOT EXISTS public.match_explanations (
    id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
    match_id text NOT NULL,
    explanation text,
    created_at timestamptz DEFAULT now(),

    -- Foreign key constraint
    CONSTRAINT fk_match_explanations_match
        FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE
);

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_match_explanations_match_id ON public.match_explanations(match_id);

-- =========================================================
-- 6) Fix users table column naming consistency
-- =========================================================

-- Add missing columns if they don't exist
DO $$
BEGIN
    -- Add isActive column if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users'
        AND column_name = 'isActive'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.users ADD COLUMN "isActive" boolean DEFAULT true;
        RAISE NOTICE 'Added isActive column to users table';
    END IF;

    -- Add communityPoolId column if it doesn't exist (camelCase version)
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users'
        AND column_name = 'communityPoolId'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.users ADD COLUMN "communityPoolId" text;

        -- Copy data from snake_case version if it exists
        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_name = 'users'
            AND column_name = 'community_pool_id'
            AND table_schema = 'public'
        ) THEN
            UPDATE public.users SET "communityPoolId" = community_pool_id;
        END IF;

        RAISE NOTICE 'Added communityPoolId column to users table';
    END IF;
END $$;

-- =========================================================
-- 7) Add RLS policies for all tables
-- =========================================================

-- Enable RLS on all tables
ALTER TABLE public.match_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_explanations ENABLE ROW LEVEL SECURITY;

-- Grant permissions to service role (for API access)
GRANT ALL ON public.match_history TO service_role;
GRANT ALL ON public.match_rounds TO service_role;
GRANT ALL ON public.matches TO service_role;
GRANT ALL ON public.match_explanations TO service_role;

-- Grant permissions to authenticated users
GRANT SELECT, INSERT, UPDATE ON public.match_history TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.match_rounds TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.matches TO authenticated;
GRANT SELECT ON public.match_explanations TO authenticated;

-- =========================================================
-- 8) Update existing data to ensure consistency
-- =========================================================

-- Ensure all users have community pool IDs
UPDATE public.users
SET "communityPoolId" = community_pool_id
WHERE "communityPoolId" IS NULL AND community_pool_id IS NOT NULL;

UPDATE public.users
SET community_pool_id = "communityPoolId"
WHERE community_pool_id IS NULL AND "communityPoolId" IS NOT NULL;

-- =========================================================
-- 9) Verification queries
-- =========================================================

-- Check if all required tables exist
SELECT
    'match_history' as table_name,
    CASE WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'match_history' AND table_schema = 'public')
         THEN 'EXISTS' ELSE 'MISSING' END as status
UNION ALL
SELECT
    'match_rounds' as table_name,
    CASE WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'match_rounds' AND table_schema = 'public')
         THEN 'EXISTS' ELSE 'MISSING' END as status
UNION ALL
SELECT
    'matches' as table_name,
    CASE WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'matches' AND table_schema = 'public')
         THEN 'EXISTS' ELSE 'MISSING' END as status
UNION ALL
SELECT
    'match_explanations' as table_name,
    CASE WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'match_explanations' AND table_schema = 'public')
         THEN 'EXISTS' ELSE 'MISSING' END as status;

-- Check if required columns exist in users table
SELECT
    'users.community_pool_id' as column_name,
    CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'community_pool_id' AND table_schema = 'public')
         THEN 'EXISTS' ELSE 'MISSING' END as status
UNION ALL
SELECT
    'users.communityPoolId' as column_name,
    CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'communityPoolId' AND table_schema = 'public')
         THEN 'EXISTS' ELSE 'MISSING' END as status
UNION ALL
SELECT
    'users.isActive' as column_name,
    CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'isActive' AND table_schema = 'public')
         THEN 'EXISTS' ELSE 'MISSING' END as status;

-- Show sample of users table structure
SELECT
    COUNT(*) as total_users,
    COUNT("communityPoolId") as users_with_community_pool_camel,
    COUNT(community_pool_id) as users_with_community_pool_snake,
    COUNT("isActive") as users_with_is_active
FROM public.users;
