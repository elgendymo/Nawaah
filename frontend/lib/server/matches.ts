import { ProductionDatabaseClient } from './database/production.server';

export async function getMatchesForCurrentUser() {
  const db = new ProductionDatabaseClient();
  return db.getMatchesForCurrentUser();
}
