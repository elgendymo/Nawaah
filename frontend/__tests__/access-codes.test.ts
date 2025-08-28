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

  it('claims access code and sets usedAt', async () => {
    const code = 'DEV123';

    const { data: fresh } = await db.getAccessCode(code);
    expect(fresh?.isUsed).toBe(false);
    expect(fresh?.usedAt).toBeNull();

    const { data: claimed } = await db.claimAccessCode(code);
    expect(claimed?.isUsed).toBe(true);
    expect(claimed?.usedAt).toBeTruthy();

    const { error: secondErr } = await db.claimAccessCode(code);
    expect(secondErr?.message).toBe('code_already_used_complete');
  });
});
