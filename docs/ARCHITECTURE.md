# 🏗️ Architecture Guide

## System Overview

Shajrah Match follows a modern full-stack architecture with clear separation of concerns, designed for scalability and maintainability while adhering to Islamic principles.

## High-Level Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        UI[Next.js Frontend]
        Mobile[Mobile Browser]
    end
    
    subgraph "API Layer"
        Gateway[Express.js API Gateway]
        Auth[Authentication Middleware]
        Routes[API Routes]
    end
    
    subgraph "Business Logic Layer"
        MatchEngine[Matching Engine]
        ProfileService[Profile Service]
        CommunityService[Community Service]
    end
    
    subgraph "Data Layer"
        DB[(SQLite Database)]
        Prisma[Prisma ORM]
    end
    
    subgraph "External Services"
        Cron[Cron Scheduler]
        Logger[Winston Logger]
    end
    
    UI --> Gateway
    Mobile --> Gateway
    Gateway --> Auth
    Auth --> Routes
    Routes --> MatchEngine
    Routes --> ProfileService
    Routes --> CommunityService
    MatchEngine --> Prisma
    ProfileService --> Prisma
    CommunityService --> Prisma
    Prisma --> DB
    Cron --> MatchEngine
    Routes --> Logger
```

## Component Architecture

### Frontend Architecture (Next.js)

```mermaid
graph TB
    subgraph "App Directory (Next.js 14)"
        Layout[Root Layout]
        HomePage[Home Page]
        Dashboard[Dashboard Pages]
        Profile[Profile Pages]
    end
    
    subgraph "Components Layer"
        UI[UI Components]
        Forms[Form Components]
        Layout_Components[Layout Components]
    end
    
    subgraph "Business Logic"
        API_Client[API Client]
        Hooks[Custom Hooks]
        Utils[Utilities]
    end
    
    subgraph "State Management"
        LocalState[Component State]
        FormState[Form State]
    end
    
    Layout --> HomePage
    Layout --> Dashboard
    Layout --> Profile
    Dashboard --> UI
    Profile --> Forms
    HomePage --> Layout_Components
    Forms --> API_Client
    UI --> Hooks
    API_Client --> Utils
    Forms --> FormState
    UI --> LocalState
```

### Backend Architecture (Express.js)

```mermaid
graph TB
    subgraph "Express Server"
        Server[Express App]
        Middleware[Middleware Stack]
        Router[Route Handlers]
    end
    
    subgraph "Business Services"
        MatchingEngine[Matching Engine]
        AuthService[Auth Service]
        ProfileService[Profile Service]
        CommunityService[Community Service]
    end
    
    subgraph "Data Access Layer"
        PrismaClient[Prisma Client]
        Models[Database Models]
        Migrations[Schema Migrations]
    end
    
    subgraph "Utilities"
        Logger[Winston Logger]
        Validator[Input Validation]
        Security[Security Utils]
    end
    
    Server --> Middleware
    Middleware --> Router
    Router --> MatchingEngine
    Router --> AuthService
    Router --> ProfileService
    Router --> CommunityService
    MatchingEngine --> PrismaClient
    AuthService --> PrismaClient
    ProfileService --> PrismaClient
    CommunityService --> PrismaClient
    PrismaClient --> Models
    Models --> Migrations
    Router --> Logger
    Router --> Validator
    Middleware --> Security
```

## Core Workflows

### 1. User Registration Flow

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant A as API
    participant DB as Database
    
    U->>F: Enter access code
    F->>A: POST /auth/verify-code
    A->>DB: Check access code validity
    DB-->>A: Code status & community pool
    A-->>F: Validation result
    
    alt Code is valid
        F->>U: Show email form
        U->>F: Enter email
        F->>A: POST /auth/register
        A->>DB: Create user & mark code used
        DB-->>A: User created
        A-->>F: JWT token & user data
        F->>F: Store token & redirect to profile setup
    else Code is invalid
        F->>U: Show error message
    end
```

### 2. Profile Creation Flow

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant A as API
    participant DB as Database
    
    Note over U,DB: Phase 1: Basic Information
    U->>F: Fill basic info & core values
    F->>A: POST /profile/phase1
    A->>DB: Save profile data
    DB-->>A: Profile saved
    A-->>F: Success response
    F->>F: Redirect to Phase 2
    
    Note over U,DB: Phase 2: Value Rankings
    U->>F: Rank 5 core values (drag & drop)
    F->>A: POST /profile/phase2
    A->>DB: Save rankings & mark complete
    DB-->>A: Profile completed
    A-->>F: Success response
    F->>F: Redirect to dashboard
