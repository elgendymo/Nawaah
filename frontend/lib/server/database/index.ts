// Main database module exports
export { db, isDatabaseConfigured, isSupabaseConfigured, createTestDatabaseClient } from './factory';
export type {
  IDatabaseClient,
  DatabaseResult,
  ProfileData,
  UserData,
  AccessCodeRow
} from './types';
export { BaseDatabaseClient } from './base';
export { DevelopmentDatabaseClient } from './development';
export { ProductionDatabaseClient } from './production.server';
export { DatabaseFactory } from './factory';

