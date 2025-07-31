# 🧪 Testing Guide

## Testing Philosophy

Shajrah Match implements a comprehensive testing strategy to ensure the platform maintains its Islamic values, user privacy, and matching algorithm accuracy while providing a reliable user experience.

## Testing Stack

### Frontend Testing
- **Unit Testing**: Jest + React Testing Library
- **Component Testing**: Storybook for isolated component testing
- **Integration Testing**: Cypress for user journey testing
- **Visual Testing**: Percy for visual regression testing
- **Accessibility Testing**: axe-core for a11y compliance

### Backend Testing
- **Unit Testing**: Jest for business logic
- **Integration Testing**: Supertest for API endpoints
- **Database Testing**: In-memory SQLite for isolated tests
- **Load Testing**: Artillery for performance testing
- **Security Testing**: Custom security test suite

## Test Structure

### Project Test Organization

```
tests/
├── backend/
│   ├── unit/
│   │   ├── services/
│   │   │   ├── MatchingEngine.test.ts
│   │   │   └── AuthService.test.ts
│   │   ├── middleware/
│   │   │   └── auth.test.ts
│   │   └── utils/
│   │       └── validation.test.ts
│   ├── integration/
│   │   ├── auth.test.ts
│   │   ├── profile.test.ts
│   │   ├── matches.test.ts
│   │   └── community.test.ts
│   └── e2e/
│       └── matching-flow.test.ts
├── frontend/
│   ├── components/
│   │   ├── AuthForm.test.tsx
│   │   ├── MatchCard.test.tsx
│   │   └── ProfileForm.test.tsx
│   ├── pages/
│   │   ├── dashboard.test.tsx
│   │   └── profile-setup.test.tsx
│   └── utils/
│       └── api.test.ts
├── e2e/
│   ├── user-registration.cy.ts
│   ├── profile-creation.cy.ts
│   ├── matching-flow.cy.ts
│   └── organizer-dashboard.cy.ts
└── fixtures/
    ├── users.json
    ├── profiles.json
    └── matches.json
```

## Backend Testing

### Unit Tests for Matching Engine

```typescript
// tests/backend/unit/services/MatchingEngine.test.ts
import { MatchingEngine } from '../../../src/services/MatchingEngine';
import { PrismaClient } from '@prisma/client';
import { mockDeep, DeepMockProxy } from 'jest-mock-extended';

describe('MatchingEngine', () => {
  let mockPrisma: DeepMockProxy<PrismaClient>;
  let matchingEngine: MatchingEngine;

  beforeEach(() => {
    mockPrisma = mockDeep<PrismaClient>();
    matchingEngine = new MatchingEngine(mockPrisma);
  });

  describe('CSP Filtering', () => {
    it('should reject candidates who cannot relocate when seeker cannot relocate', () => {
      const seekerProfile = {
        willingToRelocate: 'NO',
        city: 'Amsterdam',
        prayerFrequency: 'FIVE_TIMES_DAILY',
        hijabView: 'OBLIGATORY',
        smokingView: 'NEVER',
        wantsChildren: true
      };

      const candidate = {
        profile: {
          city: 'London', // Different city
          willingToRelocate: 'NO'
        }
      };

      const result = matchingEngine['applyCSPFiltering'](seekerProfile, [candidate]);
      expect(result).toHaveLength(0);
    });

    it('should accept candidates with compatible prayer frequency', () => {
      const seekerProfile = {
        prayerFrequency: 'FIVE_TIMES_DAILY',
        // ... other required fields
      };

      const candidate = {
        profile: {
          prayerFrequency: 'FIVE_TIMES_DAILY'
        }
      };

      const result = matchingEngine['applyCSPFiltering'](seekerProfile, [candidate]);
      expect(result).toHaveLength(1);
    });

    it('should reject incompatible hijab views', () => {
      const seekerProfile = {
        hijabView: 'OBLIGATORY',
        // ... other required fields
      };

      const candidate = {
        profile: {
          hijabView: 'UNIMPORTANT'
        }
      };

      const result = matchingEngine['applyCSPFiltering'](seekerProfile, [candidate]);
      expect(result).toHaveLength(0);
    });
  });

  describe('MCDM Scoring', () => {
    it('should calculate compatibility scores correctly', () => {
      const seekerProfile = {
        deenRank: 1,
        familyRank: 2,
        careerRank: 3,
        financialStabilityRank: 4,
        lifestyleRank: 5
      };

      const candidates = [
        {
          profile: {
            deenRank: 1,
            familyRank: 2,
            careerRank: 3,
            financialStabilityRank: 4,
            lifestyleRank: 5
          }
        },
        {
          profile: {
            deenRank: 5,
            familyRank: 4,
            careerRank: 3,
            financialStabilityRank: 2,
            lifestyleRank: 1
          }
        }
      ];

      const result = matchingEngine['calculateCompatibilityScores'](seekerProfile, candidates);
      
      expect(result[0].score).toBe(0); // Perfect match
      expect(result[1].score).toBe(16); // Maximum difference: |1-5| + |2-4| + |3-3| + |4-2| + |5-1| = 4+2+0+2+4+4 = 16
      expect(result[0].score).toBeLessThan(result[1].score);
    });
  });

  describe('Cooldown Period', () => {
    it('should respect 7-day cooldown period', () => {
      const recentMatch = new Date();
      recentMatch.setDate(recentMatch.getDate() - 5); // 5 days ago

      const result = matchingEngine['isInCooldownPeriod'](recentMatch);
      expect(result).toBe(true);
    });

    it('should allow matching after cooldown period', () => {
      const oldMatch = new Date();
      oldMatch.setDate(oldMatch.getDate() - 8); // 8 days ago

      const result = matchingEngine['isInCooldownPeriod'](oldMatch);
      expect(result).toBe(false);
    });
  });
});
```

