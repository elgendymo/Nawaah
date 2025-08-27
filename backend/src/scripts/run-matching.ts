import { PrismaClient } from '@prisma/client';
import { MatchingEngine } from '../services/MatchingEngine';
import { logger } from '../utils/logger';

const prisma = new PrismaClient();

async function main() {
  try {
    const engine = new MatchingEngine(prisma);
    await engine.runWeeklyMatching();
    logger.info('Manual matching run completed');
  } catch (err) {
    logger.error('Manual matching run failed', err);
  } finally {
    await prisma.$disconnect();
  }
}

main();
