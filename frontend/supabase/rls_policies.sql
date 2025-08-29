-- Nawaah Frontend Row Level Security Policies
-- These policies ensure proper data isolation and security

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

-- Users table policies
-- Users can only see and modify their own record
CREATE POLICY "Users can view own record" ON public.users
    FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own record" ON public.users
    FOR UPDATE USING (auth.uid() = id);

-- Service role can do anything (for admin operations)
CREATE POLICY "Service role full access users" ON public.users
    FOR ALL USING (auth.role() = 'service_role');

-- Profiles table policies
-- Users can only see and modify their own profile
CREATE POLICY "Users can view own profile" ON public.profiles
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own profile" ON public.profiles
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own profile" ON public.profiles
    FOR UPDATE USING (auth.uid() = user_id);

-- Allow viewing profiles for matching (same community pool only)
CREATE POLICY "View profiles for matching" ON public.profiles
    FOR SELECT USING (
        is_complete = true 
        AND EXISTS (
            SELECT 1 FROM public.users u1, public.users u2
            WHERE u1.id = auth.uid() 
            AND u2.id = profiles.user_id
            AND u1.community_pool_id = u2.community_pool_id
            AND u1.is_active = true
            AND u2.is_active = true
        )
    );

-- Service role full access
CREATE POLICY "Service role full access profiles" ON public.profiles
    FOR ALL USING (auth.role() = 'service_role');

-- Partner Preferences table policies
-- Users can only see and modify their own preferences
CREATE POLICY "Users can view own preferences" ON public.partner_preferences
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own preferences" ON public.partner_preferences
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own preferences" ON public.partner_preferences
    FOR UPDATE USING (auth.uid() = user_id);

-- Service role full access
CREATE POLICY "Service role full access preferences" ON public.partner_preferences
    FOR ALL USING (auth.role() = 'service_role');

-- Matches table policies
-- Users can see matches where they are the seeker
CREATE POLICY "Users can view own matches as seeker" ON public.matches
    FOR SELECT USING (auth.uid() = seeker_id);

-- Users can see matches where they are the candidate (limited info)
CREATE POLICY "Users can view matches as candidate" ON public.matches
    FOR SELECT USING (auth.uid() = candidate_id AND status IN ('MATCHED', 'INTERESTED'));

-- Users can update match status for their own matches
CREATE POLICY "Users can update own match status" ON public.matches
    FOR UPDATE USING (auth.uid() = seeker_id OR auth.uid() = candidate_id);

-- Service role full access for matching algorithms
CREATE POLICY "Service role full access matches" ON public.matches
    FOR ALL USING (auth.role() = 'service_role');

-- Match Explanations table policies
-- Users can see explanations for their matches
CREATE POLICY "Users can view match explanations" ON public.match_explanations
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.matches m
            WHERE m.id = match_explanations.match_id
            AND (m.seeker_id = auth.uid() OR m.candidate_id = auth.uid())
        )
    );

-- Service role full access
CREATE POLICY "Service role full access match explanations" ON public.match_explanations
    FOR ALL USING (auth.role() = 'service_role');

-- Match History table policies
-- Users can see their own match history as seeker
CREATE POLICY "Users can view own match history" ON public.match_history
    FOR SELECT USING (auth.uid() = seeker_id);

-- Service role full access
CREATE POLICY "Service role full access match history" ON public.match_history
    FOR ALL USING (auth.role() = 'service_role');

-- Match Rounds table policies
-- Users can see their own match rounds
CREATE POLICY "Users can view own match rounds" ON public.match_rounds
    FOR SELECT USING (auth.uid() = seeker_id);

CREATE POLICY "Users can update own match rounds" ON public.match_rounds
    FOR UPDATE USING (auth.uid() = seeker_id);

CREATE POLICY "Users can insert own match rounds" ON public.match_rounds
    FOR INSERT WITH CHECK (auth.uid() = seeker_id);

-- Service role full access
CREATE POLICY "Service role full access match rounds" ON public.match_rounds
    FOR ALL USING (auth.role() = 'service_role');

-- Access Codes table policies
-- Very restrictive - only service role can access directly
CREATE POLICY "Service role only access codes" ON public.access_codes
    FOR ALL USING (auth.role() = 'service_role');

-- Community Pools table policies
-- Users can view their own community pool
CREATE POLICY "Users can view own community pool" ON public.community_pools
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.users
            WHERE users.id = auth.uid()
            AND users.community_pool_id = community_pools.id
        )
    );

-- Service role full access
CREATE POLICY "Service role full access community pools" ON public.community_pools
    FOR ALL USING (auth.role() = 'service_role');

-- Grant necessary permissions to roles
-- Service role gets full access (already handled by policies)
-- Authenticated users get limited access based on RLS policies

-- Grant table-level permissions to authenticated role
GRANT SELECT, INSERT, UPDATE ON public.users TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.partner_preferences TO authenticated;
GRANT SELECT, UPDATE ON public.matches TO authenticated;
GRANT SELECT ON public.match_explanations TO authenticated;
GRANT SELECT ON public.match_history TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.match_rounds TO authenticated;
GRANT SELECT ON public.community_pools TO authenticated;

-- Grant sequence usage for tables with SERIAL primary keys
GRANT USAGE ON SEQUENCE public.community_pools_id_seq TO authenticated;

-- Service role gets everything
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;