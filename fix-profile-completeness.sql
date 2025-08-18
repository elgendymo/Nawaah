-- Fix profile completeness using camelCase column names (matching actual Supabase schema)
-- This addresses the "Seeker profile is incomplete" error

UPDATE public.profiles
SET
  "isComplete" = true,
  "completedAt" = COALESCE("completedAt", NOW()),
  "updatedAt" = NOW()
WHERE
  COALESCE("isComplete", false) = false
  AND "firstName" IS NOT NULL
  AND "lastName" IS NOT NULL
  AND age IS NOT NULL
  AND gender IS NOT NULL
  AND city IS NOT NULL
  AND "willingToRelocate" IS NOT NULL
  AND "prayerFrequency" IS NOT NULL
  AND "educationLevel" IS NOT NULL
  AND "smokingView" IS NOT NULL
  AND "hasChildren" IS NOT NULL
  AND "wantsChildren" IS NOT NULL
  AND "deenRank" IS NOT NULL
  AND "familyRank" IS NOT NULL
  AND "careerRank" IS NOT NULL
  AND "financialStabilityRank" IS NOT NULL
  AND "lifestyleRank" IS NOT NULL;

-- Check the specific user having the issue
SELECT
  "userId",
  "firstName",
  "lastName",
  "isComplete",
  age IS NOT NULL as has_age,
  gender IS NOT NULL as has_gender,
  city IS NOT NULL as has_city,
  "willingToRelocate" IS NOT NULL as has_willing_to_relocate,
  "prayerFrequency" IS NOT NULL as has_prayer_frequency,
  "educationLevel" IS NOT NULL as has_education_level,
  "smokingView" IS NOT NULL as has_smoking_view,
  "hasChildren" IS NOT NULL as has_has_children,
  "wantsChildren" IS NOT NULL as has_wants_children,
  "deenRank" IS NOT NULL as has_deen_rank,
  "familyRank" IS NOT NULL as has_family_rank,
  "careerRank" IS NOT NULL as has_career_rank,
  "financialStabilityRank" IS NOT NULL as has_financial_stability_rank,
  "lifestyleRank" IS NOT NULL as has_lifestyle_rank
FROM public.profiles
WHERE "userId" = 'd19b9ddf-5212-459c-9ec2-fb16e236c7d2';

-- Show summary of profiles that were updated
SELECT
  COUNT(*) as total_profiles_updated
FROM public.profiles
WHERE "isComplete" = true
  AND "updatedAt" >= NOW() - INTERVAL '1 minute';
