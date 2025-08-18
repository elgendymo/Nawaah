-- Correct SQL syntax for Supabase database
-- This fixes the column name issue: use "isComplete" instead of "is_complete"

-- First, let's check what profiles need to be marked as complete
SELECT
    "userId",
    "firstName",
    "lastName",
    age,
    gender,
    city,
    "isComplete",
    "completedAt",
    CASE
        WHEN "firstName" IS NOT NULL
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
         AND "lifestyleRank" IS NOT NULL
        THEN true
        ELSE false
    END as should_be_complete
FROM profiles
WHERE "isComplete" = false
ORDER BY "createdAt" DESC
LIMIT 10;

-- Update profiles that have all required fields but aren't marked as complete
UPDATE profiles
SET "isComplete" = true,
    "completedAt" = CURRENT_TIMESTAMP,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "isComplete" = false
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

-- Verify the results
SELECT COUNT(*) as profiles_marked_complete
FROM profiles
WHERE "isComplete" = true;
