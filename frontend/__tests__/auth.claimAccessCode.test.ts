// Mock dependencies before importing
jest.mock('@/lib/server/database/factory');
jest.mock('@supabase/supabase-js', () => ({}));
jest.mock('isows', () => ({}));

import { getUserByAccessCode } from '@/lib/server/auth';
import { DatabaseFactory } from '@/lib/server/database/factory';

describe('getUserByAccessCode', () => {
  it('returns null when claiming access code fails', async () => {
    const mockDb = {
      getAccessCode: jest.fn().mockResolvedValue({ data: { ownerUserId: null, communityPoolId: 1 }, error: null }),
      getUsersByAccessCode: jest.fn().mockResolvedValue({ data: [], error: null }),
      createUserWithId: jest.fn().mockResolvedValue({ data: {}, error: null }),
      claimAccessCode: jest.fn().mockResolvedValue({ data: null, error: new Error('code_already_used') }),
    } as any;
    jest.spyOn(DatabaseFactory, 'createClient').mockReturnValue(mockDb);

    const res = await getUserByAccessCode('testcode');
    expect(res).toBeNull();
    expect(mockDb.claimAccessCode).toHaveBeenCalled();
  });
});
