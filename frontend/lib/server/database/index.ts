// Main database module exports
export { db, isDatabaseConfigured, isSupabaseConfigured, createTestDatabaseClient } from './factory';
export type {
  IDatabaseClient,
  DatabaseResult,
  ProfileData,
  UserData,
  AccessCodeData,
  SQLiteAccessCodeResult,
  SQLiteUserResult
} from './types';
export { BaseDatabaseClient } from './base';
export { DevelopmentDatabaseClient } from './development';
export { ProductionDatabaseClient } from './production';
export { DatabaseFactory } from './factory';

