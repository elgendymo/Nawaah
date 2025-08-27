# Documentation Hub 📚

> **Complete documentation for Nawaah Platform**

## 🚀 **Getting Started**

### **New to Nawaah?**
- [🌟 Quick Start Guide](./development/QUICK_START.md) - Get running in 5 minutes
- [🏗️ Project Architecture](./ARCHITECTURE.md) - System overview
- [💻 Development Setup](./DEVELOPMENT.md) - Complete dev guide

### **Deployment**
- [☁️ Deployment Guide](./DEPLOYMENT.md) - All deployment options
- [⚡ Vercel Deployment](./deployment/VERCEL_DEPLOYMENT.md) - Primary platform
- [🐳 Docker Deployment](./deployment/DOCKER_DEPLOYMENT.md) - Self-hosted option
- [🚀 Production Deployment](./deployment/PRODUCTION_DEPLOYMENT.md) - Production setup guide

## 🔧 **Technical Documentation**

### **Backend Development**
- [🔐 Authentication System](./AUTHENTICATION.md) - JWT & security
- [🗄️ Database Schema](./DATABASE.md) - SQLite & Supabase
- [🛡️ Security Implementation](./SECURITY.md) - Security practices

### **Frontend Development**
- [🎨 UI Guidelines](./UI_GUIDELINES.md) - Design system
- [⚛️ Component Architecture](./COMPONENTS.md) - React patterns
- [📱 Mobile Optimization](./MOBILE.md) - Responsive design

## 🧪 **Testing & Quality**

### **Testing Strategy**
- [🧪 Testing Guide](./TESTING.md) - All testing approaches
- [🔒 Security Testing](./SECURITY_TESTING.md) - Security validation
- [♿ Accessibility Testing](./ACCESSIBILITY.md) - A11y compliance

### **Code Quality**
- [📋 Code Standards](./CODE_STANDARDS.md) - Style guidelines
- [🔍 Code Review](./CODE_REVIEW.md) - Review process
- [📊 Performance](./PERFORMANCE.md) - Optimization guide

## 🚀 **Operations**

### **Deployment & DevOps**
- [🔄 CI/CD Pipeline](./CICD.md) - Automation workflows
- [📊 Monitoring](./MONITORING.md) - Health & performance
- [🚨 Troubleshooting](./TROUBLESHOOTING.md) - Common issues

### **Database Management**
- [🗄️ SQLite Connection Guide](./SQLITE_CONNECTION_GUIDE.md) - Local DB
- [☁️ Supabase Setup](./SUPABASE_SETUP.md) - Production DB
- [🔄 Migrations](./MIGRATIONS.md) - Schema changes

## 🤝 **Contributing**

### **Community Guidelines**
- [🤝 Contributing Guide](./community/CONTRIBUTING.md) - How to contribute
- [📋 Code of Conduct](./community/CODE_OF_CONDUCT.md) - Community standards
- [🐛 Issue Templates](../.github/ISSUE_TEMPLATE/) - Bug reporting

### **Development Process**
- [🔀 Git Workflow](./GIT_WORKFLOW.md) - Branching strategy
- [📝 Pull Request Guide](./PR_GUIDE.md) - PR process
- [🏷️ Release Process](./RELEASES.md) - Version management

## 📖 **API Documentation**

### **Authentication APIs**
```
POST /api/auth/verify-code    # Verify access code
POST /api/auth/register       # User registration  
POST /api/auth/login          # User login
POST /api/auth/refresh        # Token refresh
POST /api/auth/logout         # User logout
```

### **Profile APIs**
```
GET  /api/profile            # Get user profile
POST /api/profile/phase1     # Save basic profile
POST /api/profile/phase2     # Save detailed profile
GET  /api/profile/status     # Profile completion status
```

### **Matching APIs**
```
GET  /api/matches            # Get potential matches
POST /api/matches/:id/decision # Like/pass decision
GET  /api/matches/history    # Match history
GET  /api/matches/cooldown   # Cooldown status
```

## 🔗 **External Resources**

### **Technologies Used**
- [Next.js 15](https://nextjs.org/docs) - React framework
- [TypeScript 5](https://www.typescriptlang.org/docs/) - Type safety
- [Tailwind CSS](https://tailwindcss.com/docs) - Styling
- [Supabase](https://supabase.com/docs) - Database & auth
- [Vercel](https://vercel.com/docs) - Deployment platform

### **Islamic Development Resources**
- [Islamic Design Principles](./ISLAMIC_DESIGN.md) - UI/UX guidelines
- [Halal Development Practices](./HALAL_DEVELOPMENT.md) - Code ethics
- [Community Guidelines](./COMMUNITY.md) - Platform values

## 📊 **Project Status**

### **Current Version**: 2.0.0
- ✅ **Core Features**: Authentication, profiles, access codes
- 🚧 **In Progress**: Advanced matching algorithm
- 📋 **Planned**: Real-time messaging, mobile app

### **Documentation Status**
- ✅ **Setup & Development**: Complete
- ✅ **Deployment**: Complete  
- ✅ **API Reference**: Complete
- 🚧 **Advanced Topics**: In progress
- 📋 **Mobile Development**: Planned

## 🆘 **Support**

- **📧 General Support**: support@nawaah.com
- **🐛 Bug Reports**: [GitHub Issues](https://github.com/nawaah-platform/nawaah/issues)
- **💡 Feature Requests**: [GitHub Discussions](https://github.com/nawaah-platform/nawaah/discussions)
- **📚 Documentation Issues**: docs@nawaah.com

---

**Need something specific?** Use the search function or browse by category above. 

*Last updated: January 2025*
