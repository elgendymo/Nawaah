# Contributing to Shajrah Match

## Welcome Contributors! 🌟

We welcome contributions from the Muslim tech community! This guide will help you get started with contributing to this faith-based marriage platform.

## 🎯 Our Mission

Shajrah Match is built to serve the Muslim community with Islamic principles at its core. All contributions should align with our values of:

- **Modesty and Privacy**: Protecting user data and maintaining Islamic guidelines
- **Community Focus**: Supporting local Muslim communities
- **Quality over Quantity**: Meaningful matches rather than casual browsing
- **Technical Excellence**: Clean, maintainable, and secure code

## 🚀 Getting Started

### 1. Fork and Clone
```bash
# Fork the repository on GitHub
git clone https://github.com/your-username/shajrah-match.git
cd shajrah-match
```

### 2. Set Up Development Environment
```bash
# Install dependencies
npm install
cd backend && npm install
cd ../frontend && npm install

# Set up environment variables
cd backend
cp .env.example .env
# Edit .env with your configuration

# Initialize database
npx prisma generate
npx prisma migrate dev
npm run seed
```

### 3. Create a Feature Branch
```bash
git checkout -b feature/your-feature-name
```

## 📋 Types of Contributions

### 🐛 Bug Reports
- Use GitHub Issues with the "bug" label
- Include steps to reproduce
- Provide environment details
- Include screenshots if applicable

### ✨ Feature Requests
- Use GitHub Issues with the "enhancement" label
- Explain the Islamic/community benefit
- Provide use case examples
- Consider existing functionality

### 🔧 Code Contributions
- Bug fixes
- Feature implementations
- Performance improvements
- Security enhancements
- Documentation updates

### 📚 Documentation
- API documentation
- User guides
- Developer setup guides
- Islamic compliance guidelines

## 🏗️ Development Guidelines

### Code Standards

#### TypeScript/JavaScript
```typescript
// Use descriptive names
const getUserMatches = async (userId: string) => {
  // Implementation
};

// Add proper types
interface MatchResult {
  id: string;
  compatibility: number;
  profile: UserProfile;
}

// Handle errors appropriately
try {
  const matches = await getMatches(userId);
  return matches;
} catch (error) {
  logger.error('Failed to get matches', { userId, error });
  throw new Error('Unable to retrieve matches');
}
```

#### React Components
```tsx
// Use functional components with TypeScript
interface MatchCardProps {
  match: Match;
  onDecision: (decision: 'interested' | 'not_interested') => void;
}

const MatchCard: React.FC<MatchCardProps> = ({ match, onDecision }) => {
  // Component implementation
};

export default MatchCard;
```

### Database Guidelines
- Always use Prisma for database operations
- Create migrations for schema changes
- Add proper indexes for performance
- Follow Islamic data handling principles

### API Design
```typescript
// RESTful endpoints
GET    /api/matches           // Get user's matches
POST   /api/matches/:id/decision  // Make match decision
GET    /api/profile          // Get user profile
PUT    /api/profile          // Update profile

// Consistent response format
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}
```

## 🔒 Islamic Compliance Guidelines

### Data Privacy
- Minimize data collection
- Respect gender interaction boundaries
- Implement proper access controls
- No casual browsing features

### Feature Requirements
- All features must support Islamic marriage principles
- No dating or casual relationship features
- Community oversight capabilities
- Guardian/Wali integration considerations

### Content Guidelines
- Appropriate language and imagery
- Islamic terminology when relevant
- Respectful user interactions
- No inappropriate content

## 🧪 Testing Requirements

### Before Submitting PR
```bash
# Run tests
npm test

# Check TypeScript compilation
npm run type-check

# Run linting
npm run lint

# Test database migrations
npx prisma migrate reset --force
npm run seed
```

### Test Categories
- **Unit Tests**: Individual functions and components
- **Integration Tests**: API endpoints and database operations
- **E2E Tests**: Complete user workflows
- **Security Tests**: Authentication and authorization

## 📝 Pull Request Process

### 1. Pre-submission Checklist
- [ ] Code follows style guidelines
- [ ] Tests pass locally
- [ ] Documentation updated
- [ ] Islamic compliance verified
- [ ] Security considerations reviewed
- [ ] Performance impact assessed

### 2. PR Description Template
```markdown
## Description
Brief description of changes and Islamic/community benefit.

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update
- [ ] Security improvement

## Islamic Compliance
- [ ] Respects privacy guidelines
- [ ] Supports community oversight
- [ ] No casual dating features
- [ ] Appropriate content

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests pass
- [ ] Manual testing completed

## Screenshots (if applicable)
Include screenshots for UI changes.
```

### 3. Review Process
- Code review by maintainers
- Islamic compliance verification
- Security assessment
- Community feedback (if needed)

## 🌍 Community Guidelines

### Communication
- Be respectful and professional
- Use appropriate Islamic greetings (As-salamu alaykum)
- Provide constructive feedback
- Support fellow contributors

### Collaboration
- Help newcomers get started
- Share Islamic tech expertise
- Contribute to discussions
- Participate in code reviews

## 🏷️ Issue Labels

- `bug` - Something isn't working
- `enhancement` - New feature request
- `islamic-compliance` - Islamic guidelines related
- `security` - Security improvements
- `documentation` - Documentation updates
- `good-first-issue` - Good for newcomers
- `help-wanted` - Community assistance needed
- `community-feature` - Community-specific functionality

## 📞 Getting Help

### Communication Channels
- **GitHub Issues**: Bug reports and feature requests
- **GitHub Discussions**: General questions and ideas
- **Email**: tech@shajrahmatch.com for sensitive matters

### Resources
- [Islamic Tech Ethics](./docs/ISLAMIC_COMPLIANCE.md)
- [Security Guidelines](./docs/SECURITY.md)
- [Architecture Overview](./docs/ARCHITECTURE.md)
- [API Documentation](./docs/API.md)

## 🙏 Recognition

Contributors will be recognized in:
- README.md contributors section
- Release notes for significant contributions
- Community showcases
- Islamic tech community networks

## 📄 Code of Conduct

### Our Standards
- Respectful communication
- Islamic values alignment
- Inclusive community building
- Professional collaboration
- Constructive feedback

### Enforcement
Violations of community standards will be addressed through:
1. Private discussion with maintainers
2. Public warning if needed
3. Temporary suspension for serious violations
4. Permanent ban for repeated violations

---

**JazakAllahu Khayran** for contributing to the Muslim community's technology needs!

*"Whoever does a good deed, it is as if he has done it for all of mankind." - Inspired by Quran 5:32*
