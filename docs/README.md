# Nawaah Platform Documentation

## Quick Links
- [Getting Started](./QUICK_START.md)
- [Architecture Overview](./ARCHITECTURE.md)
- [API Documentation](./api/)
- [Security Guidelines](./SECURITY.md)
- [Database Schema](./DATABASE.md)
- [Deployment Guide](./PRODUCTION_DEPLOYMENT.md)

## Development
- [Authentication Flow](./AUTHENTICATION.md)
- [Testing Strategy](./TESTING.md)
- [Security Implementation](./SECURITY_IMPLEMENTATION.md)
- [UI Guidelines](./UI_GUIDELINES.md)

## Project Structure

```
nawaah-platform/
├── frontend/           # Next.js frontend application
├── backend/           # Node.js backend API
├── config/            # Environment and deployment configurations
├── docs/              # Project documentation
├── scripts/           # Utility scripts and automation
├── tests/             # Cross-platform tests and API tests
└── tools/             # Development tools and utilities
```

## Quick Start Commands

```bash
# Setup entire project
npm run setup

# Development
npm run dev              # Start both frontend and backend
npm run dev:frontend     # Frontend only
npm run dev:backend      # Backend only

# Testing
npm test                 # Run all tests
npm run test:e2e         # End-to-end tests

# Production
npm run build           # Build for production
npm run deploy:production
```
