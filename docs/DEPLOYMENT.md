# Deployment Guide 🚀

> **Complete deployment guide for all supported platforms**

## 🎯 **Deployment Options**

### **1. Vercel (Recommended)**
- **Best for**: Frontend + API routes
- **Cost**: Free tier available
- **Setup Time**: 5 minutes

### **2. Docker**
- **Best for**: Self-hosted deployments
- **Cost**: Infrastructure dependent
- **Setup Time**: 15 minutes

### **3. Traditional VPS**
- **Best for**: Custom infrastructure
- **Cost**: VPS provider rates
- **Setup Time**: 30+ minutes

## ☁️ **Vercel Deployment (Primary)**

### **Prerequisites**
- Vercel account
- GitHub repository connected
- Environment variables configured

### **Quick Deployment**
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy from frontend directory
cd frontend
vercel

# Production deployment
vercel --prod
```

### **Environment Variables**
```bash
# Required for production
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key
JWT_SECRET=your_super_secret_jwt_key
NEXT_PUBLIC_FRONTEND_URL=https://your-domain.vercel.app

# Optional
NEXT_PUBLIC_VERCEL_URL=your-domain.vercel.app
```

### **Vercel Configuration (`vercel.json`)**
```json
{
  "functions": {
    "pages/api/**/*.ts": {
      "runtime": "nodejs22.x",
      "maxDuration": 30
    }
  },
  "headers": [
    {
      "source": "/api/(.*)",
      "headers": [
        {"key": "X-Content-Type-Options", "value": "nosniff"},
        {"key": "X-Frame-Options", "value": "DENY"},
        {"key": "X-XSS-Protection", "value": "1; mode=block"}
      ]
    }
  ]
}
```

## 🐳 **Docker Deployment**

### **Development**
```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### **Production**
```bash
# Production deployment
docker-compose -f docker-compose.prod.yml up -d

# Scale services
docker-compose -f docker-compose.prod.yml up -d --scale frontend=2
```

### **Environment Setup**
```bash
# Copy environment template
cp .env.prod.template .env.prod

# Edit production variables
nano .env.prod
```

## 🔧 **Environment Configuration**

### **Development (.env.local)**
```bash
# Database
USE_SQLITE=true
DATABASE_PATH=./data/identifier.sqlite

# Authentication
JWT_SECRET=dev-secret-key-32-chars-minimum

# URLs
NEXT_PUBLIC_FRONTEND_URL=http://localhost:3000
```

### **Production (.env.prod)**
```bash
# Database
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key

# Authentication  
JWT_SECRET=production-secret-key-64-chars-recommended

# URLs
NEXT_PUBLIC_FRONTEND_URL=https://your-domain.com
```

## 🏥 **Health Checks & Monitoring**

### **Automated Health Checks**
```bash
# Run pre-deployment validation
./scripts/pre-deploy-check.sh

# Database health check
node scripts/check-database.js

# Security audit
npm run security:scan
```

### **Production Monitoring**
- **Vercel Analytics**: Built-in performance monitoring
- **Supabase Monitoring**: Database performance metrics
- **Error Tracking**: Built-in Next.js error boundaries

## 🔄 **CI/CD Pipeline**

### **GitHub Actions Workflow**
```yaml
# .github/workflows/deploy.yml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Setup Node.js 22
        uses: actions/setup-node@v3
        with:
          node-version: '22'
      - name: Install dependencies
        run: npm install
      - name: Run tests
        run: npm test
      - name: Deploy to Vercel
        uses: amondnet/vercel-action@v20
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.ORG_ID }}
          vercel-project-id: ${{ secrets.PROJECT_ID }}
```

## 🚨 **Troubleshooting**

### **Common Issues**
1. **Environment Variables**: Ensure all required vars are set
2. **Database Connection**: Check Supabase credentials
3. **Build Errors**: Run `npm run type-check` locally
4. **API Routes**: Verify Vercel function configuration

### **Debug Commands**
```bash
# Check deployment status
vercel ls

# View function logs
vercel logs

# Test API endpoints
curl https://your-domain.vercel.app/api/health
```

## 📋 **Deployment Checklist**

### **Pre-Deployment**
- [ ] Environment variables configured
- [ ] Database migrations applied
- [ ] SSL certificates valid
- [ ] DNS records configured
- [ ] Security headers implemented

### **Post-Deployment**
- [ ] Health endpoints responding
- [ ] Authentication working
- [ ] Database connections established
- [ ] Analytics tracking active
- [ ] Error monitoring setup

## 🔐 **Security Considerations**

### **Production Security**
- JWT secrets are cryptographically strong
- Database credentials secured
- HTTPS enforced everywhere
- Rate limiting configured
- CORS properly set up

### **Environment Isolation**
- Separate databases for staging/production
- Different JWT secrets per environment
- Environment-specific access controls
- Isolated credential management

---

**Need help?** Check our [troubleshooting guide](./TROUBLESHOOTING.md) or [open an issue](https://github.com/nawaah-platform/nawaah/issues).
