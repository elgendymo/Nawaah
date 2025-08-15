# Production Deployment Guide

## 🚀 Vercel Deployment

The Nawaah platform is now deployed using Vercel for optimal Next.js performance and serverless architecture.

## 🔧 Environment Variables Setup

### Vercel Environment Variables (CRITICAL):

Add these in **Vercel Dashboard → Project Settings → Environment Variables**:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-supabase-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
NEXT_PUBLIC_SUPABASE_FUNCTIONS_URL=https://your-supabase-project.supabase.co/functions/v1
NEXT_PUBLIC_FRONTEND_URL=https://your-project.vercel.app
```

**⚠️ IMPORTANT**: Replace `your-project.vercel.app` with your actual Vercel domain

### Backend Environment Variables (if using separate backend):

```
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@db.your-project.supabase.co:5432/postgres
SUPABASE_URL=https://your-supabase-project.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key
FRONTEND_URL=https://your-project.vercel.app
```

## 🚀 Deployment Options

### Option 1: Full Vercel Deployment (Recommended)
The project has been refactored to use Next.js API routes for optimal Vercel deployment:

1. **Connect to Vercel**: 
   ```bash
   npx vercel --cwd frontend
   ```
2. **Configure Environment Variables** in Vercel Dashboard
3. **Deploy**: Automatic deployment on git push

### Option 2: Frontend on Vercel + Separate Backend
1. Deploy frontend to Vercel using the `frontend/` directory
2. Deploy backend to Railway/Render/Heroku
3. Update `NEXT_PUBLIC_API_URL` to point to your backend URL

## 🎯 Key Features:

### ✅ Vercel Optimization
- Serverless API routes in `/pages/api/`
- Optimized build configuration
- Automatic HTTPS and CDN
- Built-in performance monitoring

### ✅ Security Configuration
- Enhanced security headers via `vercel.json`
- CORS configuration for production domains
- Rate limiting and security middleware

### ✅ Database Integration
- Supabase PostgreSQL for production
- Connection pooling and optimization
- Automatic migrations support

## 📋 Deployment Checklist:

1. ✅ **Migrate to Vercel architecture** (API routes implemented)
2. ✅ **Updated CORS configuration** for Vercel domains
3. ✅ **Environment variables configured** for Vercel
4. ⏳ **Connect GitHub repository** to Vercel
5. ⏳ **Configure Vercel environment variables**
6. ⏳ **Deploy to Vercel**
7. ⏳ **Update domain references** in documentation

## 🎯 Access Codes for Testing:

```
WELCOME001, WELCOME002, WELCOME003, ... WELCOME020
```

## 🔍 Next Steps:

1. **Connect your repository** to Vercel Dashboard
2. **Configure environment variables** in Vercel project settings
3. **Deploy** - Vercel will automatically build and deploy
4. **Test functionality** - verify access codes and user flow
5. **Update DNS** if using custom domain

## 📖 Additional Resources:

- [Vercel Deployment Guide](./VERCEL_DEPLOYMENT.md) - Detailed deployment instructions
- [Next.js on Vercel](https://vercel.com/docs/frameworks/nextjs) - Official documentation
- [Environment Variables](https://vercel.com/docs/concepts/projects/environment-variables) - Vercel env setup
