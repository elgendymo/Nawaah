```markdown
# Nawaah Platform

Welcome to the Nawaah platform repository! This document provides all the necessary information to get started with development, understand the project structure, and find relevant documentation.

## 🌟 **Quick Start**

```bash
# Clone and setup with Docker (Recommended)
git clone <repository-url>
cd nawaah-platform
docker-compose up
```

**That's it!** Docker handles everything:
- 🗄️ SQLite database setup with test data
- 📦 All npm package installations
- 🚀 Development servers (frontend + backend)
- ⚡ Hot-reload for code changes

**Visit**: http://localhost:3000

### **Alternative: Manual Setup**
```bash
# If Docker is not available
./scripts/setup-dev.sh

# Or step by step
npm install
cd frontend && npm install
cd ../backend && npm install
npm run dev
```

## 📁 Project Structure

```
nawaah-platform/
├── 🎨 frontend/          # Next.js app with Tailwind CSS
├── ⚡ backend/           # Node.js API with Prisma ORM
├── ⚙️  config/           # Environment & deployment configs
├── 📚 docs/              # Comprehensive documentation
├── 🛠️  scripts/          # Development automation scripts
└── 🧪 tests/            # API tests and E2E testing
```

## 🛠️ Development Commands
   ```bash
| Command | Description |
|---------|-------------|
| `npm run dev` | Start both frontend & backend |
| `npm run build` | Build for production |
| `npm test` | Run all tests |
| `npm run lint` | Lint all code |
| `npm run db:reset` | Reset local database |
   cd backend && npm run dev
## 🧪 Testing

Access codes for testing:
   
- `LIS2024` - London Islamic Society Alumni  
   cd frontend && npm run dev
   ```
## 📖 Documentation
- Input validation and sanitization
- [🏗️ Architecture](./docs/ARCHITECTURE.md)
- [🔐 Authentication](./docs/AUTHENTICATION.md)
- [🗄️ Database Schema](./docs/DATABASE.md)
- [🔒 Security Guidelines](./docs/SECURITY.md)
- [🚀 Production Deployment](./PRODUCTION_DEPLOYMENT.md)

## 🌍 Environments
- **Limited Connection Pool**: SQLite has inherent concurrency limitations
- **Development**: SQLite database, hot reload
- **Staging**: PostgreSQL, full production simulation  
- **Production**: Supabase PostgreSQL, optimized build
- **Limited Email Service**: Basic SMTP without delivery guarantees
## 🔧 Tech Stack

### Frontend
- **Framework**: Next.js 15
- **Runtime**: Node.js 22
- **Styling**: Tailwind CSS
- **State**: React hooks + custom caching
- **Icons**: Lucide React

### Backend  
- **Runtime**: Node.js 22 + TypeScript
- **Framework**: Express.js
- **Database**: SQLite (dev) / PostgreSQL (prod)
- **ORM**: Prisma
- **Auth**: JWT tokens

### Infrastructure
- **Frontend Hosting**: Vercel
- **Database**: Supabase (production)
- **Development**: Local SQLite
- [ ] Payment processing for premium features
- [ ] Mobile app development

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request
## 🤝 Contributing

We welcome contributions from the Muslim tech community! Please see our [Contributing Guidelines](./CONTRIBUTING.md) for details on:
This project is licensed under the MIT License - see [LICENSE](LICENSE) file.
- Issue reporting
## 💬 Support

For support and questions:
- 📧 Email: support@nawaah.com
- 📱 Documentation: [./docs/](./docs/)
- 🐛 Issues: [GitHub Issues](https://github.com/nawaah-platform/nawaah/issues)

---

**Built with ❤️ for the Ummah** | [Website](https://nawaah.vercel.app/) | [Support](mailto:support@nawaah.com)

---

*"And among His signs is that He created for you mates from among yourselves, that you may dwell in tranquility with them, and He has put love and mercy between your hearts." - Quran 30:21*
```