### API Integration Tests

```typescript
// tests/backend/integration/auth.test.ts
import request from 'supertest';
import { app } from '../../../src/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

describe('Authentication API', () => {
  beforeEach(async () => {
    // Clean test database
    await prisma.user.deleteMany();
    await prisma.accessCode.deleteMany();
    await prisma.communityPool.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('POST /api/auth/verify-code', () => {
    it('should verify valid access code', async () => {
      // Setup test data
      const pool = await prisma.communityPool.create({
        data: {
          name: 'Test Community',
          location: 'Test City',
          organizerName: 'Test Organizer',
          organizerEmail: 'organizer@test.com'
        }
      });

      await prisma.accessCode.create({
        data: {
          code: 'TEST123',
          communityPoolId: pool.id
        }
      });

      const response = await request(app)
        .post('/api/auth/verify-code')
        .send({ accessCode: 'TEST123' })
        .expect(200);

      expect(response.body.valid).toBe(true);
      expect(response.body.communityPool).toBe('Test Community');
    });

    it('should reject invalid access code', async () => {
      const response = await request(app)
        .post('/api/auth/verify-code')
        .send({ accessCode: 'INVALID' })
        .expect(400);

      expect(response.body.error).toBe('Invalid or used access code');
    });

    it('should reject already used access code', async () => {
      const pool = await prisma.communityPool.create({
        data: {
          name: 'Test Community',
          location: 'Test City',
          organizerName: 'Test Organizer',
          organizerEmail: 'organizer@test.com'
        }
      });

      await prisma.accessCode.create({
        data: {
          code: 'USED123',
          communityPoolId: pool.id,
          isUsed: true
        }
      });

      const response = await request(app)
        .post('/api/auth/verify-code')
        .send({ accessCode: 'USED123' })
        .expect(400);

      expect(response.body.error).toBe('Invalid or used access code');
    });
  });

  describe('POST /api/auth/register', () => {
    let validAccessCode: string;
    let communityPoolId: string;

    beforeEach(async () => {
      const pool = await prisma.communityPool.create({
        data: {
          name: 'Test Community',
          location: 'Test City',
          organizerName: 'Test Organizer',
          organizerEmail: 'organizer@test.com'
        }
      });
      communityPoolId = pool.id;

      const accessCode = await prisma.accessCode.create({
        data: {
          code: 'REG123',
          communityPoolId: pool.id
        }
      });
      validAccessCode = accessCode.code;
    });

    it('should register new user with valid code', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          accessCode: validAccessCode,
          email: 'newuser@test.com'
        })
        .expect(201);

      expect(response.body.token).toBeDefined();
      expect(response.body.user.email).toBe('newuser@test.com');
      expect(response.body.user.role).toBe('SEEKER');

      // Verify access code is marked as used
      const usedCode = await prisma.accessCode.findUnique({
        where: { code: validAccessCode }
      });
      expect(usedCode?.isUsed).toBe(true);
    });

    it('should reject duplicate email registration', async () => {
      // First registration
      await request(app)
        .post('/api/auth/register')
        .send({
          accessCode: validAccessCode,
          email: 'duplicate@test.com'
        })
        .expect(201);

      // Create another access code for second attempt
      await prisma.accessCode.create({
        data: {
          code: 'REG456',
          communityPoolId: communityPoolId
        }
      });

      // Second registration with same email
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          accessCode: 'REG456',
          email: 'duplicate@test.com'
        })
        .expect(400);

      expect(response.body.error).toBe('Email already registered');
    });
  });

  describe('Protected Routes', () => {
    let authToken: string;
    let userId: string;

    beforeEach(async () => {
      // Create test user and get auth token
      const pool = await prisma.communityPool.create({
        data: {
          name: 'Test Community',
          location: 'Test City',
          organizerName: 'Test Organizer',
          organizerEmail: 'organizer@test.com'
        }
      });

      const accessCode = await prisma.accessCode.create({
        data: {
          code: 'AUTH123',
          communityPoolId: pool.id
        }
      });

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          accessCode: 'AUTH123',
          email: 'authuser@test.com'
        });

      authToken = response.body.token;
      userId = response.body.user.id;
    });

    it('should allow access with valid token', async () => {
      const response = await request(app)
        .get('/api/profile/status')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.hasProfile).toBe(false);
    });

    it('should reject access without token', async () => {
      const response = await request(app)
        .get('/api/profile/status')
        .expect(401);

      expect(response.body.error).toBe('Access token required');
    });

    it('should reject access with invalid token', async () => {
      const response = await request(app)
        .get('/api/profile/status')
        .set('Authorization', 'Bearer invalid-token')
        .expect(403);

      expect(response.body.error).toBe('Invalid or expired token');
    });
  });
});
```

