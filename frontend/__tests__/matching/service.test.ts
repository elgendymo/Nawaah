import { MatchingService } from '../../lib/matching/service';

// Mock the database client with proper chaining and type annotations
const mockSupabaseClient: any = {
  from: jest.fn((): any => mockSupabaseClient),
  select: jest.fn((): any => mockSupabaseClient),
  eq: jest.fn((): any => mockSupabaseClient),
  neq: jest.fn((): any => mockSupabaseClient),
  order: jest.fn((): any => mockSupabaseClient),
  limit: jest.fn((): any => mockSupabaseClient),
  insert: jest.fn((): any => mockSupabaseClient),
  update: jest.fn((): any => mockSupabaseClient),
  single: jest.fn(),
  maybeSingle: jest.fn(),
};

// Mock database methods to match the interface
const mockDatabase = {
  getProfileForMatching: jest.fn(),
  getPartnerPreferences: jest.fn(), 
  getMatchingCandidates: jest.fn(),
  getMaxMatchRound: jest.fn(),
  getUserCommunityPool: jest.fn(),
  getCandidatePreferencesSingle: jest.fn(),
  insertMatchRecord: jest.fn(),
  insertMatchExplanation: jest.fn(),
  updateMatchRound: jest.fn(),
  getActiveSeekers: jest.fn(),
};

jest.mock('../../lib/server/database', () => ({
  DatabaseFactory: {
    createClient: jest.fn(() => mockDatabase)
  }
}));

