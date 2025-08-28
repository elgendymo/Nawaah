import { unlinkSync, existsSync } from 'fs';
import { join } from 'path';
import { DevelopmentDatabaseClient } from '@/lib/server/database/development';

describe('Suspended user behaviour', () => {
  const TEST_DB = './data/suspend-test.sqlite';
  const dbPath = join(process.cwd(), TEST_DB);
  let db: DevelopmentDatabaseClient;

  beforeAll(() => {
    if (existsSync(dbPath)) unlinkSync(dbPath);
    process.env.DATABASE_PATH = TEST_DB;
    db = new DevelopmentDatabaseClient();
  });

  afterAll(async () => {
    await db.close();
    if (existsSync(dbPath)) unlinkSync(dbPath);
  });

  it('returns account_suspended for inactive users', async () => {
    const { data: user } = await db.createUser('test@example.com', 1);
    await db.setUserActiveStatus!(String(user!.id), false);
    const result = await db.getMatchesForSeeker(String(user!.id));
    expect(result.error?.message).toBe('account_suspended');
  });
});
