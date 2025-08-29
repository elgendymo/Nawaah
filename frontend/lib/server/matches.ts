import { ProductionDatabaseClient } from './database/production';

export async function getMatchesForCurrentUser() {
  const db = new ProductionDatabaseClient();
  return db.getMatchesForCurrentUser();
}