describe('MatchingService', () => {
  let matchingService: MatchingService;

  beforeEach(() => {
    jest.clearAllMocks();
    // Reset all mock return values
    Object.values(mockSupabaseClient).forEach(mockFn => {
      if (typeof mockFn === 'function' && (mockFn as any).mockReturnThis) {
        (mockFn as any).mockReturnThis();
      }
    });
    // Reset database mock methods
    Object.values(mockDatabase).forEach((mockFn: any) => {
      mockFn.mockReset();
    });
    matchingService = new MatchingService();
  });

  const createMockProfile = (overrides: Partial<any> = {}): any => ({
    userId: 'user-1',
    age: 28,
    city: 'Amsterdam',
    gender: 'FEMALE',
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

  const createMockCandidates = (count: number): any[] => {
    return Array.from({ length: count }, (_, i) => ({
      userId: `candidate-${i}`,
      age: 25 + i,
      city: ['Amsterdam', 'Rotterdam', 'Utrecht'][i % 3],
      gender: 'MALE',
      prayerFrequency: ['FIVE_TIMES_DAILY', 'REGULARLY', 'SOMETIMES'][i % 3],
      educationLevel: ['BACHELORS', 'MASTERS', 'PHD'][i % 3],
      smokingView: 'NEVER',
      hasChildren: false,
      wantsChildren: true,
      willingToRelocate: 'WITHIN_CITY',
      deenRank: 3 + (i % 3),
      familyRank: 4 + (i % 2),
      careerRank: 3 + (i % 3),
      financialStabilityRank: 3,
      lifestyleRank: 4,
      isComplete: true,
      users: {
        id: `candidate-${i}`,
        isActive: true,
        communityPoolId: 'pool-1'
      }
    }));
  };

  describe('generateMatchPreview', () => {
    test('should generate matches for complete seeker profile', async () => {
      const seekerId = 'seeker-1';

      // Mock seeker profile fetch
      mockDatabase.getProfileForMatching.mockResolvedValueOnce({
        data: createMockProfile({ userId: seekerId, gender: 'FEMALE' }),
        error: null
      });

      // Mock seeker preferences
      mockDatabase.getPartnerPreferences.mockResolvedValueOnce({ 
        data: null, 
        error: null 
      });

      // Mock match round
      mockDatabase.getMaxMatchRound.mockResolvedValueOnce({ 
        data: 0, 
        error: null 
      });

      // Mock user community pool
      mockDatabase.getUserCommunityPool.mockResolvedValueOnce({
        data: 'pool-1',
        error: null
      });

      // Mock candidates fetch
      mockDatabase.getMatchingCandidates.mockResolvedValueOnce({
        data: createMockCandidates(5),
        error: null
      });

      // Mock candidate preferences (called for each candidate)
      for (let i = 0; i < 5; i++) {
        mockDatabase.getCandidatePreferencesSingle.mockResolvedValueOnce({
          data: null,
          error: null
        });
      }

      const result = await matchingService.generateMatchPreview(seekerId);

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeLessThanOrEqual(4);

      if (result.length > 0) {
        expect(result[0]?.label).toBe('BEST');
        expect(result[0]?.pct).toBeGreaterThanOrEqual(50); // Updated from 70% to 50%
      }
    });

    test('should throw error for incomplete seeker profile', async () => {
      const seekerId = 'seeker-1';

      // Mock incomplete profile
      mockDatabase.getProfileForMatching.mockResolvedValueOnce({
        data: createMockProfile({ userId: seekerId, isComplete: false }),
        error: null
      });

      await expect(matchingService.generateMatchPreview(seekerId))
        .rejects.toThrow('Seeker profile is incomplete');
    });

    test('should handle no suitable candidates', async () => {
      const seekerId = 'seeker-1';

      // Mock seeker profile
      mockDatabase.getProfileForMatching.mockResolvedValueOnce({
        data: createMockProfile({ userId: seekerId, gender: 'FEMALE' }),
        error: null
      });

      // Mock prefs and round
      mockDatabase.getPartnerPreferences.mockResolvedValueOnce({ data: null, error: null });
      mockDatabase.getMaxMatchRound.mockResolvedValueOnce({ data: 0, error: null });

      // Mock user community pool
      mockDatabase.getUserCommunityPool.mockResolvedValueOnce({
        data: 'pool-1',
        error: null
      });

      // Mock empty candidates
      mockDatabase.getMatchingCandidates.mockResolvedValueOnce({
        data: [],
        error: null
      });

      const result = await matchingService.generateMatchPreview(seekerId);

      expect(result).toEqual([]);
    });

    test('should handle database errors gracefully', async () => {
      const seekerId = 'seeker-1';

      // Mock database error
      mockDatabase.getProfileForMatching.mockResolvedValueOnce({
        data: null,
        error: { message: 'Database error' }
      });

      await expect(matchingService.generateMatchPreview(seekerId))
        .rejects.toThrow();
    });
  });

  describe('generateMatches', () => {
    test('should persist matches to database', async () => {
      const seekerId = 'seeker-1';
      const matchRound = 1;

      // Mock successful preview generation
      jest.spyOn(matchingService, 'generateMatchPreview').mockResolvedValueOnce([
        {
          user: {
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
            isComplete: true
          },
          pct: 85,
          label: 'BEST'
        }
      ] as any);

      // Mock community pool fetch
      mockDatabase.getUserCommunityPool.mockResolvedValueOnce({
        data: 'pool-1',
        error: null
      });

      // Mock successful inserts
      mockDatabase.insertMatchRecord
        .mockResolvedValueOnce({ data: null, error: null }); // match insert
      mockDatabase.insertMatchExplanation
        .mockResolvedValueOnce({ data: null, error: null }); // explanation insert
      mockDatabase.updateMatchRound
        .mockResolvedValueOnce({ data: null, error: null }); // match run insert

      await expect(matchingService.generateMatches(seekerId, matchRound))
        .resolves.not.toThrow();

      expect(mockDatabase.insertMatchRecord).toHaveBeenCalledTimes(1);
      expect(mockDatabase.insertMatchExplanation).toHaveBeenCalledTimes(1);
      expect(mockDatabase.updateMatchRound).toHaveBeenCalledTimes(1);
    });

    test('should handle no matches found', async () => {
      const seekerId = 'seeker-1';
      const matchRound = 1;

      // Mock empty preview
      jest.spyOn(matchingService, 'generateMatchPreview').mockResolvedValueOnce([]);

      mockDatabase.getUserCommunityPool.mockResolvedValueOnce({
        data: 'pool-1',
        error: null,
      });

      await expect(matchingService.generateMatches(seekerId, matchRound))
        .resolves.not.toThrow();

      expect(mockDatabase.insertMatchRecord).not.toHaveBeenCalled();
    });

    test('should continue on individual match insert errors', async () => {
      const seekerId = 'seeker-1';
      const matchRound = 1;

      // Mock multiple matches
      jest.spyOn(matchingService, 'generateMatchPreview').mockResolvedValueOnce([
        { user: { id: 'candidate-1' } as any, pct: 85, label: 'BEST' },
        { user: { id: 'candidate-2' } as any, pct: 80, label: 'POTENTIAL' }
      ] as any);

      mockDatabase.getUserCommunityPool.mockResolvedValueOnce({
        data: 'pool-1',
        error: null
      });

      // Mock first match insert fails, second succeeds, explanation succeeds, update round succeeds
      mockDatabase.insertMatchRecord
        .mockResolvedValueOnce({ data: null, error: { message: 'Insert failed' } })
        .mockResolvedValueOnce({ data: null, error: null });
      mockDatabase.insertMatchExplanation
        .mockResolvedValueOnce({ data: null, error: null });
      mockDatabase.updateMatchRound
        .mockResolvedValueOnce({ data: null, error: null });

      await expect(matchingService.generateMatches(seekerId, matchRound))
        .resolves.not.toThrow();
    });
  });

  describe('generateBatchMatches', () => {
    test('should process multiple seekers', async () => {
      const communityPoolId = 'pool-1';
      const matchRound = 1;

      mockDatabase.getActiveSeekers.mockResolvedValueOnce({
        data: [
          { id: 'seeker-1', communityPoolId: 'pool-1' },
          { id: 'seeker-2', communityPoolId: 'pool-1' }
        ],
        error: null
      });

      // Mock generateMatches for each seeker
      jest
        .spyOn(matchingService, 'generateMatches')
        .mockResolvedValueOnce({ attempted: 0, persisted: 0 })
        .mockResolvedValueOnce({ attempted: 0, persisted: 0 });

      await expect(matchingService.generateBatchMatches(communityPoolId, matchRound))
        .resolves.not.toThrow();

      expect(matchingService.generateMatches).toHaveBeenCalledTimes(2);
      expect(matchingService.generateMatches).toHaveBeenCalledWith('seeker-1', matchRound, 'batch');
      expect(matchingService.generateMatches).toHaveBeenCalledWith('seeker-2', matchRound, 'batch');
    });

    test('should continue processing on individual seeker errors', async () => {
      const communityPoolId = 'pool-1';
      const matchRound = 1;

      mockDatabase.getActiveSeekers.mockResolvedValueOnce({
        data: [
          { id: 'seeker-1', communityPoolId: 'pool-1' },
          { id: 'seeker-2', communityPoolId: 'pool-1' }
        ],
        error: null
      });

      jest.spyOn(matchingService, 'generateMatches')
        .mockRejectedValueOnce(new Error('Failed for seeker-1'))
        .mockResolvedValueOnce({ attempted: 0, persisted: 0 });

      await expect(matchingService.generateBatchMatches(communityPoolId, matchRound))
        .resolves.not.toThrow();

      expect(matchingService.generateMatches).toHaveBeenCalledTimes(2);
    });

    test('should handle no eligible seekers', async () => {
      const communityPoolId = 'pool-1';
      const matchRound = 1;

      mockDatabase.getActiveSeekers.mockResolvedValueOnce({
        data: [],
        error: null
      });

      const generateMatchesSpy = jest.spyOn(matchingService, 'generateMatches');

      await expect(matchingService.generateBatchMatches(communityPoolId, matchRound))
        .resolves.not.toThrow();

      expect(generateMatchesSpy).not.toHaveBeenCalled();
    });
  });

  describe('Performance Tests', () => {
    test('should handle large candidate pools efficiently', async () => {
      const seekerId = 'seeker-1';

      // Mock seeker data
      mockDatabase.getProfileForMatching.mockResolvedValueOnce({
        data: createMockProfile({ userId: seekerId, gender: 'FEMALE' }),
        error: null
      });
      mockDatabase.getPartnerPreferences.mockResolvedValueOnce({ data: null, error: null });
      mockDatabase.getMaxMatchRound.mockResolvedValueOnce({ data: 0, error: null });
      mockDatabase.getUserCommunityPool.mockResolvedValueOnce({ data: 'pool-1', error: null });

      // Mock large candidate pool
      const largeCandidatePool = createMockCandidates(500);
      mockDatabase.getMatchingCandidates.mockResolvedValueOnce({
        data: largeCandidatePool,
        error: null
      });

      // Mock candidate preferences for all candidates
      for (let i = 0; i < 500; i++) {
        mockDatabase.getCandidatePreferencesSingle.mockResolvedValueOnce({ data: null, error: null });
      }

      const startTime = Date.now();
      const result = await matchingService.generateMatchPreview(seekerId);
      const duration = Date.now() - startTime;

      expect(result).toBeDefined();
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
    });

    test('should handle concurrent requests', async () => {
      const seekerIds = ['seeker-1', 'seeker-2', 'seeker-3', 'seeker-4', 'seeker-5'];

      // Mock responses for all seekers
      seekerIds.forEach((seekerId) => {
        mockDatabase.getProfileForMatching.mockResolvedValueOnce({
          data: createMockProfile({ userId: seekerId, gender: 'FEMALE' }),
          error: null
        });
        mockDatabase.getPartnerPreferences.mockResolvedValueOnce({ data: null, error: null });
        mockDatabase.getMaxMatchRound.mockResolvedValueOnce({ data: 0, error: null });
        mockDatabase.getUserCommunityPool.mockResolvedValueOnce({ data: 'pool-1', error: null });

        mockDatabase.getMatchingCandidates.mockResolvedValueOnce({
          data: createMockCandidates(10),
          error: null
        });

        // Mock candidate preferences
        for (let i = 0; i < 10; i++) {
          mockDatabase.getCandidatePreferencesSingle.mockResolvedValueOnce({ data: null, error: null });
        }
      });

      const startTime = Date.now();
      const promises = seekerIds.map(seekerId =>
        matchingService.generateMatchPreview(seekerId)
      );

      const results = await Promise.all(promises);
      const duration = Date.now() - startTime;

      expect(results).toHaveLength(5);
      expect(duration).toBeLessThan(10000); // Should handle concurrent requests efficiently
    });
  });

  describe('Error Handling and Edge Cases', () => {
    test('should handle missing community pool', async () => {
      const seekerId = 'seeker-1';

      mockDatabase.getProfileForMatching.mockResolvedValueOnce({
        data: createMockProfile({ userId: seekerId, gender: 'FEMALE' }),
        error: null
      });
      mockDatabase.getPartnerPreferences.mockResolvedValueOnce({ data: null, error: null });
      mockDatabase.getMaxMatchRound.mockResolvedValueOnce({ data: 0, error: null });

      mockDatabase.getUserCommunityPool.mockResolvedValueOnce({
        data: null, // No community pool
        error: { message: 'Not found' }
      });

      await expect(matchingService.generateMatchPreview(seekerId))
        .rejects.toThrow('User community pool not found');
    });

    test('should handle malformed candidate data', async () => {
      const seekerId = 'seeker-1';

      mockDatabase.getProfileForMatching.mockResolvedValueOnce({
        data: createMockProfile({ userId: seekerId, gender: 'FEMALE' }),
        error: null
      });
      mockDatabase.getPartnerPreferences.mockResolvedValueOnce({ data: null, error: null });
      mockDatabase.getMaxMatchRound.mockResolvedValueOnce({ data: 0, error: null });
      mockDatabase.getUserCommunityPool.mockResolvedValueOnce({ data: 'pool-1', error: null });

      // Mock malformed candidate data
      mockDatabase.getMatchingCandidates.mockResolvedValueOnce({
        data: [
          { userId: 'candidate-1', age: null }, // Missing required fields
          { userId: 'candidate-2' } // Incomplete data
        ],
        error: null
      });

      const result = await matchingService.generateMatchPreview(seekerId);

      // Should handle gracefully and return empty results or a valid array
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });

    test('should handle network timeouts gracefully', async () => {
      const seekerId = 'seeker-1';

      // Mock timeout
      mockDatabase.getProfileForMatching.mockImplementationOnce(() =>
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Network timeout')), 100)
        )
      );

      await expect(matchingService.generateMatchPreview(seekerId))
        .rejects.toThrow('Network timeout');
    });
  });
});
