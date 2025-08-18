import { buildCSPQuery, parsePartnerPreferences, passesConstraints } from '@/lib/matching/csp';
import { CSPFilters, UserProfile, PartnerPreferences } from '@/lib/matching/types';

describe('CSP Filtering System', () => {
  describe('SQL Query Generation', () => {
    test('should generate valid SQL with proper parameter placeholders', () => {
      const filters: CSPFilters = {
        seekerId: 'seeker-123',
        matchRound: 5,
        communityPoolId: 'pool-456'
      };

      const query = buildCSPQuery(filters);

      expect(query).toContain('$1'); // seekerId parameter
      expect(query).toContain('$2'); // matchRound parameter
      expect(query).toContain('s_u.id = $1');
      expect(query).toContain('m.match_round = $2');
      expect(query).toContain('LEFT JOIN partner_preferences');
      expect(query).toContain('json_each');
      expect(query).toContain('LIMIT 300');
    });

    test('should include all required filters in query', () => {
      const filters: CSPFilters = {
        seekerId: 'seeker-123',
        matchRound: 1,
        communityPoolId: 'pool-456'
      };

      const query = buildCSPQuery(filters);

      // Check for essential filters
      expect(query).toContain('((s_p.gender = \'MALE\' AND c_p.gender = \'FEMALE\') OR (s_p.gender = \'FEMALE\' AND c_p.gender = \'MALE\'))');
      expect(query).toContain('s_u.is_active = true');
      expect(query).toContain('c_u.is_active = true');
      expect(query).toContain('s_p.is_complete = true');
      expect(query).toContain('c_p.is_complete = true');
      expect(query).toContain('c_u.id != s_u.id');
      expect(query).toContain('NOT EXISTS');
    });
  });

  describe('Partner Preferences Parsing', () => {
    test('should parse valid JSON preferences correctly', () => {
      const rawPrefs = {
        accept_cities: '["Amsterdam", "Rotterdam"]',
        accept_prayer: '["FIVE_TIMES_DAILY", "REGULARLY"]',
        accept_has_children: '[true, false]',
        accept_wants_children: '[true]',
        age_min: 25,
        age_max: 35,
        importance_overrides: '{"prayerFrequency": "HIGH", "city": "MEDIUM"}',
        deal_breakers: '{"smokingView": true}'
      };

      const parsed = parsePartnerPreferences(rawPrefs);

      expect(parsed).not.toBeNull();
      expect(parsed?.acceptCities).toEqual(['Amsterdam', 'Rotterdam']);
      expect(parsed?.acceptPrayer).toEqual(['FIVE_TIMES_DAILY', 'REGULARLY']);
      expect(parsed?.acceptHasChildren).toEqual([true, false]);
      expect(parsed?.acceptWantsChildren).toEqual([true]);
      expect(parsed?.ageMin).toBe(25);
      expect(parsed?.ageMax).toBe(35);
      expect(parsed?.importanceOverrides).toEqual({
        prayerFrequency: 'HIGH',
        city: 'MEDIUM'
      });
      expect(parsed?.dealBreakers).toEqual({ smokingView: true });
    });

    test('should handle null/undefined preferences', () => {
      expect(parsePartnerPreferences(null)).toBeNull();
      expect(parsePartnerPreferences(undefined)).toBeNull();
    });

    test('should handle empty preferences object', () => {
      const parsed = parsePartnerPreferences({});
      expect(parsed).not.toBeNull();
      expect(parsed?.acceptCities).toBeUndefined();
      expect(parsed?.ageMin).toBeUndefined();
    });

    test('should handle malformed JSON gracefully', () => {
      // Mock console.error to suppress expected error output during test
      const originalConsoleError = console.error;
      console.error = jest.fn();

      const rawPrefs = {
        accept_cities: '["Amsterdam", "Rotterdam"', // Missing closing bracket
        accept_prayer: 'invalid-json'
      };

      const parsed = parsePartnerPreferences(rawPrefs);
      expect(parsed).toBeNull();

      // Restore console.error
      console.error = originalConsoleError;
    });

    test('should handle null JSON fields', () => {
      const rawPrefs = {
        accept_cities: null,
        accept_prayer: '["FIVE_TIMES_DAILY"]',
        age_min: 25,
        age_max: null
      };

      const parsed = parsePartnerPreferences(rawPrefs);
      expect(parsed).not.toBeNull();
      expect(parsed?.acceptCities).toBeUndefined();
      expect(parsed?.acceptPrayer).toEqual(['FIVE_TIMES_DAILY']);
      expect(parsed?.ageMin).toBe(25);
      expect(parsed?.ageMax).toBeNull(); // Should be null, not undefined
    });
  });

  describe('Deal-breaker Constraints', () => {
    const createTestCandidate = (overrides: Partial<UserProfile> = {}): UserProfile => ({
      id: 'candidate-1',
      age: 28,
      city: 'Amsterdam',
      gender: 'MALE',
      prayerFrequency: 'FIVE_TIMES_DAILY',
      educationLevel: 'BACHELORS',
      smokingView: 'NEVER',
      hasChildren: false,
      wantsChildren: true,
      willingToRelocate: 'WITHIN_CITY',
      deenRank: 4,
      familyRank: 5,
      careerRank: 3,
      financialStabilityRank: 3,
      lifestyleRank: 4,
      isComplete: true,
      ...overrides
    });

    test('should pass when no deal-breakers are set', () => {
      const candidate = createTestCandidate();
      const prefs: PartnerPreferences = {
        acceptPrayer: ['REGULARLY'],
        // No deal-breakers set
      };

      expect(passesConstraints(candidate, prefs)).toBe(true);
    });

    test('should pass when no preferences are provided', () => {
      const candidate = createTestCandidate();
      expect(passesConstraints(candidate, null)).toBe(true);
    });

    test('should fail prayer frequency deal-breaker', () => {
      const candidate = createTestCandidate({ prayerFrequency: 'RARELY' });
      const prefs: PartnerPreferences = {
        acceptPrayer: ['FIVE_TIMES_DAILY', 'REGULARLY'],
        dealBreakers: { prayerFrequency: true }
      };

      expect(passesConstraints(candidate, prefs)).toBe(false);
    });

    test('should pass prayer frequency when acceptable', () => {
      const candidate = createTestCandidate({ prayerFrequency: 'REGULARLY' });
      const prefs: PartnerPreferences = {
        acceptPrayer: ['FIVE_TIMES_DAILY', 'REGULARLY'],
        dealBreakers: { prayerFrequency: true }
      };

      expect(passesConstraints(candidate, prefs)).toBe(true);
    });

    test('should fail children deal-breaker', () => {
      const candidate = createTestCandidate({ wantsChildren: false });
      const prefs: PartnerPreferences = {
        acceptWantsChildren: [true],
        dealBreakers: { children: true }
      };

      expect(passesConstraints(candidate, prefs)).toBe(false);
    });

    test('should pass children preference when acceptable', () => {
      const candidate = createTestCandidate({ wantsChildren: true });
      const prefs: PartnerPreferences = {
        acceptWantsChildren: [true],
        dealBreakers: { children: true }
      };

      expect(passesConstraints(candidate, prefs)).toBe(true);
    });

    test('should fail smoking deal-breaker', () => {
      const candidate = createTestCandidate({ smokingView: 'REGULARLY' });
      const prefs: PartnerPreferences = {
        acceptSmoking: ['NEVER'],
        dealBreakers: { smokingView: true }
      };

      expect(passesConstraints(candidate, prefs)).toBe(false);
    });

    test('should fail education deal-breaker', () => {
      const candidate = createTestCandidate({ educationLevel: 'HIGH_SCHOOL' });
      const prefs: PartnerPreferences = {
        acceptEducation: ['BACHELORS', 'MASTERS'],
        dealBreakers: { educationLevel: true }
      };

      expect(passesConstraints(candidate, prefs)).toBe(false);
    });

    test('should fail city deal-breaker', () => {
      const candidate = createTestCandidate({ city: 'Utrecht' });
      const prefs: PartnerPreferences = {
        acceptCities: ['Amsterdam', 'Rotterdam'],
        dealBreakers: { city: true }
      };

      expect(passesConstraints(candidate, prefs)).toBe(false);
    });

    test('should handle multiple deal-breakers', () => {
      const candidate = createTestCandidate({
        smokingView: 'REGULARLY',
        wantsChildren: false
      });
      const prefs: PartnerPreferences = {
        acceptSmoking: ['NEVER'],
        acceptWantsChildren: [true],
        dealBreakers: {
          smokingView: true,
          children: true
        }
      };

      expect(passesConstraints(candidate, prefs)).toBe(false);
    });

    test('should pass when deal-breaker is set but acceptList is not provided', () => {
      const candidate = createTestCandidate({ smokingView: 'REGULARLY' });
      const prefs: PartnerPreferences = {
        // No acceptSmoking list provided
        dealBreakers: { smokingView: true }
      };

      expect(passesConstraints(candidate, prefs)).toBe(true);
    });

    test('should pass when deal-breaker is set but acceptList is empty', () => {
      const candidate = createTestCandidate({ smokingView: 'REGULARLY' });
      const prefs: PartnerPreferences = {
        acceptSmoking: [], // Empty list
        dealBreakers: { smokingView: true }
      };

      expect(passesConstraints(candidate, prefs)).toBe(true);
    });

    test('should pass when preferences exist but no deal-breakers are enabled', () => {
      const candidate = createTestCandidate({ smokingView: 'REGULARLY' });
      const prefs: PartnerPreferences = {
        acceptSmoking: ['NEVER'], // Would normally fail
        dealBreakers: { smokingView: false } // But deal-breaker is disabled
      };

      expect(passesConstraints(candidate, prefs)).toBe(true);
    });
  });

  describe('Edge Cases and Performance', () => {
    const createTestCandidate = (overrides: Partial<UserProfile> = {}): UserProfile => ({
      id: 'candidate-1',
      age: 28,
      city: 'Amsterdam',
      gender: 'MALE',
      prayerFrequency: 'FIVE_TIMES_DAILY',
      educationLevel: 'BACHELORS',
      smokingView: 'NEVER',
      hasChildren: false,
      wantsChildren: true,
      willingToRelocate: 'WITHIN_CITY',
      deenRank: 4,
      familyRank: 5,
      careerRank: 3,
      financialStabilityRank: 3,
      lifestyleRank: 4,
      isComplete: true,
      ...overrides
    });

    test('should handle extremely long accept lists', () => {
      const longCityList = Array.from({ length: 1000 }, (_, i) => `City${i}`);
      const prefs: PartnerPreferences = {
        acceptCities: longCityList,
        dealBreakers: { city: true }
      };
      const candidate = createTestCandidate({ city: 'City500' });

      const startTime = Date.now();
      const result = passesConstraints(candidate, prefs);
      const duration = Date.now() - startTime;

      expect(result).toBe(true);
      expect(duration).toBeLessThan(100); // Should be fast
    });

    test('should handle empty accept lists', () => {
      const prefs: PartnerPreferences = {
        acceptCities: [],
        dealBreakers: { city: true }
      };
      const candidate = createTestCandidate({ city: 'Amsterdam' });

      // With the new lenient business logic, empty accept lists allow matches
      expect(passesConstraints(candidate, prefs)).toBe(true);
    });

    test('should handle boolean array constraints properly', () => {
      const candidate1 = createTestCandidate({ hasChildren: true });
      const candidate2 = createTestCandidate({ hasChildren: false });

      const prefs: PartnerPreferences = {
        acceptHasChildren: [false], // Only accept candidates without children
        dealBreakers: { children: true }
      };

      expect(passesConstraints(candidate1, prefs)).toBe(false);
      expect(passesConstraints(candidate2, prefs)).toBe(true);
    });
  });

  describe('SQL Injection Prevention', () => {
    test('should use parameterized queries', () => {
      const maliciousFilters: CSPFilters = {
        seekerId: "'; DROP TABLE users; --",
        matchRound: 1,
        communityPoolId: 'pool-123'
      };

      const query = buildCSPQuery(maliciousFilters);

      // Should use parameters, not string concatenation
      expect(query).toContain('$1');
      expect(query).toContain('$2');
      expect(query).not.toContain(maliciousFilters.seekerId);
      expect(query).not.toContain('DROP TABLE');
    });
  });
});
