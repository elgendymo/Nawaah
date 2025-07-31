# Developer Quick Start Guide

## 🚀 Quick Setup (5 minutes)

### 1. Clone and Install
```bash
git clone https://github.com/your-username/shajrah-match.git
cd shajrah-match
npm install && cd backend && npm install && cd ../frontend && npm install && cd ..
```

### 2. Environment Setup
```bash
cd backend
cp .env.example .env
# Edit .env with your settings (use default values for development)
```

### 3. Database Setup
```bash
npx prisma generate
npx prisma migrate dev --name init
npm run seed
```

### 4. Start Development
```bash
# From project root - starts both frontend and backend
npm run dev
```

**Access the app**: http://localhost:3000

## 🔑 Test Credentials

**Access Codes**: `DEMO001`, `AMP2024`, `LIS2024`
**Test Emails**: `omar.hassan@email.com`, `aisha.rahman@email.com`

## 📁 Key Directories

| Path | Purpose |
|------|---------|
| `/backend/src/routes/` | API endpoints |
| `/backend/src/services/` | Business logic |
| `/frontend/components/` | UI components |
| `/frontend/app/` | Next.js pages |
| `/docs/` | Documentation |

## 🔧 Common Commands

```bash
# Backend only
cd backend && npm run dev

# Frontend only  
cd frontend && npm run dev

# Database reset
cd backend && npx prisma migrate reset --force && npm run seed

# View database
cd backend && npx prisma studio

# Run tests
npm test

# Check types
npm run type-check
```

## 🐛 Troubleshooting

**Port conflicts**: Backend uses 3001, frontend uses 3000
**Database locked**: Stop all servers, delete `backend/prisma/dev.db`, re-run migrations
**Dependencies**: Delete `node_modules` and `package-lock.json`, run `npm install`

## 📚 Key Documentation

- [🏗️ Architecture](./docs/ARCHITECTURE.md) - System design
- [🔐 Security Setup](./docs/SECURITY_SETUP.md) - Security configuration  
- [🗄️ Database](./docs/DATABASE.md) - Schema documentation
- [🎨 UI Guidelines](./docs/UI_GUIDELINES.md) - Design system

---

*Need help? Check [CONTRIBUTING.md](./CONTRIBUTING.md) or create an issue.*