```

### 3. Weekly Matching Algorithm Flow

```mermaid
flowchart TD
    Start([Weekly Cron Job]) --> GetPools[Get Active Community Pools]
    GetPools --> GetFemales[Get Female Seekers in Pool]
    GetFemales --> CheckCooldown{In Cooldown?}
    
    CheckCooldown -->|Yes| Skip[Skip User]
    CheckCooldown -->|No| GetCandidates[Get Male Candidates]
    
    GetCandidates --> CSPFilter[Apply CSP Filtering]
    CSPFilter --> CSPRules{Pass CSP Rules?}
    
    CSPRules -->|No| NoMatches[No Matches Generated]
    CSPRules -->|Yes| MCDMScore[Calculate MCDM Scores]
    
    MCDMScore --> SortCandidates[Sort by Compatibility]
    SortCandidates --> SelectTop[Select Top 3-4 Matches]
    SelectTop --> CreateMatches[Create Match Records]
    
    CreateMatches --> NextUser[Next User]
    Skip --> NextUser
    NoMatches --> NextUser
    NextUser --> MoreUsers{More Users?}
    
    MoreUsers -->|Yes| CheckCooldown
    MoreUsers -->|No| NextPool[Next Pool]
    NextPool --> MorePools{More Pools?}
    
    MorePools -->|Yes| GetFemales
    MorePools -->|No| End([End])
```

### 4. Match Decision Flow

```mermaid
sequenceDiagram
    participant U as User (Female)
    participant F as Frontend
    participant A as API
    participant DB as Database
    participant O as Organizer
    
    U->>F: View pending matches
    F->>A: GET /matches
    A->>DB: Fetch user's pending matches
    DB-->>A: Match data
    A-->>F: Formatted matches
    F->>U: Display match cards
    
    U->>F: Express interest/decline
    F->>A: POST /matches/:id/decision
    A->>DB: Save decision & update match status
    
    alt Interest shown
        DB-->>A: Match updated to INTEREST_SHOWN
        A->>O: Notify organizer (future feature)
        A-->>F: Success response
        F->>U: Show confirmation
    else Declined
        DB-->>A: Match updated to DECLINED
        A-->>F: Success response
        F->>U: Remove from list
    end
```

## Data Flow Architecture

### Authentication Data Flow

```mermaid
graph LR
    subgraph "Frontend"
        LoginForm[Login Form]
        LocalStorage[Local Storage]
        AuthState[Auth State]
    end
    
    subgraph "API Layer"
        AuthMiddleware[Auth Middleware]
        JWTVerify[JWT Verification]
        Routes[Protected Routes]
    end
    
    subgraph "Database"
        Users[Users Table]
        AccessCodes[Access Codes Table]
    end
    
    LoginForm --> AuthMiddleware
    AuthMiddleware --> AccessCodes
    AccessCodes --> Users
    Users --> JWTVerify
    JWTVerify --> LocalStorage
    LocalStorage --> AuthState
    AuthState --> Routes
```

### Matching Data Flow

```mermaid
graph TD
    subgraph "Input Data"
        Profiles[User Profiles]
        Preferences[User Preferences]
        History[Match History]
    end
    
    subgraph "Processing Engine"
        CSP[Constraint Satisfaction]
        MCDM[Multi-Criteria Decision Making]
        Scoring[Compatibility Scoring]
    end
    
    subgraph "Output Data"
        Matches[Generated Matches]
        Decisions[User Decisions]
        Analytics[Match Analytics]
    end
    
    Profiles --> CSP
    Preferences --> CSP
    History --> CSP
    CSP --> MCDM
    MCDM --> Scoring
    Scoring --> Matches
    Matches --> Decisions
    Decisions --> Analytics
```

## Security Architecture

### Authentication & Authorization

```mermaid
graph TB
    subgraph "Security Layers"
        RateLimit[Rate Limiting]
        CORS[CORS Policy]
        Helmet[Security Headers]
        JWT[JWT Validation]
    end
    
    subgraph "Access Control"
        Public[Public Routes]
        Protected[Protected Routes]
        RoleBasedAccessControl[Role-Based Access]
    end
    
    subgraph "Data Protection"
        InputValidation[Input Validation]
        SQLInjectionPrevention[SQL Injection Prevention]
        XSSProtection[XSS Protection]
    end
    
    Request[HTTP Request] --> RateLimit
    RateLimit --> CORS
    CORS --> Helmet
    Helmet --> JWT
    JWT --> Protected
    Protected --> RoleBasedAccessControl
    RoleBasedAccessControl --> InputValidation
    InputValidation --> SQLInjectionPrevention
    SQLInjectionPrevention --> XSSProtection
