import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { PrismaClient } from '@prisma/client';
import * as cron from 'node-cron';
import dotenv from 'dotenv';

// Import routes
import authRoutes from './routes/auth';
import profileRoutes from './routes/profile';
import matchRoutes from './routes/match';
import communityRoutes from './routes/community';

// Import services
import { MatchingEngine } from './services/MatchingEngine';
import { logger } from './utils/logger';

dotenv.config();

export const app = express();
const PORT = process.env.PORT || 3001;
const prisma = new PrismaClient();

// Middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

app.use(cors({
  origin: [
    'http://localhost:3000',
    'https://nawaah.netlify.app',
    'https://nawaah.netlify.app/',
    process.env.FRONTEND_URL || ''
  ].filter((origin): origin is string => Boolean(origin) && origin !== ''),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  optionsSuccessStatus: 200
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api', limiter);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/community', communityRoutes);

// Error handling middleware
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  const error = err instanceof Error ? err : new Error(String(err));
  logger.error('Unhandled error:', error);
  if (res.headersSent) {
    return next(error);
  }
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
});

// Matching engine cron job - runs every Sunday at 9 AM
cron.schedule('0 9 * * 0', async () => {
  logger.info('Starting weekly matching process...');
  try {
    const matchingEngine = new MatchingEngine(prisma);
    await matchingEngine.runWeeklyMatching();
    logger.info('Weekly matching process completed successfully');
  } catch (error) {
    logger.error('Error in weekly matching process:', error);
  }
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('Received SIGTERM, shutting down gracefully...');
  await prisma.$disconnect();
  process.exit(0);
});

app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
});

export { prisma };
