-- Migration 001: Initial Nawaah Schema
-- This migration creates the complete schema with RLS policies and RPC functions
-- Run this script in your Supabase SQL editor or via CLI

BEGIN;

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Community Pools table
CREATE TABLE IF NOT EXISTS public.community_pools (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    location TEXT,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Access Codes table
CREATE TABLE IF NOT EXISTS public.access_codes (
    id SERIAL PRIMARY KEY,
    code TEXT UNIQUE NOT NULL CHECK (code = lower(code)),
    owner_user_id TEXT,
    is_used BOOLEAN DEFAULT FALSE,
    used_at TIMESTAMPTZ,
    use_count INTEGER DEFAULT 0,
    reusable BOOLEAN DEFAULT FALSE,
    revoked BOOLEAN DEFAULT FALSE,
    expires_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    community_pool_id INTEGER REFERENCES public.community_pools(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Users table (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    community_pool_id INTEGER REFERENCES public.community_pools(id),
    is_active BOOLEAN DEFAULT TRUE,
    role TEXT DEFAULT 'SEEKER',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Profiles table
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
    first_name TEXT,
    last_name TEXT,
    age INTEGER CHECK (age >= 18 AND age <= 100),
    gender TEXT CHECK (gender IN ('MALE', 'FEMALE')),
    city TEXT,
    bio TEXT,
    willing_to_relocate TEXT CHECK (willing_to_relocate IN ('YES', 'NO', 'MAYBE')),
    prayer_frequency TEXT CHECK (prayer_frequency IN ('5_TIMES', '4_TIMES', '3_TIMES', '2_TIMES', '1_TIME', 'IRREGULAR')),
    hijab_view TEXT CHECK (hijab_view IN ('REQUIRED', 'PREFERRED', 'OPTIONAL', 'NOT_REQUIRED')),
    education_level TEXT CHECK (education_level IN ('HIGH_SCHOOL', 'SOME_COLLEGE', 'BACHELORS', 'MASTERS', 'PHD', 'TRADE_SCHOOL')),
    smoking_view TEXT CHECK (smoking_view IN ('NEVER', 'RARELY', 'SOCIALLY', 'REGULARLY')),
    has_children BOOLEAN DEFAULT FALSE,
    wants_children BOOLEAN DEFAULT FALSE,
    deen_rank INTEGER CHECK (deen_rank >= 1 AND deen_rank <= 5),
    family_rank INTEGER CHECK (family_rank >= 1 AND family_rank <= 5),
    career_rank INTEGER CHECK (career_rank >= 1 AND career_rank <= 5),
    financial_stability_rank INTEGER CHECK (financial_stability_rank >= 1 AND financial_stability_rank <= 5),
    lifestyle_rank INTEGER CHECK (lifestyle_rank >= 1 AND lifestyle_rank <= 5),
    is_complete BOOLEAN DEFAULT FALSE,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Partner Preferences table
CREATE TABLE IF NOT EXISTS public.partner_preferences (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
    accept_cities JSONB,
    accept_relocate JSONB,
    accept_prayer JSONB,
    accept_education JSONB,
    accept_smoking JSONB,
    accept_has_children JSONB,
    accept_wants_children JSONB,
    age_min INTEGER CHECK (age_min >= 18 AND age_min <= 100),
    age_max INTEGER CHECK (age_max >= 18 AND age_max <= 100 AND age_max >= age_min),
    importance_overrides JSONB,
    deal_breakers JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Matches table
CREATE TABLE IF NOT EXISTS public.matches (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    seeker_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    candidate_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    match_round INTEGER NOT NULL,
    status TEXT DEFAULT 'PENDING_REVIEW' CHECK (status IN ('PENDING_REVIEW', 'VIEWED', 'INTERESTED', 'PASSED', 'MATCHED')),
    compatibility_score_pct REAL CHECK (compatibility_score_pct >= 0 AND compatibility_score_pct <= 100),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(seeker_id, candidate_id, match_round)
);

-- Match Explanations table
CREATE TABLE IF NOT EXISTS public.match_explanations (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
    explanation TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Match History table
CREATE TABLE IF NOT EXISTS public.match_history (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    seeker_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    candidate_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    compatibility_score REAL CHECK (compatibility_score >= 0 AND compatibility_score <= 100),
    match_round INTEGER NOT NULL,
    reasons TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Match Rounds table
CREATE TABLE IF NOT EXISTS public.match_rounds (
    seeker_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    match_round INTEGER NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_access_codes_code ON public.access_codes(code);
CREATE INDEX IF NOT EXISTS idx_access_codes_community_pool ON public.access_codes(community_pool_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);
CREATE INDEX IF NOT EXISTS idx_users_community_pool ON public.users(community_pool_id);
CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON public.profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_gender ON public.profiles(gender);
CREATE INDEX IF NOT EXISTS idx_profiles_is_complete ON public.profiles(is_complete);
CREATE INDEX IF NOT EXISTS idx_matches_seeker_id ON public.matches(seeker_id);
CREATE INDEX IF NOT EXISTS idx_matches_candidate_id ON public.matches(candidate_id);
CREATE INDEX IF NOT EXISTS idx_matches_round ON public.matches(match_round);
CREATE INDEX IF NOT EXISTS idx_match_history_seeker ON public.match_history(seeker_id);

-- Triggers for updated_at timestamps
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_users_updated_at
    BEFORE UPDATE ON public.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trigger_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trigger_partner_preferences_updated_at
    BEFORE UPDATE ON public.partner_preferences
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trigger_matches_updated_at
    BEFORE UPDATE ON public.matches
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trigger_community_pools_updated_at
    BEFORE UPDATE ON public.community_pools
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trigger_access_codes_updated_at
    BEFORE UPDATE ON public.access_codes
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- RPC Functions
CREATE OR REPLACE FUNCTION public.rpc_verify_claim_code(
    _code TEXT,
    _bind_user_id UUID DEFAULT NULL,
    _claim BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    code_record RECORD;
    result JSONB;
BEGIN
    _code := lower(trim(_code));
    
    SELECT * INTO code_record
    FROM public.access_codes
    WHERE code = _code
      AND revoked = FALSE
      AND (expires_at IS NULL OR expires_at > NOW());
    
    IF code_record IS NULL THEN
        RAISE EXCEPTION 'invalid_code';
    END IF;
    
    IF code_record.is_used = TRUE AND code_record.reusable = FALSE THEN
        RAISE EXCEPTION 'code_already_used';
    END IF;
    
    IF _claim = TRUE THEN
        UPDATE public.access_codes
        SET 
            is_used = TRUE,
            used_at = NOW(),
            use_count = use_count + 1,
            last_used_at = NOW(),
            owner_user_id = COALESCE(_bind_user_id::TEXT, owner_user_id),
            updated_at = NOW()
        WHERE code = _code;
        
        IF _bind_user_id IS NOT NULL THEN
            IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = _bind_user_id) THEN
                INSERT INTO public.users (id, email, community_pool_id, created_at, updated_at)
                VALUES (
                    _bind_user_id,
                    CONCAT('user-', _bind_user_id::TEXT, '@temp.local'),
                    code_record.community_pool_id,
                    NOW(),
                    NOW()
                )
                ON CONFLICT (id) DO UPDATE SET
                    community_pool_id = COALESCE(EXCLUDED.community_pool_id, users.community_pool_id),
                    updated_at = NOW();
            ELSE
                UPDATE public.users
                SET 
                    community_pool_id = COALESCE(code_record.community_pool_id, community_pool_id),
                    updated_at = NOW()
                WHERE id = _bind_user_id;
            END IF;
        END IF;
    ELSE
        UPDATE public.access_codes
        SET 
            last_used_at = NOW(),
            use_count = use_count + 1,
            updated_at = NOW()
        WHERE code = _code;
    END IF;
    
    SELECT jsonb_build_object(
        'id', id,
        'code', code,
        'owner_user_id', owner_user_id,
        'is_used', is_used,
        'used_at', used_at,
        'use_count', use_count,
        'reusable', reusable,
        'revoked', revoked,
        'expires_at', expires_at,
        'last_used_at', last_used_at,
        'community_pool_id', community_pool_id,
        'created_at', created_at,
        'updated_at', updated_at
    ) INTO result
    FROM public.access_codes
    WHERE code = _code;
    
    RETURN result;
EXCEPTION
    WHEN OTHERS THEN
        IF SQLERRM IN ('invalid_code', 'code_already_used') THEN
            RAISE;
        END IF;
        RAISE EXCEPTION 'server_error: %', SQLERRM;
END;
$$;

-- Grant permissions for RPC functions
GRANT EXECUTE ON FUNCTION public.rpc_verify_claim_code(TEXT, UUID, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_verify_claim_code(TEXT, UUID, BOOLEAN) TO authenticated;

-- Enable RLS on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_explanations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_pools ENABLE ROW LEVEL SECURITY;

-- RLS Policies for Users
CREATE POLICY "Users can view own record" ON public.users
    FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own record" ON public.users
    FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Service role full access users" ON public.users
    FOR ALL USING (auth.role() = 'service_role');

-- RLS Policies for Profiles
CREATE POLICY "Users can view own profile" ON public.profiles
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own profile" ON public.profiles
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own profile" ON public.profiles
    FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Service role full access profiles" ON public.profiles
    FOR ALL USING (auth.role() = 'service_role');

-- Essential policies for other tables (abbreviated for space)
CREATE POLICY "Service role full access" ON public.partner_preferences FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "Service role full access" ON public.matches FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "Service role full access" ON public.match_explanations FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "Service role full access" ON public.match_history FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "Service role full access" ON public.match_rounds FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "Service role full access" ON public.access_codes FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "Service role full access" ON public.community_pools FOR ALL USING (auth.role() = 'service_role');

-- Grant table-level permissions
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Basic grants for authenticated users
GRANT SELECT, INSERT, UPDATE ON public.users TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.community_pools TO authenticated;
GRANT USAGE ON SEQUENCE public.community_pools_id_seq TO authenticated;

COMMIT;