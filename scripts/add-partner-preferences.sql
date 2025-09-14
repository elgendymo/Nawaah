-- Insert partner preferences for test users

-- Fatima's preferences (looking for males)
INSERT OR REPLACE INTO partner_preferences (
    id, user_id, accept_cities, accept_relocate, accept_prayer, accept_education,
    accept_smoking, accept_has_children, accept_wants_children,
    age_min, age_max, importance_overrides, deal_breakers, created_at, updated_at
) VALUES (
    'pref-001', 'user-001', 
    '["Amsterdam", "Rotterdam", "Utrecht", "Den Haag"]',
    '["YES", "WITHIN_COUNTRY"]',
    '["FIVE_TIMES_DAILY", "REGULARLY"]',
    '["BACHELORS", "MASTERS", "PHD"]',
    '["NEVER"]',
    '["NO", "YES"]',
    '["YES"]',
    25, 35,
    '{"deen": 5, "family": 4}',
    '["smoking"]',
    datetime('now'), datetime('now')
);

-- Ahmed's preferences (looking for females)  
INSERT OR REPLACE INTO partner_preferences (
    id, user_id, accept_cities, accept_relocate, accept_prayer, accept_education,
    accept_smoking, accept_has_children, accept_wants_children,
    age_min, age_max, importance_overrides, deal_breakers, created_at, updated_at
) VALUES (
    'pref-002', 'user-002',
    '["Amsterdam", "Rotterdam"]',
    '["YES", "WITHIN_COUNTRY", "NO"]',
    '["FIVE_TIMES_DAILY", "REGULARLY"]',
    '["BACHELORS", "MASTERS"]',
    '["NEVER"]',
    '["NO"]',
    '["YES"]',
    22, 32,
    '{"deen": 5, "family": 4}',
    '["smoking"]',
    datetime('now'), datetime('now')
);

-- Omar's preferences (looking for females)
INSERT OR REPLACE INTO partner_preferences (
    id, user_id, accept_cities, accept_relocate, accept_prayer, accept_education,
    accept_smoking, accept_has_children, accept_wants_children,
    age_min, age_max, importance_overrides, deal_breakers, created_at, updated_at
) VALUES (
    'pref-003', 'user-003',
    '["Amsterdam", "Rotterdam", "Utrecht"]',
    '["YES", "WITHIN_COUNTRY", "NO"]', 
    '["FIVE_TIMES_DAILY", "REGULARLY", "SOMETIMES"]',
    '["BACHELORS", "MASTERS", "PHD", "HIGH_SCHOOL"]',
    '["NEVER"]',
    '["NO"]',
    '["YES"]',
    24, 33,
    '{"family": 5, "deen": 4}',
    '["smoking"]',
    datetime('now'), datetime('now')
);

SELECT 'Partner preferences added!' as message;
SELECT COUNT(*) as prefs_count FROM partner_preferences;