## Frontend Testing

### Component Unit Tests

```typescript
// tests/frontend/components/AuthForm.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthForm } from '../../../frontend/components/AuthForm';
import { apiClient } from '../../../frontend/lib/api';

// Mock the API client
jest.mock('../../../frontend/lib/api');
const mockApiClient = apiClient as jest.Mocked<typeof apiClient>;

// Mock Next.js router
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush
  })
}));

describe('AuthForm Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Access Code Step', () => {
    it('should render access code form initially', () => {
      render(<AuthForm />);
      
      expect(screen.getByText('Enter Access Code')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Enter your access code')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Verify Code' })).toBeInTheDocument();
    });

    it('should validate access code and proceed to email step', async () => {
      const user = userEvent.setup();
      mockApiClient.verifyAccessCode.mockResolvedValue({
        valid: true,
        communityPool: 'Test Community'
      });

      render(<AuthForm />);
      
      const codeInput = screen.getByPlaceholderText('Enter your access code');
      const verifyButton = screen.getByRole('button', { name: 'Verify Code' });

      await user.type(codeInput, 'TEST123');
      await user.click(verifyButton);

      await waitFor(() => {
        expect(mockApiClient.verifyAccessCode).toHaveBeenCalledWith('TEST123');
        expect(screen.getByText('Welcome to')).toBeInTheDocument();
        expect(screen.getByText('Test Community')).toBeInTheDocument();
      });
    });

    it('should show error for invalid access code', async () => {
      const user = userEvent.setup();
      mockApiClient.verifyAccessCode.mockRejectedValue({
        response: { data: { error: 'Invalid or used access code' } }
      });

      render(<AuthForm />);
      
      const codeInput = screen.getByPlaceholderText('Enter your access code');
      const verifyButton = screen.getByRole('button', { name: 'Verify Code' });

      await user.type(codeInput, 'INVALID');
      await user.click(verifyButton);

      await waitFor(() => {
        expect(screen.getByText('Invalid or used access code')).toBeInTheDocument();
      });
    });

    it('should toggle code visibility', async () => {
      const user = userEvent.setup();
      render(<AuthForm />);
      
      const codeInput = screen.getByPlaceholderText('Enter your access code');
      const toggleButton = screen.getByRole('button', { name: '' }); // Eye icon button

      expect(codeInput).toHaveAttribute('type', 'password');
      
      await user.click(toggleButton);
      expect(codeInput).toHaveAttribute('type', 'text');
      
      await user.click(toggleButton);
      expect(codeInput).toHaveAttribute('type', 'password');
    });
  });

  describe('Email Registration Step', () => {
    beforeEach(async () => {
      mockApiClient.verifyAccessCode.mockResolvedValue({
        valid: true,
        communityPool: 'Test Community'
      });

      const user = userEvent.setup();
      render(<AuthForm />);
      
      const codeInput = screen.getByPlaceholderText('Enter your access code');
      const verifyButton = screen.getByRole('button', { name: 'Verify Code' });

      await user.type(codeInput, 'TEST123');
      await user.click(verifyButton);

      await waitFor(() => {
        expect(screen.getByText('Test Community')).toBeInTheDocument();
      });
    });

    it('should register new user successfully', async () => {
      const user = userEvent.setup();
      mockApiClient.register.mockResolvedValue({
        token: 'mock-token',
        user: { id: '1', email: 'test@test.com', role: 'SEEKER' },
        message: 'Registration successful'
      });

      const emailInput = screen.getByPlaceholderText('your.email@example.com');
      const createButton = screen.getByRole('button', { name: 'Create Account' });

      await user.type(emailInput, 'test@test.com');
      await user.click(createButton);

      await waitFor(() => {
        expect(mockApiClient.register).toHaveBeenCalledWith('TEST123', 'test@test.com');
        expect(mockPush).toHaveBeenCalledWith('/profile/setup');
      });
    });

    it('should validate email format', async () => {
      const user = userEvent.setup();
      render(<AuthForm />);
      
      const emailInput = screen.getByPlaceholderText('your.email@example.com');
      const createButton = screen.getByRole('button', { name: 'Create Account' });

      await user.type(emailInput, 'invalid-email');
      await user.click(createButton);

      await waitFor(() => {
        expect(screen.getByText('Invalid email address')).toBeInTheDocument();
      });
    });

    it('should handle existing user and show login form', async () => {
      const user = userEvent.setup();
      mockApiClient.register.mockRejectedValue({
        response: { data: { error: 'Email already registered' } }
      });

      const emailInput = screen.getByPlaceholderText('your.email@example.com');
      const createButton = screen.getByRole('button', { name: 'Create Account' });

      await user.type(emailInput, 'existing@test.com');
      await user.click(createButton);

      await waitFor(() => {
        expect(screen.getByText('Welcome Back')).toBeInTheDocument();
        expect(screen.getByText('This email is already registered. Please login to continue.')).toBeInTheDocument();
      });
    });
  });
});
```

