# Production Deployment Guide

## 🚨 CORS & API Connection Issues - FIXED

### Problem:
- Frontend trying to connect to `localhost:3001` instead of production backend
- CORS blocking requests from Netlify domain

### Solution Applied:
1. ✅ Updated backend CORS to allow Netlify domains
2. ✅ Added production API URL configuration

## 🚀 Environment Variables Setup

### Netlify Environment Variables (CRITICAL):

Add these in **Site settings → Environment variables**:

```
NEXT_PUBLIC_SUPABASE_URL=https://nkeemueclpczpbspioib.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5rZWVtdWVjbHBjenBic3Bpb2liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM5Nzg2MzIsImV4cCI6MjA2OTU1NDYzMn0.I-ws4jc1wYs5r3yASgJGz6X01vPvmBoRvoypOeGmOiA
NEXT_PUBLIC_SUPABASE_FUNCTIONS_URL=https://nkeemueclpczpbspioib.supabase.co/functions/v1
NEXT_PUBLIC_API_URL=https://YOUR-BACKEND-DOMAIN.herokuapp.com
```

**⚠️ IMPORTANT**: Replace `YOUR-BACKEND-DOMAIN.herokuapp.com` with your actual backend URL

### Backend Environment Variables (for your backend hosting):

```
DATABASE_URL=postgresql://postgres:Thebulshitsquad22022@db.nkeemueclpczpbspioib.supabase.co:5432/postgres
SUPABASE_URL=https://nkeemueclpczpbspioib.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5rZWVtdWVjbHBjenBic3Bpb2liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM5Nzg2MzIsImV4cCI6MjA2OTU1NDYzMn0.I-ws4jc1wYs5r3yASgJGz6X01vPvmBoRvoypOeGmOiA
FRONTEND_URL=https://nawaah.netlify.app
```

## 🔧 Backend Deployment Options

### Option 1: Deploy Backend to Heroku
1. Create Heroku app: `heroku create your-app-name`
2. Add environment variables in Heroku dashboard
3. Deploy: `git push heroku main`

### Option 2: Deploy Backend to Railway/Render
1. Connect your GitHub repository
2. Add environment variables in platform dashboard
3. Auto-deploy on git push

### Option 3: Use Netlify Functions (Serverless)
1. Move API routes to `netlify/functions/`
2. Update `NEXT_PUBLIC_API_URL` to use Netlify functions
3. Deploy everything to Netlify

## 🎯 Fixed Issues:

### ✅ CORS Configuration
- Added `https://nawaah.netlify.app` to allowed origins
- Added `https://nawaah.netlify.app` (backup spelling)
- Supports both development and production environments

### ✅ API URL Configuration
- Frontend now uses `NEXT_PUBLIC_API_URL` environment variable
- Falls back to localhost for development
- Can point to any production backend URL

## 📋 Deployment Checklist:

1. ✅ Fixed DATABASE_URL (removed double @@)
2. ✅ Added NEXT_PUBLIC_ prefixes to frontend env vars
3. ✅ Updated CORS configuration in backend
4. ✅ Added production API URL support
5. ⏳ **Deploy backend to hosting platform**
6. ⏳ **Add environment variables to Netlify**
7. ⏳ **Update NEXT_PUBLIC_API_URL with actual backend URL**
8. ⏳ **Redeploy frontend to Netlify**

## 🎯 Access Codes for Testing:

```
WELCOME001, WELCOME002, WELCOME003, ... WELCOME020
```

## 🔍 Next Steps:

1. **Deploy your backend** to Heroku/Railway/Render
2. **Get the backend URL** (e.g., `https://your-app.herokuapp.com`)
3. **Update NEXT_PUBLIC_API_URL** in Netlify with your backend URL
4. **Redeploy frontend** to Netlify
5. **Test access code verification** - should work!
