-- Verify that partner_preferences table exists and fix profile completeness
-- This script tests both issues mentioned in the error logs

-- 1. Test if partner_preferences table exists
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name = 'partner_preferences';

-- 2. Check current profiles and their completion status
SELECT
    u.id as user_id,
    u.email,
    p.first_name,
    p.last_name,
    p.is_complete,
    p.completed_at,
    CASE
        WHEN p.first_name IS NOT NULL
         AND p.last_name IS NOT NULL
         AND p.age IS NOT NULL
         AND p.gender IS NOT NULL
         AND p.city IS NOT NULL
         AND p.willing_to_relocate IS NOT NULL
         AND p.prayer_frequency IS NOT NULL
         AND p.education_level IS NOT NULL
         AND p.smoking_view IS NOT NULL
         AND p.has_children IS NOT NULL
         AND p.wants_children IS NOT NULL
         AND p.deen_rank IS NOT NULL
         AND p.family_rank IS NOT NULL
         AND p.career_rank IS NOT NULL
         AND p.financial_stability_rank IS NOT NULL
         AND p.lifestyle_rank IS NOT NULL
        THEN true
        ELSE false
    END as should_be_complete
FROM users u
LEFT JOIN profiles p ON u.id = p.user_id
WHERE u.is_active = true
ORDER BY u.created_at DESC
LIMIT 10;

-- 3. Update profiles that have all required fields but aren't marked as complete
UPDATE profiles
SET is_complete = true,
    completed_at = CURRENT_TIMESTAMP,
    updated_at = CURRENT_TIMESTAMP
WHERE is_complete = false
  AND first_name IS NOT NULL
  AND last_name IS NOT NULL
  AND age IS NOT NULL
  AND gender IS NOT NULL
  AND city IS NOT NULL
  AND willing_to_relocate IS NOT NULL
  AND prayer_frequency IS NOT NULL
  AND education_level IS NOT NULL
  AND smoking_view IS NOT NULL
  AND has_children IS NOT NULL
  AND wants_children IS NOT NULL
  AND deen_rank IS NOT NULL
  AND family_rank IS NOT NULL
  AND career_rank IS NOT NULL
  AND financial_stability_rank IS NOT NULL
  AND lifestyle_rank IS NOT NULL;

-- 4. Check how many profiles were updated
SELECT COUNT(*) as profiles_marked_complete
FROM profiles
WHERE is_complete = true;
