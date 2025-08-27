# Vercel Deployment Guide

This guide explains how to deploy the Nawaah platform to Vercel with the refactored architecture.

## Architecture Changes

The application has been refactored from a separate frontend/backend structure to a unified Next.js application with API routes, optimized for Vercel deployment.

### Key Changes Made:

1. **API Routes**: Express backend routes converted to Next.js API routes in `/pages/api/`
2. **Server Utilities**: Backend utilities moved to `/lib/server/`
3. **Unified Dependencies**: Backend dependencies added to frontend `package.json`
4. **Environment Configuration**: Updated for Vercel deployment
5. **CORS & Security**: Configured for serverless environment

## Directory Structure

```
frontend/
├── pages/api/                 # Vercel API routes (replaces Express backend)
│   ├── auth/
│   │   ├── verify-code.ts
│   │   ├── register.ts
│   │   ├── login.ts
│   │   ├── refresh.ts
│   │   └── logout.ts
│   ├── profile/
│   │   └── index.ts
│   ├── csrf-token.ts
│   └── health.ts
├── lib/server/                # Server-side utilities
│   ├── middleware.ts          # Authentication, CORS, rate limiting
│   ├── supabase.ts           # Supabase client
│   └── sanitizeLog.ts        # Logging utilities
├── vercel.json               # Vercel configuration
└── next.config.js            # Enhanced with security headers
```

## Environment Variables

Set these environment variables in your Vercel project:

```bash
# Supabase Configuration
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key

# JWT Configuration
JWT_SECRET=your_jwt_secret_key

# Frontend Configuration
NEXT_PUBLIC_VERCEL_URL=your-vercel-domain.vercel.app
NEXT_PUBLIC_FRONTEND_URL=https://your-vercel-domain.vercel.app

# Environment
NODE_ENV=production
```

## Deployment Steps

### 1. Connect to Vercel

```bash
# Install Vercel CLI
npm i -g vercel

# Login to Vercel
vercel login

# Navigate to frontend directory
cd frontend

# Deploy
vercel
```

### 2. Configure Environment Variables

In the Vercel dashboard:
1. Go to your project settings
2. Navigate to "Environment Variables"
3. Add all required environment variables listed above

### 3. Set Build Configuration

Vercel will automatically detect the Next.js project and configure:
- **Build Command**: `npm run build`
- **Output Directory**: `.next`
- **Install Command**: `npm install`

### 4. Domain Configuration

Update your environment variables with the actual Vercel domain:
```bash
NEXT_PUBLIC_VERCEL_URL=your-actual-domain.vercel.app
NEXT_PUBLIC_FRONTEND_URL=https://your-actual-domain.vercel.app
```

## Security Features Included

- ✅ **HTTPS Enforcement**: Automatic with Vercel
- ✅ **Security Headers**: CSP, HSTS, X-Frame-Options, etc.
- ✅ **CORS Configuration**: Properly configured for production
- ✅ **Rate Limiting**: Implemented for API routes
- ✅ **JWT Authentication**: HttpOnly cookies with refresh tokens
- ✅ **Input Validation**: Comprehensive request validation
- ✅ **PII Sanitization**: Sensitive data removed from logs
- ✅ **CSRF Protection**: Token-based CSRF protection

## API Endpoints

All API endpoints are now available under `/api/`:

- `GET /api/health` - Health check
- `GET /api/csrf-token` - Get CSRF token
- `POST /api/auth/verify-code` - Verify access code
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/refresh` - Refresh token
- `POST /api/auth/logout` - User logout
- `GET /api/profile` - Get user profile

## Testing the Deployment

1. **Health Check**: Visit `https://your-domain.vercel.app/health`
2. **API Endpoints**: Test authentication flow
3. **Security Headers**: Use tools like securityheaders.com
4. **Performance**: Use Lighthouse or similar tools

## Troubleshooting

### Common Issues

1. **Environment Variables**: Ensure all required variables are set in Vercel dashboard
2. **CORS Errors**: Check allowed origins in `corsMiddleware`
3. **JWT Errors**: Verify JWT_SECRET is set and matches across environments
4. **Database Connection**: Ensure Supabase credentials are correct
5. **Runtime Errors**: Ensure Node.js version is compatible (using Node.js 20.x)

### Fixed Issues

#### "Function Runtimes must have a valid version" Error
- **Problem**: Invalid Node.js runtime specification in vercel.json
- **Solution**: Removed explicit runtime specification, letting Vercel auto-detect
- **Files Changed**: 
  - `vercel.json`: Removed `runtime` field from functions config
  - `package.json`: Updated engines to Node.js 20.x
  - Added `.nvmrc` file for version consistency

### Logs

View logs in Vercel dashboard:
1. Go to your project
2. Click on "Functions" tab
3. Select any API route to view logs

## Performance Optimizations

- **Serverless Functions**: Each API route runs as a serverless function
- **Cold Start Mitigation**: Lightweight dependencies and optimized imports
- **Caching**: Static assets cached automatically by Vercel
- **CDN**: Global distribution via Vercel's edge network

## Monitoring

Monitor your deployment using:
- Vercel Analytics (built-in)
- Vercel Web Vitals
- Custom logging via `secureLog` utilities
- Supabase dashboard for database metrics