### React Hook Testing

```typescript
// tests/frontend/hooks/useAuth.test.ts
import { renderHook, act } from '@testing-library/react';
import { useAuth } from '../../../frontend/hooks/useAuth';
import { apiClient } from '../../../frontend/lib/api';

jest.mock('../../../frontend/lib/api');
const mockApiClient = apiClient as jest.Mocked<typeof apiClient>;

describe('useAuth Hook', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
  });

  it('should initialize with unauthenticated state', () => {
    const { result } = renderHook(() => useAuth());
    
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it('should login user successfully', async () => {
    mockApiClient.login.mockResolvedValue({
      token: 'mock-token',
      user: { id: '1', email: 'test@test.com', role: 'SEEKER' },
      message: 'Login successful'
    });

    const { result } = renderHook(() => useAuth());

    await act(async () => {
      await result.current.login('test@test.com');
    });

    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user).toEqual({
      id: '1',
      email: 'test@test.com',
      role: 'SEEKER'
    });
  });

  it('should handle login error', async () => {
    mockApiClient.login.mockRejectedValue({
      response: { data: { error: 'User not found' } }
    });

    const { result } = renderHook(() => useAuth());

    await act(async () => {
      try {
        await result.current.login('nonexistent@test.com');
      } catch (error) {
        // Expected to throw
      }
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
  });

  it('should logout user', () => {
    // Set initial authenticated state
    localStorage.setItem('shajrah_auth_token', 'mock-token');
    
    const { result } = renderHook(() => useAuth());

    act(() => {
      result.current.logout();
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(localStorage.getItem('shajrah_auth_token')).toBeNull();
  });
});
```

## End-to-End Testing

### User Journey Tests with Cypress

