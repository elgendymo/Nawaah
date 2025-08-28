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

  it('claims access code and prevents reuse', async () => {
    const code = 'dev123';
    const userId = 'user1';

    const { data: fresh } = await db.getAccessCode(code);
    expect(fresh?.isUsed).toBe(false);

    const { data: claimed } = await db.claimAccessCode(code, userId);
    expect(claimed?.isUsed).toBe(true);

    const { error: secondErr } = await db.claimAccessCode(code, userId);
    expect(secondErr?.message).toBe('code_already_used');
  });
});
