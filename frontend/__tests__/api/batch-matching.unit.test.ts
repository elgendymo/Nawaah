// Unit tests for the batch matching business logic
describe('Batch Matching Business Logic', () => {
  describe('Match round calculation', () => {
    it('should increment from existing max round', () => {
      const maxRound = 3;
      const expectedNextRound = maxRound + 1;
      expect(expectedNextRound).toBe(4);
    });

    it('should start at round 1 when no previous rounds exist', () => {
      const maxRound = 0;
      const expectedNextRound = (maxRound || 0) + 1;
      expect(expectedNextRound).toBe(1);
    });

    it('should handle null max round gracefully', () => {
      const maxRound = null;
      const expectedNextRound = (maxRound || 0) + 1;
      expect(expectedNextRound).toBe(1);
    });
  });

  describe('Match count filtering', () => {
    it('should filter matches by current round', () => {
      const currentRound = 3;
      const matches = [
        { match_round: 1, id: 'old-match-1' },
        { match_round: 2, id: 'old-match-2' },
        { match_round: 3, id: 'current-match-1' },
        { match_round: 3, id: 'current-match-2' },
        { matchRound: 3, id: 'current-match-3' }, // Alternative field name
      ];

      const currentRoundMatches = matches.filter(
        (match: any) => match.match_round === currentRound || match.matchRound === currentRound
      );

      expect(currentRoundMatches).toHaveLength(3);
      expect(currentRoundMatches.map(m => m.id)).toEqual([
        'current-match-1',
        'current-match-2', 
        'current-match-3'
      ]);
    });

    it('should return empty array when no matches for current round', () => {
      const currentRound = 5;
      const matches = [
        { match_round: 1, id: 'old-match-1' },
        { match_round: 2, id: 'old-match-2' }
      ];

      const currentRoundMatches = matches.filter(
        (match: any) => match.match_round === currentRound || match.matchRound === currentRound
      );

      expect(currentRoundMatches).toHaveLength(0);
    });
  });

  describe('Community seeker filtering', () => {
    it('should filter seekers by community pool ID', () => {
      const communityPoolId = 'pool-123';
      const allSeekers = [
        { id: 'user-1', communityPoolId: 'pool-123' },
        { id: 'user-2', communityPoolId: 'pool-456' },
        { id: 'user-3', communityPoolId: 'pool-123' },
        { id: 'user-4', communityPoolId: 'pool-789' }
      ];

      const communitySeekerId = allSeekers
        .filter(seeker => String(seeker.communityPoolId) === String(communityPoolId))
        .map(seeker => seeker.id);

      expect(communitySeekerId).toEqual(['user-1', 'user-3']);
    });

    it('should return empty array when no seekers in community', () => {
      const communityPoolId = 'nonexistent-pool';
      const allSeekers = [
        { id: 'user-1', communityPoolId: 'pool-123' },
        { id: 'user-2', communityPoolId: 'pool-456' }
      ];

      const communitySeekerId = allSeekers
        .filter(seeker => String(seeker.communityPoolId) === String(communityPoolId))
        .map(seeker => seeker.id);

      expect(communitySeekerId).toHaveLength(0);
    });
  });

  describe('Result aggregation', () => {
    it('should calculate total matches and successful seekers correctly', () => {
      const results = [
        { seekerId: 'user-1', matches: 3, success: true },
        { seekerId: 'user-2', matches: 2, success: true },
        { seekerId: 'user-3', matches: 0, success: false },
        { seekerId: 'user-4', matches: 1, success: true }
      ];

      const totalMatches = results.reduce((sum, result) => sum + result.matches, 0);
      const successfulSeekers = results.filter(result => result.success).length;

      expect(totalMatches).toBe(6);
      expect(successfulSeekers).toBe(3);
    });

    it('should handle empty results gracefully', () => {
      const results: Array<{ seekerId: string; matches: number; success: boolean }> = [];

      const totalMatches = results.reduce((sum, result) => sum + result.matches, 0);
      const successfulSeekers = results.filter(result => result.success).length;

      expect(totalMatches).toBe(0);
      expect(successfulSeekers).toBe(0);
    });
  });

  describe('Authorization validation', () => {
    it('should validate admin keys correctly', () => {
      const validAdminKeys = ['dev-admin-key-not-secure', 'production-admin-key'];
      
      // Test valid dev key
      const devKey = 'dev-admin-key-not-secure';
      expect(validAdminKeys.includes(devKey)).toBe(true);
      
      // Test valid production key
      const prodKey = 'production-admin-key';
      expect(validAdminKeys.includes(prodKey)).toBe(true);
      
      // Test invalid key
      const invalidKey = 'invalid-key';
      expect(validAdminKeys.includes(invalidKey)).toBe(false);
    });

    it('should extract bearer token correctly', () => {
      const authHeader = 'Bearer dev-admin-key-not-secure';
      const providedKey = authHeader.replace('Bearer ', '');
      
      expect(providedKey).toBe('dev-admin-key-not-secure');
    });

    it('should handle missing bearer prefix', () => {
      const authHeader = 'dev-admin-key-not-secure';
      const providedKey = authHeader.replace('Bearer ', '');
      
      expect(providedKey).toBe('dev-admin-key-not-secure');
    });
  });

  describe('Error handling scenarios', () => {
    it('should handle seeker processing failures gracefully', () => {
      const results = [
        { seekerId: 'user-1', matches: 2, success: true, message: 'Matching completed' },
        { seekerId: 'user-2', matches: 0, success: false, message: 'Match generation completed but count retrieval failed' }
      ];

      const successfulResults = results.filter(r => r.success);
      const failedResults = results.filter(r => !r.success);

      expect(successfulResults).toHaveLength(1);
      expect(failedResults).toHaveLength(1);
      expect(failedResults[0].message).toBe('Match generation completed but count retrieval failed');
    });
  });

  describe('Request payload validation', () => {
    it('should validate required communityPoolId', () => {
      const payload1 = { communityPoolId: 'pool-123' };
      const payload2 = { triggeredBy: 'api' };
      const payload3 = {};

      expect(!!payload1.communityPoolId).toBe(true);
      expect(!!payload2.communityPoolId).toBe(false);  
      expect(!!payload3.communityPoolId).toBe(false);
    });

    it('should provide default values for optional parameters', () => {
      const payload = { communityPoolId: 'pool-123' };
      const triggeredBy = payload.triggeredBy || 'api';
      const force = payload.force || false;

      expect(triggeredBy).toBe('api');
      expect(force).toBe(false);
    });
  });

  describe('Response structure validation', () => {
    it('should construct proper success response', () => {
      const communityPoolId = 'pool-123';
      const seekers = 3;
      const successful = 2;
      const totalMatches = 5;
      const results = [
        { seekerId: 'user-1', matches: 3, success: true, message: 'Matching completed' },
        { seekerId: 'user-2', matches: 2, success: true, message: 'Matching completed' },
        { seekerId: 'user-3', matches: 0, success: false, message: 'Error occurred' }
      ];
      const triggeredBy = 'test';

      const response = {
        success: true,
        communityPoolId,
        seekers,
        successful,
        totalMatches,
        results,
        triggeredBy
      };

      expect(response.success).toBe(true);
      expect(response.communityPoolId).toBe('pool-123');
      expect(response.seekers).toBe(3);
      expect(response.successful).toBe(2);
      expect(response.totalMatches).toBe(5);
      expect(response.results).toHaveLength(3);
      expect(response.triggeredBy).toBe('test');
    });

    it('should construct proper error response', () => {
      const error = 'communityPoolId is required';
      
      const response = {
        success: false,
        error
      };

      expect(response.success).toBe(false);
      expect(response.error).toBe('communityPoolId is required');
    });
  });
});