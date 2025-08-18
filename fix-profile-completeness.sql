-- Fix profile completeness using snake_case column names
-- This addresses the "Seeker profile is incomplete" error

UPDATE public.profiles
SET
  is_complete = true,
  completed_at = COALESCE(completed_at, NOW()),
  updated_at = NOW()
WHERE
  COALESCE(is_complete, false) = false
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

-- Check the specific user having the issue
SELECT
  user_id,
  first_name,
  last_name,
  is_complete,
  age IS NOT NULL as has_age,
  gender IS NOT NULL as has_gender,
  city IS NOT NULL as has_city,
  willing_to_relocate IS NOT NULL as has_willing_to_relocate,
  prayer_frequency IS NOT NULL as has_prayer_frequency,
  education_level IS NOT NULL as has_education_level,
  smoking_view IS NOT NULL as has_smoking_view,
  has_children IS NOT NULL as has_has_children,
  wants_children IS NOT NULL as has_wants_children,
  deen_rank IS NOT NULL as has_deen_rank,
  family_rank IS NOT NULL as has_family_rank,
  career_rank IS NOT NULL as has_career_rank,
  financial_stability_rank IS NOT NULL as has_financial_stability_rank,
  lifestyle_rank IS NOT NULL as has_lifestyle_rank
FROM public.profiles
WHERE user_id = 'd19b9ddf-5212-459c-9ec2-fb16e236c7d2';

-- Show summary of profiles that were updated
SELECT
  COUNT(*) as total_profiles_updated
FROM public.profiles
WHERE is_complete = true
  AND updated_at >= NOW() - INTERVAL '1 minute';