```

## Database Architecture

### Entity Relationship Model

```mermaid
erDiagram
    User ||--o| Profile : has
    User }|--|| CommunityPool : belongs_to
    User ||--o{ Match : "seeker (female)"
    User ||--o{ Match : "candidate (male)"
    User ||--o{ MatchDecision : makes
    CommunityPool ||--o{ AccessCode : generates
    Match ||--o{ MatchDecision : receives
    AccessCode ||--o{ User : "used_by"
    
    User {
        string id PK
        string email UK
        string role
        boolean isActive
        string communityPoolId FK
        string accessCodeId FK
        datetime createdAt
        datetime updatedAt
    }
    
    Profile {
        string id PK
        string userId FK
        string firstName
        string lastName
        int age
        string gender
        string city
        string bio
        string willingToRelocate
        string prayerFrequency
        string hijabView
        string educationLevel
        string smokingView
        boolean hasChildren
        boolean wantsChildren
        int deenRank
        int familyRank
        int careerRank
        int financialStabilityRank
        int lifestyleRank
        boolean isComplete
        datetime completedAt
        datetime createdAt
        datetime updatedAt
    }
    
    CommunityPool {
        string id PK
        string name
        string description
        string location
        boolean isActive
        string organizerName
        string organizerEmail
        datetime createdAt
        datetime updatedAt
    }
    
    Match {
        string id PK
        string seekerId FK
        string candidateId FK
        string communityPoolId FK
        string status
        float compatibilityScore
        int matchRound
        datetime createdAt
        datetime updatedAt
    }
    
    MatchDecision {
        string id PK
        string matchId FK
        string userId FK
        string decision
        string notes
        datetime createdAt
    }
    
    AccessCode {
        string id PK
        string code UK
        boolean isUsed
        string communityPoolId FK
        datetime createdAt
        datetime usedAt
    }
```

## Deployment Architecture

### Development Environment

```mermaid
graph TB
    subgraph "Local Development"
        DevFrontend[Next.js Dev Server:3000]
        DevBackend[Express Dev Server:3001]
        DevDB[(SQLite Database)]
    end
    
    subgraph "Development Tools"
        HotReload[Hot Reloading]
        TypeScript[TypeScript Compiler]
        Prisma[Prisma Studio]
        Logs[Local Logs]
    end
    
    DevFrontend <--> DevBackend
    DevBackend <--> DevDB
    DevFrontend --> HotReload
    DevBackend --> TypeScript
    DevDB --> Prisma
    DevBackend --> Logs
```

### Production Architecture (Recommended)

```mermaid
graph TB
    subgraph "CDN Layer"
        CloudFlare[CloudFlare CDN]
    end
    
    subgraph "Load Balancer"
        ALB[Application Load Balancer]
    end
    
    subgraph "Application Layer"
        Frontend[Next.js App]
        Backend[Express API]
    end
    
    subgraph "Database Layer"
        PostgreSQL[(PostgreSQL)]
        Redis[(Redis Cache)]
    end
    
    subgraph "Monitoring"
        Logging[Centralized Logging]
        Metrics[Application Metrics]
    end
    
    Users --> CloudFlare
    CloudFlare --> ALB
    ALB --> Frontend
    ALB --> Backend
    Backend --> PostgreSQL
    Backend --> Redis
    Backend --> Logging
    Frontend --> Metrics
```

## Performance Considerations

### Optimization Strategies

1. **Database Optimization**
   - Proper indexing on frequently queried fields
   - Query optimization for matching algorithm
   - Connection pooling for concurrent requests

2. **API Performance**
   - Response caching for static data
   - Pagination for large result sets
   - Compression for API responses

3. **Frontend Optimization**
   - Code splitting and lazy loading
   - Image optimization and WebP format
   - Service worker for offline functionality

### Scalability Patterns

1. **Horizontal Scaling**
   - Stateless API design
   - Load balancer configuration
   - Database read replicas

2. **Caching Strategy**
   - Redis for session management
   - CDN for static assets
   - Application-level caching

3. **Monitoring & Observability**
   - Application performance monitoring
   - Error tracking and alerting
   - User behavior analytics

## Technology Decisions

### Why Next.js?
- Server-side rendering for better SEO
- Built-in optimization features
- TypeScript support out of the box
- Active community and ecosystem

### Why Express.js?
- Lightweight and flexible
- Extensive middleware ecosystem
- Easy to test and maintain
- Great TypeScript support

### Why SQLite (Development)?
- Zero configuration setup
- Perfect for development and testing
- Easy database file management
- Prisma ORM compatibility

### Why Prisma ORM?
- Type-safe database queries
- Excellent TypeScript integration
- Migration management
- Database introspection

## Future Architecture Improvements

### Phase 2 Enhancements
- Microservices architecture
- Event-driven communication
- Advanced caching strategies
- Real-time notifications

### Scalability Improvements
- PostgreSQL migration
- Container orchestration
- API gateway implementation
- Distributed logging system
