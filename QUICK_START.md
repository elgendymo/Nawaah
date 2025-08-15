# Quick Start Guide ⚡

> **Get Nawaah Platform running with Docker in ONE command**

## 🐳 **One-Command Docker Setup (Recommended)**

```bash
git clone <repository-url>
cd nawaah-platform
docker-compose up
```

**That's it!** Docker will:
- 🗄️ Create and setup SQLite database
- 📦 Install all npm packages (frontend & backend)
- 🚀 Start development servers
- ⚡ Handle hot-reload for code changes

**Visit**: http://localhost:3000

## 📋 **What Docker Does Automatically**

### **🔄 Complete Development Environment**
- **Database**: Creates SQLite database with test data
- **Dependencies**: Installs all npm packages automatically
- **Development Servers**: Starts both frontend (3000) and backend (3001)
- **Hot Reload**: File changes trigger automatic reloads
- **Health Checks**: Ensures services are running correctly

### **📦 Services Started**
- **Frontend**: Next.js dev server at http://localhost:3000
- **Backend**: Express API at http://localhost:3001
- **Database**: SQLite with pre-seeded test data

## 🧪 **Testing the Docker Setup**

### **Access Codes for Testing**
Use any of these codes to test registration:
- `DEV123` - General development
- `TEST456` - Testing purposes  
- `LOCAL789` - Local development
- `WELCOME001` - Welcome series

### **Quick Test Flow**
1. Wait for containers to start (first time takes 2-3 minutes)
2. Visit http://localhost:3000
3. Enter access code: `DEV123`
4. Enter email: `test@example.com`
5. Complete profile setup

## 🔧 **Docker Commands**

```bash
# Start all services (detached mode)
docker-compose up -d

# View logs
docker-compose logs -f

# Stop all services
docker-compose down

# Rebuild containers (after major changes)
docker-compose up --build

# Reset everything (containers + data)
docker-compose down -v && docker-compose up
```

## 📊 **Development Commands**

```bash
# Check service health
docker-compose ps

# Execute commands in running containers
docker-compose exec frontend npm run lint
docker-compose exec backend npm test

# Database operations
docker-compose exec backend npm run db:reset
docker-compose exec backend npm run db:seed
```

## 🆘 **Troubleshooting**

### **Common Issues**

1. **Containers not starting**
   ```bash
   docker-compose down
   docker system prune -f
   docker-compose up --build
   ```

2. **Database issues**
   ```bash
   # Reset database volume
   docker-compose down -v
   docker-compose up
   ```

3. **Port conflicts**
   ```bash
   # Kill processes using ports 3000/3001
   lsof -ti:3000,3001 | xargs kill -9
   docker-compose up
   ```

4. **Permission errors (Linux/Windows)**
   ```bash
   sudo chown -R $USER:$USER data/
   chmod 755 data/
   ```

## 📋 **Alternative: Manual Setup (if Docker unavailable)**

### **Prerequisites**
- Node.js 22.x or higher
- npm 10.x or higher

### **Manual Steps**
```bash
# Install dependencies
npm install
cd frontend && npm install
cd ../backend && npm install

# Setup database
mkdir -p data
cd backend && npm run db:setup

# Start development
cd .. && npm run dev
```

## 🔍 **Verifying the Setup**

### **Health Check URLs**
- Frontend: http://localhost:3000/api/health
- Backend: http://localhost:3001/health

### **Expected Output**
```bash
# When docker-compose up completes:
✅ nawaah-database  | Database ready at /data/identifier.sqlite
✅ nawaah-backend   | 🚀 Starting backend development server...
✅ nawaah-backend   | Server running on port 3001
✅ nawaah-frontend  | 🎨 Starting frontend development server...
✅ nawaah-frontend  | Ready on http://localhost:3000
```

## 🎯 **Why Docker for Local Development?**

- **🔧 Zero Configuration**: No Node.js version conflicts
- **📦 Isolated Environment**: Clean, reproducible setup
- **🚀 Instant Setup**: Works on any machine with Docker
- **🔄 Consistency**: Same environment for all developers
- **🗄️ Database Included**: SQLite automatically configured

## 📚 **Next Steps**

- **Development**: Read [Development Guide](./docs/DEVELOPMENT.md)
- **Architecture**: Understand the [Project Architecture](./docs/ARCHITECTURE.md)
- **Contributing**: Check [Contributing Guidelines](./CONTRIBUTING.md)
- **Deployment**: Follow [Deployment Guide](./docs/DEPLOYMENT.md)

## 💬 **Need Help?**

- 📧 **Email**: support@nawaah.com
- 🐛 **Issues**: [GitHub Issues](https://github.com/nawaah-platform/nawaah/issues)
- 📚 **Docs**: [./docs/](./docs/)

---

**Ready to build?** 🐳 Docker makes it easy!