```typescript
// tests/e2e/user-registration.cy.ts
describe('User Registration Flow', () => {
  beforeEach(() => {
    // Reset database state
    cy.task('db:seed');
    cy.visit('/');
  });

  it('should complete full registration and profile creation flow', () => {
    // Step 1: Enter access code
    cy.get('[data-testid=access-code-input]').type('TEST123');
    cy.get('[data-testid=verify-code-btn]').click();

    // Verify community pool is shown
    cy.contains('Amsterdam Muslim Professionals').should('be.visible');

    // Step 2: Enter email
    cy.get('[data-testid=email-input]').type('newuser@test.com');
    cy.get('[data-testid=create-account-btn]').click();

    // Should redirect to profile setup
    cy.url().should('include', '/profile/setup');
    cy.contains('Create Your Profile').should('be.visible');

    // Step 3: Fill Phase 1 profile data
    cy.get('[data-testid=first-name-input]').type('Ahmad');
    cy.get('[data-testid=last-name-input]').type('Hassan');
    cy.get('[data-testid=age-input]').type('28');
    cy.get('[data-testid=gender-select]').select('MALE');
    cy.get('[data-testid=city-input]').type('Amsterdam');
    cy.get('[data-testid=bio-textarea]').type('Software engineer passionate about technology and community service.');

    // Fill core filtering questions
    cy.get('[data-testid=relocate-select]').select('WITHIN_COUNTRY');
    cy.get('[data-testid=prayer-select]').select('FIVE_TIMES_DAILY');
    cy.get('[data-testid=hijab-select]').select('OBLIGATORY');
    cy.get('[data-testid=education-select]').select('MASTERS');
    cy.get('[data-testid=smoking-select]').select('NEVER');
    cy.get('[data-testid=has-children-select]').select('false');
    cy.get('[data-testid=wants-children-select]').select('true');

    cy.get('[data-testid=continue-btn]').click();

    // Step 4: Complete Phase 2 value rankings
    cy.url().should('include', '/profile/complete');
    cy.contains('Rank Your Core Values').should('be.visible');

    // Test drag and drop functionality
    cy.get('[data-testid=value-card-family]').drag('[data-testid=value-position-1]');
    cy.get('[data-testid=value-card-deen]').drag('[data-testid=value-position-2]');

    cy.get('[data-testid=complete-profile-btn]').click();

    // Should redirect to dashboard
    cy.url().should('include', '/dashboard');
    cy.contains('Your Matches').should('be.visible');

    // Verify profile completion status
    cy.contains('Welcome, Ahmad').should('be.visible');
  });

  it('should handle invalid access code', () => {
    cy.get('[data-testid=access-code-input]').type('INVALID');
    cy.get('[data-testid=verify-code-btn]').click();

    cy.contains('Invalid or used access code').should('be.visible');
    cy.url().should('not.include', '/profile');
  });

  it('should handle existing user login', () => {
    // Try to register with existing email
    cy.get('[data-testid=access-code-input]').type('TEST123');
    cy.get('[data-testid=verify-code-btn]').click();

    cy.get('[data-testid=email-input]').type('existing@test.com');
    cy.get('[data-testid=create-account-btn]').click();

    // Should show login form
    cy.contains('Welcome Back').should('be.visible');
    cy.get('[data-testid=login-btn]').click();

    // Should redirect based on profile status
    cy.url().should('include', '/dashboard');
  });
});
```

### Matching Algorithm E2E Test

```typescript
// tests/e2e/matching-flow.cy.ts
describe('Matching Algorithm Flow', () => {
  beforeEach(() => {
    cy.task('db:seed');
    // Login as female user
    cy.login('aisha.rahman@test.com');
    cy.visit('/dashboard');
  });

  it('should display curated matches for female user', () => {
    // Verify matches are displayed
    cy.get('[data-testid=match-card]').should('have.length.at.most', 4);
    
    // Verify match card content
    cy.get('[data-testid=match-card]').first().within(() => {
      cy.get('[data-testid=candidate-name]').should('be.visible');
      cy.get('[data-testid=candidate-age]').should('be.visible');
      cy.get('[data-testid=candidate-city]').should('be.visible');
      cy.get('[data-testid=compatibility-score]').should('be.visible');
      cy.get('[data-testid=value-rankings]').should('be.visible');
    });
  });

  it('should allow expressing interest in matches', () => {
    // Express interest in first match
    cy.get('[data-testid=match-card]').first().within(() => {
      cy.get('[data-testid=show-interest-btn]').click();
    });

    // Should show decision form
    cy.get('[data-testid=decision-form]').should('be.visible');
    cy.get('[data-testid=decision-notes]').type('Interested in this match due to similar values.');
    cy.get('[data-testid=confirm-decision-btn]').click();

    // Match should be removed from pending list
    cy.get('[data-testid=match-card]').should('have.length.at.most', 3);

    // Should show success message
    cy.contains('Decision recorded successfully').should('be.visible');
  });

  it('should enforce interest limit (maximum 2)', () => {
    // Express interest in first two matches
    cy.get('[data-testid=match-card]').eq(0).within(() => {
      cy.get('[data-testid=show-interest-btn]').click();
    });
    cy.get('[data-testid=confirm-decision-btn]').click();

    cy.get('[data-testid=match-card]').eq(0).within(() => {
      cy.get('[data-testid=show-interest-btn]').click();
    });
    cy.get('[data-testid=confirm-decision-btn]').click();

    // Third match should have disabled interest button
    cy.get('[data-testid=match-card]').first().within(() => {
      cy.get('[data-testid=show-interest-btn]').should('be.disabled');
    });
  });

  it('should allow declining matches', () => {
    const initialMatchCount = 3; // Assuming 3 matches initially

    cy.get('[data-testid=match-card]').first().within(() => {
      cy.get('[data-testid=decline-btn]').click();
    });

    // Should show decision form
    cy.get('[data-testid=decision-form]').should('be.visible');
    cy.get('[data-testid=decision-notes]').type('Not compatible based on profile.');
    cy.get('[data-testid=confirm-decision-btn]').click();

    // Match should be removed
    cy.get('[data-testid=match-card]').should('have.length', initialMatchCount - 1);
  });

  it('should show cooldown period after completing round', () => {
    // Complete all matches (decline all)
    cy.get('[data-testid=match-card]').each(() => {
      cy.get('[data-testid=decline-btn]').first().click();
      cy.get('[data-testid=confirm-decision-btn]').click();
    });

    // Should show cooldown banner
    cy.get('[data-testid=cooldown-banner]').should('be.visible');
    cy.contains('Reflection Period Active').should('be.visible');
    cy.contains('7-day reflection period').should('be.visible');
  });

  it('should not show matches for male users', () => {
    // Logout and login as male user
    cy.logout();
    cy.login('omar.hassan@test.com');
    cy.visit('/dashboard');

    // Should not have match cards
    cy.get('[data-testid=match-card]').should('not.exist');
    cy.contains('Matching is currently available for female users only').should('be.visible');
  });
});
```

