import { unlinkSync, existsSync } from 'fs';
import { join } from 'path';
import { DevelopmentDatabaseClient } from '@/lib/server/database/development';

const TEST_DB = './data/access-code-test.sqlite';

describe('Access code flow', () => {
  let db: DevelopmentDatabaseClient;
  const dbPath = join(process.cwd(), TEST_DB);

  beforeAll(() => {
    if (existsSync(dbPath)) unlinkSync(dbPath);
    process.env.DATABASE_PATH = TEST_DB;
    db = new DevelopmentDatabaseClient();
  });

  afterAll(async () => {
    await db.close();
    if (existsSync(dbPath)) unlinkSync(dbPath);
  });

  it('allows owner reuse and blocks others', async () => {
    const code = 'dev123';
    const user1 = 'user1';
    const user2 = 'user2';

    const { data: fresh } = await db.getAccessCode(code);
    expect(fresh?.isUsed).toBe(false);

    const { data: firstClaim } = await db.claimAccessCode(code, user1);
    expect(firstClaim?.isUsed).toBe(true);

    const { data: reuse } = await db.claimAccessCode(code, user1);
    expect(reuse?.useCount).toBe(firstClaim!.useCount + 1);

    const { error: otherErr } = await db.claimAccessCode(code, user2);
    expect(otherErr?.message).toBe('code_already_used');
  });
});
