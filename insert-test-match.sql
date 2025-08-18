-- Manual SQL to insert a test match for UI verification
-- This will create a match between Israa (female) and Beso (male) so you can see how it looks in the UI

INSERT INTO matches (
    id,
    seeker_id,
    candidate_id,
    score,
    match_round,
    triggered_by,
    created_at,
    updated_at
) VALUES (
    gen_random_uuid(),
    '1737d99a-b654-4a3e-941f-0d5f2844b9f0', -- Israa (female seeker)
    'c94073cf-c4de-46fb-8f1e-a78a7a746782', -- Beso (male candidate)
    85,                                        -- 85% match score
    extract(epoch from now())::bigint,         -- Current timestamp as match round
    'manual_ui_test',                          -- Triggered by manual UI test
    now(),                                     -- Created at
    now()                                      -- Updated at
)
ON CONFLICT (seeker_id, candidate_id) DO UPDATE SET
    score = EXCLUDED.score,
    match_round = EXCLUDED.match_round,
    triggered_by = EXCLUDED.triggered_by,
    updated_at = now();

-- Verify the match was inserted
SELECT
    m.id,
    m.score,
    s.firstname as seeker_name,
    s.gender as seeker_gender,
    c.firstname as candidate_name,
    c.gender as candidate_gender,
    m.created_at
FROM matches m
JOIN profiles s ON m.seeker_id = s.user_id
JOIN profiles c ON m.candidate_id = c.user_id
WHERE m.seeker_id = '1737d99a-b654-4a3e-941f-0d5f2844b9f0'
ORDER BY m.created_at DESC
LIMIT 5;