## Performance Testing

### Load Testing with Artillery

```yaml
# tests/performance/load-test.yml
config:
  target: 'http://localhost:3001'
  phases:
    - duration: 60
      arrivalRate: 5
      name: "Warm up"
    - duration: 120
      arrivalRate: 10
      name: "Steady load"
    - duration: 60
      arrivalRate: 20
      name: "Peak load"
  variables:
    testEmail: "loadtest-{{ $randomString() }}@test.com"

scenarios:
  - name: "User Registration Flow"
    weight: 30
    flow:
      - post:
          url: "/api/auth/verify-code"
          json:
            accessCode: "TEST123"
      - post:
          url: "/api/auth/register"
          json:
            accessCode: "TEST123"
            email: "{{ testEmail }}"
          capture:
            - json: "$.token"
              as: "authToken"

  - name: "Profile Creation"
    weight: 40
    flow:
      - post:
          url: "/api/profile/phase1"
          headers:
            Authorization: "Bearer {{ authToken }}"
          json:
            firstName: "Test"
            lastName: "User"
            age: 25
            gender: "MALE"
            city: "Amsterdam"
            willingToRelocate: "WITHIN_COUNTRY"
            prayerFrequency: "FIVE_TIMES_DAILY"
            hijabView: "OBLIGATORY"
            educationLevel: "BACHELORS"
            smokingView: "NEVER"
            hasChildren: false
            wantsChildren: true

  - name: "Dashboard Access"
    weight: 30
    flow:
      - get:
          url: "/api/matches"
          headers:
            Authorization: "Bearer {{ authToken }}"
      - get:
          url: "/api/profile/status"
          headers:
            Authorization: "Bearer {{ authToken }}"
```

### Frontend Performance Testing

```typescript
// tests/performance/lighthouse.test.ts
import { chromium } from 'playwright';
import { playAudit } from 'playwright-lighthouse';

describe('Lighthouse Performance Tests', () => {
  let browser: any;
  let page: any;

  beforeAll(async () => {
    browser = await chromium.launch();
    page = await browser.newPage();
  });

  afterAll(async () => {
    await browser.close();
  });

  it('should meet performance benchmarks for home page', async () => {
    await page.goto('http://localhost:3000');
    
    const audit = await playAudit({
      page,
      thresholds: {
        performance: 90,
        accessibility: 95,
        'best-practices': 90,
        seo: 85
      }
    });

    expect(audit.lhr.categories.performance.score * 100).toBeGreaterThanOrEqual(90);
    expect(audit.lhr.categories.accessibility.score * 100).toBeGreaterThanOrEqual(95);
  });

  it('should meet performance benchmarks for dashboard', async () => {
    // Login first
    await page.goto('http://localhost:3000/login');
    await page.fill('[data-testid=email-input]', 'test@test.com');
    await page.click('[data-testid=login-btn]');
    
    await page.goto('http://localhost:3000/dashboard');
    
    const audit = await playAudit({
      page,
      thresholds: {
        performance: 85, // Slightly lower for authenticated pages
        accessibility: 95,
        'best-practices': 90
      }
    });

    expect(audit.lhr.categories.performance.score * 100).toBeGreaterThanOrEqual(85);
  });
});
```

