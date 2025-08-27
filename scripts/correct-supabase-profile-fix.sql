-- Correct SQL syntax for Supabase database
-- Updated to use snake_case column names

-- First, let's check what profiles need to be marked as complete
SELECT
    user_id,
    first_name,
    last_name,
    age,
    gender,
    city,
    is_complete,
    completed_at,
    CASE
        WHEN first_name IS NOT NULL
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
         AND lifestyle_rank IS NOT NULL
        THEN true
        ELSE false
    END as should_be_complete
FROM profiles
WHERE is_complete = false
ORDER BY created_at DESC
LIMIT 10;

-- Update profiles that have all required fields but aren't marked as complete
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

-- Verify the results
SELECT COUNT(*) as profiles_marked_complete
FROM profiles
WHERE is_complete = true;
