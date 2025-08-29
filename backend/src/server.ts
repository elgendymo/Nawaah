import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import hpp from 'hpp';
import mongoSanitize from 'express-mongo-sanitize';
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
import { getCSRFToken, csrfProtection } from './middleware/csrf';
import { authRateLimit, profileRateLimit, matchRateLimit, generalRateLimit } from './middleware/rateLimiting';

dotenv.config();

export const app = express();
const PORT = process.env.PORT || 3001;
const prisma = new PrismaClient();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https:"],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'"],
      frameSrc: ["'none'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
    },
  },
  crossOriginResourcePolicy: { policy: "cross-origin" },
  crossOriginEmbedderPolicy: false, // Disable for compatibility
  hsts: {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true
  },
  noSniff: true,
  frameguard: { action: 'deny' },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
}));

const localOrigin = `http://localhost:${process.env.FRONTEND_PORT || 3000}`;
app.use(cors({
  origin: [
    localOrigin,
    'https://nawaah.vercel.app',
    'https://nawaah.vercel.app/',
    process.env.FRONTEND_URL || '',
  ].filter((origin): origin is string => Boolean(origin) && origin !== ''),
  credentials: true, // Required for cookies
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  optionsSuccessStatus: 200,
}));

// Apply general rate limiting to all API routes
app.use('/api', generalRateLimit);

app.use(express.json({ limit: '10mb' })); // Limit request size
app.use(cookieParser()); // Add cookie parser middleware
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Additional security middleware
app.use(hpp()); // Prevent HTTP Parameter Pollution
app.use(mongoSanitize()); // Prevent NoSQL injection attacks

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// CSRF token endpoint
app.get('/api/csrf-token', getCSRFToken);

// API Routes with CSRF protection and specific rate limiting
app.use('/api/auth', authRateLimit, csrfProtection, authRoutes);
app.use('/api/profile', profileRateLimit, csrfProtection, profileRoutes);
app.use('/api/matches', matchRateLimit, csrfProtection, matchRoutes);
app.use('/api/community', csrfProtection, communityRoutes);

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