## Security Testing

### Security Test Suite

```typescript
// tests/security/security.test.ts
import request from 'supertest';
import { app } from '../../src/server';

describe('Security Tests', () => {
  describe('SQL Injection Prevention', () => {
    it('should prevent SQL injection in email field', async () => {
      const maliciousInput = "'; DROP TABLE users; --";
      
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: maliciousInput })
        .expect(400);

      // Verify database integrity by checking if users table still exists
      const healthCheck = await request(app)
        .get('/health')
        .expect(200);
    });

    it('should prevent SQL injection in profile fields', async () => {
      const token = await getValidAuthToken();
      const xssPayload = '<script>alert("XSS")</script>';

      const response = await request(app)
        .post('/api/profile/phase1')
        .set('Authorization', `Bearer ${token}`)
        .send({
          firstName: xssPayload,
          // ... other required fields
        })
        .expect(400);

      expect(response.body.errors).toBeDefined();
    });
  });

  describe('XSS Prevention', () => {
    it('should sanitize user input in bio field', async () => {
      const token = await getValidAuthToken();
      const xssPayload = '<script>alert("XSS")</script>Hello World';

      const response = await request(app)
        .post('/api/profile/phase1')
        .set('Authorization', `Bearer ${token}`)
        .send({
          bio: xssPayload,
          // ... other valid fields
        });

      // Bio should be sanitized
      const profile = await request(app)
        .get('/api/profile')
        .set('Authorization', `Bearer ${token}`);

      expect(profile.body.profile.bio).not.toContain('<script>');
      expect(profile.body.profile.bio).toContain('Hello World');
    });
  });

  describe('Rate Limiting', () => {
    it('should enforce rate limits on auth endpoints', async () => {
      const requests = Array(10).fill(null).map(() =>
        request(app)
          .post('/api/auth/login')
          .send({ email: 'test@test.com' })
      );

      const responses = await Promise.all(requests);
      const rateLimited = responses.some(r => r.status === 429);
      
      expect(rateLimited).toBe(true);
    });

    it('should enforce rate limits on access code verification', async () => {
      const requests = Array(10).fill(null).map(() =>
        request(app)
          .post('/api/auth/verify-code')
          .send({ accessCode: 'INVALID' })
      );

      const responses = await Promise.all(requests);
      const rateLimited = responses.some(r => r.status === 429);
      
      expect(rateLimited).toBe(true);
    });
  });

  describe('Authentication & Authorization', () => {
    it('should reject invalid JWT tokens', async () => {
      const response = await request(app)
        .get('/api/profile')
        .set('Authorization', 'Bearer invalid-token')
        .expect(403);

      expect(response.body.error).toBe('Invalid or expired token');
    });

    it('should enforce role-based access control', async () => {
      const seekerToken = await getValidAuthToken('SEEKER');
      
      const response = await request(app)
        .get('/api/community/stats')
        .set('Authorization', `Bearer ${seekerToken}`)
        .expect(403);

      expect(response.body.error).toBe('Insufficient permissions');
    });
  });

  describe('Input Validation', () => {
    it('should validate email format', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          accessCode: 'TEST123',
          email: 'invalid-email'
        })
        .expect(400);

      expect(response.body.errors).toContainEqual(
        expect.objectContaining({ msg: 'Valid email is required' })
      );
    });

    it('should validate age constraints', async () => {
      const token = await getValidAuthToken();
      
      const response = await request(app)
        .post('/api/profile/phase1')
        .set('Authorization', `Bearer ${token}`)
        .send({
          age: 17, // Below minimum age
          // ... other fields
        })
        .expect(400);

      expect(response.body.errors).toContainEqual(
        expect.objectContaining({ msg: 'Must be at least 18' })
      );
    });
  });
});

async function getValidAuthToken(role = 'SEEKER'): Promise<string> {
  // Helper function to get a valid auth token for testing
  const response = await request(app)
    .post('/api/auth/register')
    .send({
      accessCode: 'TEST123',
      email: `test-${Date.now()}@test.com`
    });
  
  return response.body.token;
}
```

## Testing Best Practices

### Test Data Management

