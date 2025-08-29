-- Nawaah Frontend Seed Data
-- This data is for development and testing purposes

-- Insert community pools
INSERT INTO public.community_pools (id, name, location, description) VALUES
(1, 'Toronto Muslim Community', 'Toronto, ON', 'Muslim community in the Greater Toronto Area'),
(2, 'Vancouver Islamic Center', 'Vancouver, BC', 'Islamic community in Vancouver and surrounding areas'),
(3, 'Montreal Mosque Network', 'Montreal, QC', 'French-speaking Muslim community in Montreal'),
(4, 'Calgary Islamic Society', 'Calgary, AB', 'Growing Muslim community in Calgary'),
(5, 'Development Pool', 'Localhost', 'Development community for testing')
ON CONFLICT (id) DO NOTHING;

-- Reset sequence to continue from the last inserted ID
SELECT setval('public.community_pools_id_seq', (SELECT MAX(id) FROM public.community_pools));

-- Insert development access codes
INSERT INTO public.access_codes (code, community_pool_id, reusable, created_at) VALUES
-- Toronto community codes
('toronto2024', 1, false, NOW()),
('gta-muslim', 1, false, NOW()),
('tdot-connect', 1, false, NOW()),
-- Vancouver community codes
('van-muslim', 2, false, NOW()),
('bcmuslim24', 2, false, NOW()),
-- Montreal community codes
('mtl-islam', 3, false, NOW()),
('quebec-muslim', 3, false, NOW()),
-- Calgary community codes
('calgary-masjid', 4, false, NOW()),
('yyc-connect', 4, false, NOW()),
-- Development codes (reusable for testing)
('dev123', 5, true, NOW()),
('test456', 5, true, NOW()),
('local789', 5, true, NOW()),
('welcome001', 5, true, NOW()),
('welcome002', 5, true, NOW()),
('debug-code', 5, true, NOW()),
('staging-test', 5, true, NOW())
ON CONFLICT (code) DO NOTHING;

-- Insert some sample users for development (these would normally be created via Supabase Auth)
-- Note: In production, these IDs would come from auth.users
DO $$
DECLARE
    test_user_1 UUID := '00000000-0000-0000-0000-000000000001';
    test_user_2 UUID := '00000000-0000-0000-0000-000000000002';
    test_user_3 UUID := '00000000-0000-0000-0000-000000000003';
BEGIN
    -- Only insert if not in production
    IF current_database() LIKE '%dev%' OR current_database() LIKE '%test%' OR current_database() LIKE '%local%' THEN
        
        INSERT INTO public.users (id, email, community_pool_id, is_active, role) VALUES
        (test_user_1, 'ahmed.test@example.com', 1, true, 'SEEKER'),
        (test_user_2, 'fatima.test@example.com', 1, true, 'SEEKER'),
        (test_user_3, 'omar.test@example.com', 2, true, 'SEEKER')
        ON CONFLICT (id) DO NOTHING;
        
        -- Insert sample profiles
        INSERT INTO public.profiles (
            user_id, first_name, last_name, age, gender, city, bio,
            willing_to_relocate, prayer_frequency, education_level, 
            has_children, wants_children,
            deen_rank, family_rank, career_rank, financial_stability_rank, lifestyle_rank,
            is_complete, completed_at
        ) VALUES
        (
            test_user_1, 'Ahmed', 'Khan', 28, 'MALE', 'Toronto',
            'Software engineer looking for a practicing Muslim partner.',
            'MAYBE', '5_TIMES', 'BACHELORS', false, true,
            1, 2, 3, 4, 5, true, NOW()
        ),
        (
            test_user_2, 'Fatima', 'Ali', 25, 'FEMALE', 'Mississauga',
            'Teacher passionate about Islamic education and family.',
            'NO', '5_TIMES', 'MASTERS', false, true,
            1, 2, 4, 3, 5, true, NOW()
        ),
        (
            test_user_3, 'Omar', 'Hassan', 30, 'MALE', 'Vancouver',
            'Doctor seeking a life partner who values both deen and dunya.',
            'YES', '5_TIMES', 'PHD', false, true,
            1, 3, 2, 4, 5, true, NOW()
        )
        ON CONFLICT (user_id) DO NOTHING;
        
        -- Insert sample partner preferences
        INSERT INTO public.partner_preferences (
            user_id, accept_cities, accept_relocate, accept_prayer, accept_education,
            accept_smoking, accept_has_children, accept_wants_children,
            age_min, age_max
        ) VALUES
        (
            test_user_1, 
            '["Toronto", "Mississauga", "Markham"]'::jsonb,
            '["NO", "MAYBE"]'::jsonb,
            '["5_TIMES", "4_TIMES"]'::jsonb,
            '["BACHELORS", "MASTERS", "PHD"]'::jsonb,
            '["NEVER"]'::jsonb,
            '[false]'::jsonb,
            '[true]'::jsonb,
            22, 32
        ),
        (
            test_user_2,
            '["Toronto", "Mississauga", "Brampton"]'::jsonb,
            '["NO"]'::jsonb,
            '["5_TIMES"]'::jsonb,
            '["BACHELORS", "MASTERS", "PHD"]'::jsonb,
            '["NEVER"]'::jsonb,
            '[false]'::jsonb,
            '[true]'::jsonb,
            25, 35
        ),
        (
            test_user_3,
            '["Vancouver", "Richmond", "Burnaby"]'::jsonb,
            '["YES", "MAYBE"]'::jsonb,
            '["5_TIMES", "4_TIMES"]'::jsonb,
            '["BACHELORS", "MASTERS", "PHD"]'::jsonb,
            '["NEVER", "RARELY"]'::jsonb,
            '[false]'::jsonb,
            '[true]'::jsonb,
            20, 28
        )
        ON CONFLICT (user_id) DO NOTHING;
        
        RAISE NOTICE 'Development seed data inserted successfully';
    ELSE
        RAISE NOTICE 'Skipping seed data insertion in production environment';
    END IF;
END $$;