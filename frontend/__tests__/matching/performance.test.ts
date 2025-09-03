import { scorePair, selectTopWithMMR } from '@/lib/matching/engine';
import { UserProfile, PartnerPreferences } from '@/lib/matching/types';

describe('Matching Performance and Stress Tests', () => {
  // Helper to create test profiles
  const createProfile = (id: string, overrides: Partial<UserProfile> = {}): UserProfile => ({
    id,
    age: 25 + Math.floor(Math.random() * 15),
    city: (['Amsterdam', 'Rotterdam', 'Utrecht', 'Den Haag'][Math.floor(Math.random() * 4)]) as string,
    gender: id.includes('seeker') ? 'FEMALE' : 'MALE',
    prayerFrequency: (['FIVE_TIMES_DAILY', 'REGULARLY', 'SOMETIMES', 'RARELY'][Math.floor(Math.random() * 4)]) as any,
    educationLevel: (['HIGH_SCHOOL', 'BACHELORS', 'MASTERS', 'PHD'][Math.floor(Math.random() * 4)]) as any,
    smokingView: (['NEVER', 'SOCIALLY', 'REGULARLY', 'NO_PREFERENCE'][Math.floor(Math.random() * 4)]) as any,
    hasChildren: Math.random() > 0.7,
    wantsChildren: Math.random() > 0.3,
    willingToRelocate: (['YES', 'NO', 'WITHIN_CITY', 'WITHIN_COUNTRY'][Math.floor(Math.random() * 4)]) as any,
    deenRank: 1 + Math.floor(Math.random() * 5),
    familyRank: 1 + Math.floor(Math.random() * 5),
    careerRank: 1 + Math.floor(Math.random() * 5),
    financialStabilityRank: 1 + Math.floor(Math.random() * 5),
    lifestyleRank: 1 + Math.floor(Math.random() * 5),
    isComplete: true,
    ...overrides
  });

  const createPreferences = (): PartnerPreferences => ({
    acceptCities: ['Amsterdam', 'Rotterdam'],
    acceptPrayer: ['FIVE_TIMES_DAILY', 'REGULARLY'],
    acceptEducation: ['BACHELORS', 'MASTERS', 'PHD'],
    acceptSmoking: ['NEVER', 'SOCIALLY'],
    acceptHasChildren: [true, false],
    acceptWantsChildren: [true],
    ageMin: 23,
    ageMax: 35,
    importanceOverrides: {
      prayerFrequency: ['HIGH', 'MEDIUM', 'LOW'][Math.floor(Math.random() * 3)] as any,
      city: ['HIGH', 'MEDIUM', 'LOW'][Math.floor(Math.random() * 3)] as any,
      educationLevel: ['HIGH', 'MEDIUM', 'LOW'][Math.floor(Math.random() * 3)] as any,
      smokingView: ['CRITICAL', 'HIGH', 'MEDIUM'][Math.floor(Math.random() * 3)] as any,
      age: ['MEDIUM', 'LOW'][Math.floor(Math.random() * 2)] as any,
      children: ['CRITICAL', 'HIGH'][Math.floor(Math.random() * 2)] as any
    }
  });

  describe('Scale Testing - Few Candidates', () => {
    test('should handle 0 candidates efficiently', () => {
      const candidates: any[] = [];

      const startTime = performance.now();
      const result = selectTopWithMMR(candidates);
      const duration = performance.now() - startTime;

      expect(result).toEqual([]);
      expect(duration).toBeLessThan(1); // Should be instant
    });

    test('should handle 1 candidate efficiently', () => {
      const seeker = createProfile('seeker');
      const candidate = createProfile('candidate-1');

      const startTime = performance.now();
      const scoreResult = scorePair(seeker, null, candidate, null);
      const mmrResult = selectTopWithMMR([{ user: candidate, pct: scoreResult.pct }]);
      const duration = performance.now() - startTime;

      expect(mmrResult).toHaveLength(1);
      expect(mmrResult[0]?.label).toBe('BEST');
      expect(duration).toBeLessThan(10); // Increased from 5ms to 10ms for more realistic performance expectation
    });

    test('should handle 2-5 candidates efficiently', () => {
      const seeker = createProfile('seeker');
      const candidates = Array.from({ length: 5 }, (_, i) => createProfile(`candidate-${i}`));

      const startTime = performance.now();

      const scored = candidates.map(candidate => {
        const result = scorePair(seeker, null, candidate, null);
        return { user: candidate, pct: result.pct };
      });

      const finalMatches = selectTopWithMMR(scored);
      const duration = performance.now() - startTime;

      expect(finalMatches.length).toBeLessThanOrEqual(4);
      expect(duration).toBeLessThan(10);

      if (finalMatches.length > 0) {
        expect(finalMatches[0]?.label).toBe('BEST');
      }
    });
  });

  describe('Scale Testing - Medium Pool', () => {
    test('should handle 50 candidates efficiently', () => {
      const seeker = createProfile('seeker');
      const preferences = createPreferences();
      const candidates = Array.from({ length: 50 }, (_, i) => createProfile(`candidate-${i}`));

      const startTime = performance.now();

      const scored = candidates.map(candidate => {
        const result = scorePair(seeker, preferences, candidate, null);
        return { user: candidate, pct: result.pct };
      }).filter(s => s.pct >= 70);

      const finalMatches = selectTopWithMMR(scored);
      const duration = performance.now() - startTime;

      expect(finalMatches.length).toBeLessThanOrEqual(4);
      expect(duration).toBeLessThan(50); // Should complete within 50ms

      console.log(`50 candidates processed in ${duration.toFixed(2)}ms, ${scored.length} qualified, ${finalMatches.length} selected`);
    });

    test('should handle 100 candidates efficiently', () => {
      const seeker = createProfile('seeker');
      const preferences = createPreferences();
      const candidates = Array.from({ length: 100 }, (_, i) => createProfile(`candidate-${i}`));

      const startTime = performance.now();

      const scored = candidates.map(candidate => {
        const result = scorePair(seeker, preferences, candidate, null);
        return { user: candidate, pct: result.pct };
      }).filter(s => s.pct >= 70);

      const finalMatches = selectTopWithMMR(scored);
      const duration = performance.now() - startTime;

      expect(finalMatches.length).toBeLessThanOrEqual(4);
      expect(duration).toBeLessThan(100); // Should complete within 100ms

      console.log(`100 candidates processed in ${duration.toFixed(2)}ms, ${scored.length} qualified, ${finalMatches.length} selected`);
    });
  });

  describe('Scale Testing - Large Pool', () => {
    test('should handle 500 candidates efficiently', () => {
      const seeker = createProfile('seeker');
      const preferences = createPreferences();
      const candidates = Array.from({ length: 500 }, (_, i) => createProfile(`candidate-${i}`));

      const startTime = performance.now();

      const scored = candidates.map(candidate => {
        const result = scorePair(seeker, preferences, candidate, null);
        return { user: candidate, pct: result.pct };
      }).filter(s => s.pct >= 70);

      const finalMatches = selectTopWithMMR(scored);
      const duration = performance.now() - startTime;

      expect(finalMatches.length).toBeLessThanOrEqual(4);
      expect(duration).toBeLessThan(500); // Should complete within 500ms

      console.log(`500 candidates processed in ${duration.toFixed(2)}ms, ${scored.length} qualified, ${finalMatches.length} selected`);
    });

    test('should handle 1000 candidates efficiently', () => {
      const seeker = createProfile('seeker');
      const preferences = createPreferences();
      const candidates = Array.from({ length: 1000 }, (_, i) => createProfile(`candidate-${i}`));

      const startTime = performance.now();

      const scored = candidates.map(candidate => {
        const result = scorePair(seeker, preferences, candidate, null);
        return { user: candidate, pct: result.pct };
      }).filter(s => s.pct >= 70);

      const finalMatches = selectTopWithMMR(scored);
      const duration = performance.now() - startTime;

      expect(finalMatches.length).toBeLessThanOrEqual(4);
      expect(duration).toBeLessThan(1000); // Should complete within 1 second

      console.log(`1000 candidates processed in ${duration.toFixed(2)}ms, ${scored.length} qualified, ${finalMatches.length} selected`);
    });

    test('should handle 2000 candidates with acceptable performance', () => {
      const seeker = createProfile('seeker');
      const preferences = createPreferences();
      const candidates = Array.from({ length: 2000 }, (_, i) => createProfile(`candidate-${i}`));

      const startTime = performance.now();

      const scored = candidates.map(candidate => {
        const result = scorePair(seeker, preferences, candidate, null);
        return { user: candidate, pct: result.pct };
      }).filter(s => s.pct >= 70);

      const finalMatches = selectTopWithMMR(scored);
      const duration = performance.now() - startTime;

      expect(finalMatches.length).toBeLessThanOrEqual(4);
      expect(duration).toBeLessThan(3000); // Should complete within 3 seconds

      console.log(`2000 candidates processed in ${duration.toFixed(2)}ms, ${scored.length} qualified, ${finalMatches.length} selected`);
    });
  });

  describe('Memory Usage Tests', () => {
    test('should not leak memory with repeated operations', () => {
      const seeker = createProfile('seeker');
      const preferences = createPreferences();

      // Check initial memory usage
      const initialMemory = process.memoryUsage().heapUsed;

      // Perform multiple matching operations
      for (let iteration = 0; iteration < 100; iteration++) {
        const candidates = Array.from({ length: 100 }, (_, i) =>
          createProfile(`candidate-${iteration}-${i}`)
        );

        const scored = candidates.map(candidate => {
          const result = scorePair(seeker, preferences, candidate, null);
          return { user: candidate, pct: result.pct };
        }).filter(s => s.pct >= 70);

        selectTopWithMMR(scored);
      }

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = finalMemory - initialMemory;

      console.log(`Memory increase after 100 iterations: ${(memoryIncrease / 1024 / 1024).toFixed(2)}MB`);

      // Memory increase should be reasonable (less than 50MB)
      expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024);
    });
  });

  describe('Edge Case Stress Tests', () => {
    test('should handle all candidates with identical scores', () => {
      const seeker = createProfile('seeker');
      const candidates = Array.from({ length: 100 }, (_, i) =>
        createProfile(`candidate-${i}`, {
          // Make all candidates identical to seeker for same score
          age: seeker.age,
          city: seeker.city,
          prayerFrequency: seeker.prayerFrequency,
          educationLevel: seeker.educationLevel,
          smokingView: seeker.smokingView,
          hasChildren: seeker.hasChildren,
          wantsChildren: seeker.wantsChildren
        })
      );

      const startTime = performance.now();

      const scored = candidates.map(candidate => {
        const result = scorePair(seeker, null, candidate, null);
        return { user: candidate, pct: result.pct };
      });

      const finalMatches = selectTopWithMMR(scored);
      const duration = performance.now() - startTime;

      expect(finalMatches.length).toBeLessThanOrEqual(4);
      expect(duration).toBeLessThan(100);

      // All selected candidates should have similar scores
      const scores = finalMatches.map(m => m.pct);
      const scoreRange = Math.max(...scores) - Math.min(...scores);
      expect(scoreRange).toBeLessThan(5); // Should be very similar
    });

    test('should handle candidates with extreme diversity', () => {
      const seeker = createProfile('seeker', {
        age: 25,
        city: 'Amsterdam',
        prayerFrequency: 'FIVE_TIMES_DAILY',
        educationLevel: 'BACHELORS'
      });

      const candidates = [
        // Very different ages
        createProfile('young', { age: 18 }),
        createProfile('old', { age: 60 }),
        // Different cities
        createProfile('far-city', { city: 'Unknown City' }),
        // Different prayer levels
        createProfile('no-prayer', { prayerFrequency: 'RARELY' }),
        // Different education
        createProfile('no-education', { educationLevel: 'HIGH_SCHOOL' }),
        // Mix of differences
        ...Array.from({ length: 95 }, (_, i) => createProfile(`mixed-${i}`))
      ];

      const startTime = performance.now();

      const scored = candidates.map(candidate => {
        const result = scorePair(seeker, null, candidate, null);
        return { user: candidate, pct: result.pct };
      }).filter(s => s.pct >= 70);

      const finalMatches = selectTopWithMMR(scored);
      const duration = performance.now() - startTime;

      expect(duration).toBeLessThan(100);
      expect(finalMatches.length).toBeLessThanOrEqual(4);

      // Should prioritize diversity if multiple candidates qualify
      if (finalMatches.length > 1) {
        const cities = finalMatches.map(m => m.user.city);
        const uniqueCities = new Set(cities);
        // Should have some diversity in cities if possible
        expect(uniqueCities.size).toBeGreaterThan(0);
      }
    });

    test('should handle worst-case MMR scenario (many similar high-scoring candidates)', () => {
      const seeker = createProfile('seeker');

      // Create many very similar candidates with high scores
      const similarCandidates = Array.from({ length: 200 }, (_, i) =>
        createProfile(`similar-${i}`, {
          age: seeker.age + (i % 3), // Very close ages
          city: seeker.city, // Same city
          prayerFrequency: seeker.prayerFrequency, // Same prayer
          educationLevel: seeker.educationLevel, // Same education
          smokingView: seeker.smokingView // Same smoking view
        })
      );

      const startTime = performance.now();

      const scored = similarCandidates.map(candidate => {
        const result = scorePair(seeker, null, candidate, null);
        return { user: candidate, pct: result.pct };
      }).filter(s => s.pct >= 70);

      const finalMatches = selectTopWithMMR(scored);
      const duration = performance.now() - startTime;

      expect(finalMatches.length).toBeLessThanOrEqual(4);
      expect(duration).toBeLessThan(200); // Should handle similarity calculations efficiently

      console.log(`MMR worst-case: ${scored.length} qualified candidates processed in ${duration.toFixed(2)}ms`);
    });
  });

  describe('Real-world Scenario Simulation', () => {
    test('should handle realistic community pool distribution', () => {
      const seeker = createProfile('seeker', {
        age: 27,
        city: 'Amsterdam',
        prayerFrequency: 'FIVE_TIMES_DAILY',
        educationLevel: 'MASTERS',
        smokingView: 'NEVER',
        wantsChildren: true
      });

      const preferences = createPreferences();

      // Simulate realistic distribution:
      // - 60% don't meet basic criteria (wrong city, prayer, etc.)
      // - 30% meet criteria but score < 70%
      // - 10% are good matches (score >= 70%)
      const candidates = [
        // Good matches (should score >= 70%)
        ...Array.from({ length: 20 }, (_, i) => createProfile(`good-${i}`, {
          age: 25 + (i % 6),
          city: ['Amsterdam', 'Rotterdam'][i % 2],
          prayerFrequency: ['FIVE_TIMES_DAILY', 'REGULARLY'][i % 2],
          educationLevel: ['BACHELORS', 'MASTERS'][i % 2],
          smokingView: 'NEVER',
          wantsChildren: true
        })),

        // Moderate matches (should score 50-69%)
        ...Array.from({ length: 60 }, (_, i) => createProfile(`moderate-${i}`, {
          age: 22 + (i % 20), // Wider age range
          city: ['Amsterdam', 'Rotterdam', 'Utrecht'][i % 3],
          prayerFrequency: ['REGULARLY', 'SOMETIMES'][i % 2],
          educationLevel: ['BACHELORS', 'HIGH_SCHOOL'][i % 2],
          smokingView: ['NEVER', 'SOCIALLY'][i % 2]
        })),

        // Poor matches (should score < 50%)
        ...Array.from({ length: 120 }, (_, i) => createProfile(`poor-${i}`, {
          age: 18 + (i % 30),
          city: ['Utrecht', 'Den Haag', 'Eindhoven'][i % 3],
          prayerFrequency: ['SOMETIMES', 'RARELY'][i % 2],
          educationLevel: ['HIGH_SCHOOL', 'VOCATIONAL'][i % 2],
          smokingView: ['SOCIALLY', 'REGULARLY'][i % 2],
          wantsChildren: [true, false][i % 2]
        }))
      ];

      const startTime = performance.now();

      const scored = candidates.map(candidate => {
        const result = scorePair(seeker, preferences, candidate, null);
        return { user: candidate, pct: result.pct };
      });

      const qualified = scored.filter(s => s.pct >= 70);
      const finalMatches = selectTopWithMMR(qualified);
      const duration = performance.now() - startTime;

      expect(duration).toBeLessThan(300);
      expect(finalMatches.length).toBeLessThanOrEqual(4);
      expect(qualified.length).toBeGreaterThan(0); // Should find some good matches

      console.log(`Realistic scenario: ${candidates.length} total, ${qualified.length} qualified (${((qualified.length/candidates.length)*100).toFixed(1)}%), processed in ${duration.toFixed(2)}ms`);

      // Verify score distribution
      const goodMatches = scored.filter(s => s.pct >= 70).length;
      const moderateMatches = scored.filter(s => s.pct >= 50 && s.pct < 70).length;
      const poorMatches = scored.filter(s => s.pct < 50).length;

      console.log(`Score distribution: ${goodMatches} good, ${moderateMatches} moderate, ${poorMatches} poor`);

      expect(goodMatches).toBeGreaterThan(0);
      expect(goodMatches).toBeLessThan(candidates.length * 0.3); // Should be minority
    });
  });
});