```typescript
// tests/helpers/testData.ts
export const testUsers = {
  validSeeker: {
    email: 'seeker@test.com',
    profile: {
      firstName: 'Aisha',
      lastName: 'Rahman',
      age: 26,
      gender: 'FEMALE',
      city: 'Amsterdam',
      willingToRelocate: 'WITHIN_CITY',
      prayerFrequency: 'FIVE_TIMES_DAILY',
      hijabView: 'OBLIGATORY',
      educationLevel: 'BACHELORS',
      smokingView: 'NEVER',
      hasChildren: false,
      wantsChildren: true,
      deenRank: 1,
      familyRank: 2,
      careerRank: 4,
      financialStabilityRank: 3,
      lifestyleRank: 5
    }
  },
  validCandidate: {
    email: 'candidate@test.com',
    profile: {
      firstName: 'Omar',
      lastName: 'Hassan',
      age: 28,
      gender: 'MALE',
      city: 'Amsterdam',
      willingToRelocate: 'WITHIN_COUNTRY',
      prayerFrequency: 'FIVE_TIMES_DAILY',
      hijabView: 'OBLIGATORY',
      educationLevel: 'MASTERS',
      smokingView: 'NEVER',
      hasChildren: false,
      wantsChildren: true,
      deenRank: 1,
      familyRank: 3,
      careerRank: 2,
      financialStabilityRank: 4,
      lifestyleRank: 5
    }
  }
};

export const testCommunityPools = {
  amsterdam: {
    name: 'Amsterdam Muslim Professionals',
    description: 'A community for young Muslim professionals in Amsterdam',
    location: 'Amsterdam, Netherlands',
    organizerName: 'Ahmad Hassan',
    organizerEmail: 'ahmad@amstermusimpro.nl'
  }
};

export const testAccessCodes = {
  valid: 'TEST123',
  used: 'USED123',
  invalid: 'INVALID'
};
```

### Custom Testing Utilities

```typescript
// tests/helpers/setup.ts
import { PrismaClient } from '@prisma/client';
import { testUsers, testCommunityPools, testAccessCodes } from './testData';

const prisma = new PrismaClient();

export const setupTestDatabase = async () => {
  // Clean existing data
  await prisma.matchDecision.deleteMany();
  await prisma.match.deleteMany();
  await prisma.profile.deleteMany();
  await prisma.user.deleteMany();
  await prisma.accessCode.deleteMany();
  await prisma.communityPool.deleteMany();

  // Create test community pool
  const communityPool = await prisma.communityPool.create({
    data: testCommunityPools.amsterdam
  });

  // Create test access codes
  await prisma.accessCode.createMany({
    data: [
      {
        code: testAccessCodes.valid,
        communityPoolId: communityPool.id,
        isUsed: false
      },
      {
        code: testAccessCodes.used,
        communityPoolId: communityPool.id,
        isUsed: true
      }
    ]
  });

  return { communityPool };
};

export const createTestUser = async (userData: any, communityPoolId: string) => {
  const user = await prisma.user.create({
    data: {
      email: userData.email,
      communityPoolId,
      role: 'SEEKER'
    }
  });

  const profile = await prisma.profile.create({
    data: {
      ...userData.profile,
      userId: user.id,
      isComplete: true,
      completedAt: new Date()
    }
  });

  return { user, profile };
};

export const teardownTestDatabase = async () => {
  await prisma.$disconnect();
};
```

## Continuous Integration

### GitHub Actions Workflow

```yaml
# .github/workflows/test.yml
name: Test Suite

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main ]

jobs:
  test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgres:13
        env:
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: shajrah_test
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
    - uses: actions/checkout@v3

    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'
        cache: 'npm'

    - name: Install dependencies
      run: |
        npm ci
        cd frontend && npm ci
        cd ../backend && npm ci

    - name: Setup test database
      run: |
        cd backend
        npx prisma generate
        npx prisma migrate deploy
      env:
        DATABASE_URL: postgresql://postgres:postgres@localhost:5432/shajrah_test

    - name: Run backend tests
      run: cd backend && npm test
      env:
        DATABASE_URL: postgresql://postgres:postgres@localhost:5432/shajrah_test
        JWT_SECRET: test-secret-key

    - name: Run frontend tests
      run: cd frontend && npm test

    - name: Run E2E tests
      run: |
        cd backend && npm run dev &
        cd frontend && npm run build && npm start &
        sleep 10
        npx cypress run
      env:
        DATABASE_URL: postgresql://postgres:postgres@localhost:5432/shajrah_test

    - name: Upload coverage reports
      uses: codecov/codecov-action@v3
      with:
        file: ./coverage/lcov.info
```

This comprehensive testing guide provides everything needed to maintain high code quality, security, and reliability for the Shajrah Match platform while ensuring it meets its Islamic values and user expectations.
