# 🗄️ Database Schema Documentation

## Overview

The Shajrah Match database is designed with Islamic principles in mind, emphasizing privacy, community structure, and meaningful relationships. The schema supports the core matching algorithm while maintaining data integrity and performance.

## Database Technology

- **Development**: SQLite with Prisma ORM
- **Production Recommendation**: PostgreSQL with connection pooling
- **ORM**: Prisma for type-safe database operations
- **Migrations**: Prisma Migrate for schema evolution

## Core Entities

### User Management

#### Users Table
```sql
CREATE TABLE users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    role TEXT DEFAULT 'SEEKER' NOT NULL,
    isActive BOOLEAN DEFAULT true NOT NULL,
    communityPoolId TEXT,
    accessCodeId TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedAt DATETIME NOT NULL,
    FOREIGN KEY (communityPoolId) REFERENCES community_pools(id),
    FOREIGN KEY (accessCodeId) REFERENCES access_codes(id)
);
```

**Field Descriptions:**
- `id`: UUID primary key for user identification
- `email`: Unique email address (only PII stored)
- `role`: User role (SEEKER, GUARDIAN, ORGANIZER, ADMIN)
- `isActive`: Soft delete flag for user accounts
- `communityPoolId`: Reference to user's community pool
- `accessCodeId`: Reference to the access code used for registration

#### Profiles Table
```sql
CREATE TABLE profiles (
    id TEXT PRIMARY KEY,
    userId TEXT UNIQUE NOT NULL,
    firstName TEXT NOT NULL,
    lastName TEXT NOT NULL,
    age INTEGER NOT NULL,
    gender TEXT NOT NULL,
    city TEXT NOT NULL,
    bio TEXT,
    -- Phase 1: Core Filtering (CSP) Fields
    willingToRelocate TEXT NOT NULL,
    prayerFrequency TEXT NOT NULL,
    hijabView TEXT NOT NULL,
    educationLevel TEXT NOT NULL,
    smokingView TEXT NOT NULL,
    hasChildren BOOLEAN NOT NULL,
    wantsChildren BOOLEAN NOT NULL,
    -- Phase 2: Value Rankings (MCDM) Fields
    deenRank INTEGER NOT NULL,
    familyRank INTEGER NOT NULL,
    careerRank INTEGER NOT NULL,
    financialStabilityRank INTEGER NOT NULL,
    lifestyleRank INTEGER NOT NULL,
    -- Completion Status
    isComplete BOOLEAN DEFAULT false NOT NULL,
    completedAt DATETIME,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedAt DATETIME NOT NULL,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);
```

**Enum Values:**
```typescript
// Gender options
gender: 'MALE' | 'FEMALE'

// Relocation preferences
willingToRelocate: 'YES' | 'NO' | 'WITHIN_CITY' | 'WITHIN_COUNTRY'

// Prayer frequency levels
prayerFrequency: 'FIVE_TIMES_DAILY' | 'REGULARLY' | 'SOMETIMES' | 'RARELY'

// Hijab viewpoints
hijabView: 'OBLIGATORY' | 'RECOMMENDED' | 'PERSONAL_CHOICE' | 'UNIMPORTANT'

// Education levels
educationLevel: 'HIGH_SCHOOL' | 'BACHELORS' | 'MASTERS' | 'PHD' | 'VOCATIONAL' | 'OTHER'

// Smoking preferences
smokingView: 'NEVER' | 'SOCIALLY' | 'REGULARLY' | 'NO_PREFERENCE'
```

### Community Management

#### Community Pools Table
```sql
CREATE TABLE community_pools (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    location TEXT,
    description TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedAt DATETIME NOT NULL
);
```

#### Access Codes Table
```sql
CREATE TABLE access_codes (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    isUsed BOOLEAN DEFAULT false NOT NULL,
    usedAt DATETIME,
    communityPoolId TEXT NOT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
    FOREIGN KEY (communityPoolId) REFERENCES community_pools(id)
);
```

## 🎯 Matching System Tables

The matching system uses a sophisticated algorithm combining Constraint Satisfaction Problem (CSP) filtering with Multi-Criteria Decision Making (MCDM) to find compatible matches while respecting Islamic principles.

### Partner Preferences

#### Partner Preferences Table
```sql
CREATE TABLE partner_preferences (
    id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE NOT NULL,
    accept_cities TEXT, -- JSON array of acceptable cities
    accept_relocate TEXT, -- JSON array of acceptable relocation preferences  
    accept_prayer TEXT, -- JSON array of acceptable prayer frequencies
    accept_education TEXT, -- JSON array of acceptable education levels
    accept_smoking TEXT, -- JSON array of acceptable smoking preferences
    accept_has_children TEXT, -- JSON array of acceptable children preferences
    accept_wants_children TEXT, -- JSON array of acceptable future children preferences
    age_min INTEGER, -- Minimum acceptable age
    age_max INTEGER, -- Maximum acceptable age
    importance_overrides TEXT, -- JSON object for importance weight overrides
    deal_breakers TEXT, -- JSON object for deal-breaker configurations
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
```

**Field Descriptions:**
- `accept_cities`: JSON array of acceptable city names
- `accept_relocate`: JSON array of acceptable relocation preferences
- `age_min/age_max`: Age range preferences for potential matches
- `importance_overrides`: Custom weights for different compatibility factors
- `deal_breakers`: Absolute requirements that cannot be compromised

**Example JSON Structures:**
```json
// accept_cities example
["New York", "Los Angeles", "Chicago"]

// deal_breakers example
{
  "prayer_frequency": ["FIVE_TIMES_DAILY", "REGULARLY"],
  "smoking": ["NEVER"],
  "children": ["wants_children"]
}

// importance_overrides example
{
  "deen": 0.9,
  "family": 0.8,
  "career": 0.3
}
```

### Core Matching Tables

#### Matches Table
```sql
CREATE TABLE matches (
    id TEXT PRIMARY KEY, -- UUID for match identification
    seeker_id TEXT NOT NULL, -- User who is seeking matches
    candidate_id TEXT NOT NULL, -- User who is being matched
    compatibility_score REAL, -- Calculated compatibility score (0-10)
    status TEXT DEFAULT 'PENDING_REVIEW' CHECK (status IN ('PENDING_REVIEW', 'INTEREST_SHOWN', 'MUTUAL_INTEREST', 'DECLINED', 'EXPIRED')),
    match_round INTEGER, -- Round/batch number for this match
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (seeker_id) REFERENCES users (id) ON DELETE CASCADE,
    FOREIGN KEY (candidate_id) REFERENCES users (id) ON DELETE CASCADE,
    UNIQUE (seeker_id, candidate_id, match_round)
);
```

**Match Status Workflow:**
1. `PENDING_REVIEW` - Initial state when match is generated
2. `INTEREST_SHOWN` - When one user expresses interest
3. `MUTUAL_INTEREST` - When both users express interest
4. `DECLINED` - When either user declines the match
5. `EXPIRED` - When match expires without action

**Compatibility Scoring:**
- Score range: 0-10 (lower scores indicate better matches)
- Based on weighted similarity across multiple dimensions
- Factors include: age, education, values, location, lifestyle preferences

#### Match Explanations Table
```sql
CREATE TABLE match_explanations (
    id TEXT PRIMARY KEY, -- UUID for explanation identification
    match_id TEXT NOT NULL,
    explanation TEXT, -- JSON object containing detailed compatibility explanation
    reason_codes TEXT, -- JSON array of reason codes for this match
    score_breakdown TEXT, -- JSON object with detailed scoring breakdown
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (match_id) REFERENCES matches (id) ON DELETE CASCADE
);
```

**Example Explanation JSON:**
```json
{
  "summary": "High compatibility based on shared religious values and life goals",
  "strengths": [
    "Both prioritize Deen (Faith) as most important",
    "Similar prayer frequency preferences",
    "Compatible education levels",
    "Both want children"
  ],
  "considerations": [
    "Different cities but both willing to relocate",
    "Age difference within acceptable range"
  ],
  "score_details": {
    "age_similarity": 0.85,
    "values_alignment": 0.95,
    "location_compatibility": 0.70,
    "lifestyle_match": 0.80
  }
}
```

#### Match History Table
```sql
CREATE TABLE match_history (
    id TEXT PRIMARY KEY, -- UUID for history record
    seeker_id TEXT NOT NULL,
    candidate_id TEXT NOT NULL,
    compatibility_score REAL, -- Raw compatibility score
    match_round INTEGER, -- Round when this match was attempted
    reasons TEXT, -- JSON array of compatibility reasons
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (seeker_id) REFERENCES users (id) ON DELETE CASCADE,
    FOREIGN KEY (candidate_id) REFERENCES users (id) ON DELETE CASCADE
);
```

### Match Management Tables

#### Match Rounds Table
```sql
CREATE TABLE match_rounds (
    seeker_id TEXT PRIMARY KEY,
    match_round INTEGER DEFAULT 1, -- Current match round for this seeker
    last_match_date TIMESTAMP, -- When the last match was generated
    next_match_date TIMESTAMP, -- When the next match can be generated (cooldown)
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (seeker_id) REFERENCES users (id) ON DELETE CASCADE
);
```

**Cooldown System:**
- Prevents excessive matching attempts
- Encourages thoughtful consideration of matches
- Typically 7-day cooldown between match rounds
- Aligns with Islamic principles of patience and reflection

#### Match Decisions Table
```sql
CREATE TABLE match_decisions (
    id TEXT PRIMARY KEY, -- UUID for decision record
    match_id TEXT NOT NULL,
    user_id TEXT NOT NULL, -- User who made the decision
    decision TEXT NOT NULL CHECK (decision IN ('INTERESTED', 'DECLINED', 'MAYBE')),
    notes TEXT, -- Optional notes from the user
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (match_id) REFERENCES matches (id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    UNIQUE (match_id, user_id)
);
```

**Decision Types:**
- `INTERESTED` - User wants to proceed with this match
- `DECLINED` - User is not interested in this match
- `MAYBE` - User wants to consider this match later

## Relationships & Constraints

### Entity Relationship Diagram

```mermaid
erDiagram
    User ||--o| Profile : "has one"
    User }|--|| CommunityPool : "belongs to"
    User ||--o{ Match : "seeker (female only)"
    User ||--o{ Match : "candidate (male only)"
    User ||--o{ MatchDecision : "makes"
    CommunityPool ||--o{ AccessCode : "generates"
    CommunityPool ||--o{ Match : "contains"
    Match ||--o{ MatchDecision : "receives"
    AccessCode ||--o| User : "used by"
    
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
        string userId FK "UNIQUE"
        string firstName
        string lastName
        int age "18-65"
        string gender
        string city
        string bio "OPTIONAL"
        string willingToRelocate
        string prayerFrequency
        string hijabView
        string educationLevel
        string smokingView
        boolean hasChildren
        boolean wantsChildren
        int deenRank "1-5"
        int familyRank "1-5"
        int careerRank "1-5"
        int financialStabilityRank "1-5"
        int lifestyleRank "1-5"
        boolean isComplete
        datetime completedAt "NULLABLE"
        datetime createdAt
        datetime updatedAt
    }
    
    CommunityPool {
        string id PK
        string name
        string description "OPTIONAL"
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
        float compatibilityScore "0.0-20.0"
        int matchRound "DEFAULT 1"
        datetime createdAt
        datetime updatedAt
    }
    
    MatchDecision {
        string id PK
        string matchId FK
        string userId FK
        string decision
        string notes "OPTIONAL"
        datetime createdAt
    }
    
    AccessCode {
        string id PK
        string code UK
        boolean isUsed
        string communityPoolId FK "OPTIONAL"
        datetime createdAt
        datetime usedAt "NULLABLE"
    }
```

### Key Constraints & Rules

1. **User-Profile Relationship**
   - One user can have only one profile
   - Profile is deleted when user is deleted (CASCADE)
   - Profile must be complete to participate in matching

2. **Community Pool Membership**
   - Each user belongs to exactly one community pool
   - Users can only match within their community pool
   - Access codes are tied to specific community pools

3. **Matching Rules**
   - Only female users can be seekers (receive matches)
   - Only male users can be candidates (be matched)
   - Users cannot match with themselves
   - No duplicate matches within the same round

4. **Value Rankings Constraint**
   - All five values must have unique ranks (1-5)
   - Rankings are mandatory for profile completion

## Indexing Strategy

### Primary Indexes

```sql
-- Automatic indexes on primary keys and unique constraints
CREATE UNIQUE INDEX idx_users_email ON users(email);
CREATE UNIQUE INDEX idx_profiles_userId ON profiles(userId);
CREATE UNIQUE INDEX idx_access_codes_code ON access_codes(code);
CREATE UNIQUE INDEX idx_match_decisions_match_user ON match_decisions(matchId, userId);
```

### Performance Indexes

```sql
-- Matching algorithm optimization
CREATE INDEX idx_users_community_active ON users(communityPoolId, isActive);
CREATE INDEX idx_profiles_gender_complete ON profiles(gender, isComplete);
CREATE INDEX idx_matches_seeker_status ON matches(seekerId, status);
CREATE INDEX idx_matches_community_created ON matches(communityPoolId, createdAt);

-- Query optimization
CREATE INDEX idx_profiles_age ON profiles(age);
CREATE INDEX idx_profiles_city ON profiles(city);
CREATE INDEX idx_matches_compatibility ON matches(compatibilityScore);
CREATE INDEX idx_access_codes_used ON access_codes(isUsed);
```

## Data Validation Rules

### Profile Validation

```typescript
const ProfileValidation = {
  age: {
    min: 18,
    max: 65,
    message: "Age must be between 18 and 65"
  },
  valueRanks: {
    unique: true,
    range: [1, 5],
    message: "All values must have unique ranks from 1 to 5"
  },
  gender: {
    required: true,
    enum: ['MALE', 'FEMALE'],
    message: "Gender is required"
  },
  bio: {
    maxLength: 500,
    message: "Bio cannot exceed 500 characters"
  }
};
```

### Match Validation

```typescript
const MatchValidation = {
  genderRule: "seekerId must be female, candidateId must be male",
  communityRule: "Both users must belong to the same community pool",
  completionRule: "Both users must have completed profiles",
  duplicateRule: "No duplicate matches in the same round",
  cooldownRule: "Seeker must not be in cooldown period"
};
```

## Data Privacy & Security

### PII (Personally Identifiable Information)

**Stored PII:**
- Email address (for authentication only)
- First name and last name
- Age and city (for matching purposes)

**NOT Stored:**
- Phone numbers
- Full addresses
- Government ID numbers
- Photos/images
- Financial information

### Data Access Patterns

```typescript
// Users can only access their own data
const getUserProfile = async (requestUserId: string, profileUserId: string) => {
  if (requestUserId !== profileUserId && !isAdmin(requestUserId)) {
    throw new Error('Unauthorized access');
  }
  // ... fetch profile
};

// Organizers can only see basic member info
const getPoolMembers = async (organizerId: string, poolId: string) => {
  // Return only: id, firstName, age, gender, isComplete, joinedDate
  // Hide: email, bio, detailed preferences, rankings
};
```

## Query Patterns & Optimization

### Common Queries

#### 1. Matching Algorithm Queries

```sql
-- Get eligible female seekers in a community
SELECT u.id, u.email, p.*
FROM users u
JOIN profiles p ON u.id = p.userId
WHERE u.communityPoolId = ?
  AND u.isActive = true
  AND p.isComplete = true
  AND p.gender = 'FEMALE'
  AND u.id NOT IN (
    SELECT seekerId FROM matches 
    WHERE createdAt > datetime('now', '-7 days')
  );

-- Get male candidates for CSP filtering
SELECT u.id, p.*
FROM users u
JOIN profiles p ON u.id = p.userId
WHERE u.communityPoolId = ?
  AND u.isActive = true
  AND p.isComplete = true
  AND p.gender = 'MALE'
  AND u.id NOT IN (
    SELECT candidateId FROM matches 
    WHERE seekerId = ? 
    AND status IN ('DECLINED', 'INTEREST_SHOWN')
  );
```

#### 2. Dashboard Queries

```sql
-- Get user's pending matches
SELECT m.*, 
       p.firstName, p.age, p.city, p.educationLevel, p.bio,
       p.deenRank, p.familyRank, p.careerRank, 
       p.financialStabilityRank, p.lifestyleRank
FROM matches m
JOIN users u ON m.candidateId = u.id
JOIN profiles p ON u.id = p.userId
WHERE m.seekerId = ?
  AND m.status = 'PENDING_REVIEW'
ORDER BY m.compatibilityScore ASC;

-- Get match history
SELECT m.*, p.firstName, p.age, md.decision
FROM matches m
JOIN users u ON m.candidateId = u.id
JOIN profiles p ON u.id = p.userId
LEFT JOIN match_decisions md ON m.id = md.matchId AND md.userId = ?
WHERE m.seekerId = ?
  AND m.status != 'PENDING_REVIEW'
ORDER BY m.createdAt DESC;
```

### Performance Considerations

1. **Connection Pooling**
   ```typescript
   // Production recommendation
   const prisma = new PrismaClient({
     datasources: {
       db: {
         url: process.env.DATABASE_URL,
       },
     },
     log: ['query', 'error'],
   });
   ```

2. **Query Optimization**
   - Use SELECT only required fields
   - Implement pagination for large result sets
   - Cache frequently accessed data
   - Use database transactions for data consistency

3. **Batch Operations**
   ```typescript
   // Create multiple matches efficiently
   await prisma.match.createMany({
     data: matches.map(match => ({
       seekerId: seekerId,
       candidateId: match.candidateId,
       communityPoolId: communityPoolId,
       compatibilityScore: match.score,
       status: 'PENDING_REVIEW'
     }))
   });
   ```

## Database Migrations

### Migration Strategy

```typescript
// Example migration for adding new field
-- CreateIndex
CREATE INDEX "idx_profiles_willing_to_relocate" ON "profiles"("willingToRelocate");

-- AddColumn
ALTER TABLE "profiles" ADD COLUMN "religiousLevel" TEXT;

-- UpdateData
UPDATE "profiles" SET "religiousLevel" = 'PRACTICING' WHERE "prayerFrequency" = 'FIVE_TIMES_DAILY';
```

### Migration Best Practices

1. **Backward Compatibility**
   - Add new columns as nullable first
   - Populate data before making required
   - Use default values for new columns

2. **Performance Considerations**
   - Create indexes during low-traffic periods
   - Test migrations on production-like data
   - Monitor query performance after migrations

3. **Data Integrity**
   - Use transactions for complex migrations
   - Backup database before major changes
   - Validate data consistency after migrations

## Backup & Recovery

### Backup Strategy

```bash
# SQLite backup (development)
sqlite3 dev.db ".backup backup_$(date +%Y%m%d_%H%M%S).db"

# PostgreSQL backup (production)
pg_dump -h hostname -U username -d database_name -f backup_$(date +%Y%m%d_%H%M%S).sql
```

### Data Retention Policies

1. **User Data**: Retain until account deletion request
2. **Match History**: Retain for 1 year for analytics
3. **Access Codes**: Retain indefinitely for audit purposes
4. **Application Logs**: Retain for 90 days
5. **Audit Logs**: Retain for 7 years for compliance

## Monitoring & Analytics

### Key Metrics to Track

```sql
-- User engagement metrics
SELECT 
  COUNT(*) as total_users,
  COUNT(CASE WHEN isActive = true THEN 1 END) as active_users,
  COUNT(CASE WHEN createdAt > datetime('now', '-30 days') THEN 1 END) as new_users_30d
FROM users;

-- Profile completion rates
SELECT 
  COUNT(*) as total_profiles,
  COUNT(CASE WHEN isComplete = true THEN 1 END) as completed_profiles,
  ROUND(COUNT(CASE WHEN isComplete = true THEN 1 END) * 100.0 / COUNT(*), 2) as completion_rate
FROM profiles;

-- Matching success rates
SELECT 
  COUNT(*) as total_matches,
  COUNT(CASE WHEN status = 'INTEREST_SHOWN' THEN 1 END) as interest_matches,
  ROUND(COUNT(CASE WHEN status = 'INTEREST_SHOWN' THEN 1 END) * 100.0 / COUNT(*), 2) as interest_rate
FROM matches;
```

### Database Health Monitoring

1. **Query Performance**: Monitor slow queries and optimize
2. **Connection Usage**: Track connection pool utilization
3. **Storage Growth**: Monitor database size and plan scaling
4. **Index Usage**: Ensure indexes are being utilized effectively

# 🗄️ Database Architecture Documentation

## Overview

The Nawaah database architecture is designed with Islamic principles in mind, emphasizing privacy, community structure, and meaningful relationships. The system uses a **modular database architecture** that automatically adapts to different environments for optimal development and production workflows.

## Database Architecture

### 🏗️ Modular Database Structure

The database layer follows a **factory pattern** with environment-specific implementations:

```
frontend/lib/server/database/
├── index.ts          # Main exports and clean API
├── types.ts          # TypeScript interfaces and types
├── base.ts           # Shared base class with common functionality
├── development.ts    # SQLite client for local development
├── production.ts     # Supabase client for production
└── factory.ts        # Smart factory to choose the right client
```

### 🔄 Environment-Specific Database Clients

#### Development Database (SQLite)
- **Technology**: SQLite with better-sqlite3
- **Location**: Local file storage (`./data/identifier.sqlite`)
- **Benefits**: Zero configuration, fast local development, automatic schema creation
- **Use Case**: Local development, testing, CI/CD

#### Production Database (Supabase)
- **Technology**: PostgreSQL via Supabase
- **Features**: Real-time capabilities, built-in authentication, automatic backups
- **Benefits**: Scalable, managed, secure, global CDN
- **Use Case**: Production deployments, staging environments

### 🤖 Automatic Environment Detection

The database factory automatically selects the appropriate client:

```typescript
// Automatic selection logic
if (isProd && useSupabase) {
  return new ProductionDatabaseClient(); // Supabase
} else {
  return new DevelopmentDatabaseClient(); // SQLite
}
```

**Environment Variables:**
- `NODE_ENV=production` → Supabase (if configured)
- `FORCE_SQLITE=true` → Force SQLite even in production
- `FORCE_SUPABASE=true` → Force Supabase even in development

## Database Technology Stack

### Development Stack
- **Database**: SQLite 3.x
- **Driver**: better-sqlite3 (fastest Node.js SQLite driver)
- **Schema**: Auto-generated tables with foreign key constraints
- **Data**: Automatic test data seeding for development

### Production Stack
- **Database**: PostgreSQL 14+ (via Supabase)
- **Authentication**: Supabase Auth with JWT tokens
- **API**: Supabase REST API with Row Level Security (RLS)
- **Real-time**: WebSocket subscriptions for live updates
- **Storage**: Supabase Storage for future file uploads

## Core Database Interface

All database operations use a unified interface regardless of the underlying technology:

```typescript
interface IDatabaseClient {
  // Access code operations
  getAccessCode(code: string): Promise<DatabaseResult<AccessCodeData>>;
  claimAccessCode(code: string): Promise<DatabaseResult<AccessCodeData>>;
  markAccessCodeAsUsed(codeId: number): Promise<DatabaseResult<any>>;

  // User operations
  createUser(email: string, communityPoolId: number | string): Promise<DatabaseResult<UserData>>;
  createUserWithId(id: string | number, email: string, communityPoolId: number | string): Promise<DatabaseResult<UserData>>;
  getUserByEmail(email: string): Promise<DatabaseResult<UserData>>;
  getUserById(id: string | number): Promise<DatabaseResult<UserData>>;
  getUsersByCommunityPool(poolId: number | string): Promise<DatabaseResult<UserData[]>>;
  getUsersByAccessCode(accessCode: string): Promise<DatabaseResult<UserData[]>>;

  // Profile operations
  getProfileByUserId(userId: string | number): Promise<DatabaseResult<ProfileData>>;
  upsertProfilePhase1(userId: string | number, payload: any): Promise<DatabaseResult<ProfileData>>;
  upsertProfilePhase2(userId: string | number, payload: any): Promise<DatabaseResult<ProfileData>>;

  // Community operations
  getCommunityPoolById(poolId: number | string): Promise<DatabaseResult<any>>;

  // Utility operations
  healthCheck(): Promise<{ status: 'ok' | 'error', database: 'sqlite' | 'supabase', message?: string }>;
  close(): Promise<void>;
}
```

## Enhanced Authentication Flow

### 🔐 Access Code Resumption Logic

The new architecture supports **incomplete profile resumption**, allowing users to continue their registration even if their access code was previously used:

```typescript
// Access code verification with resumption support
const verifyAccessCode = async (accessCode: string) => {
  const code = await db.getAccessCode(accessCode);
  
  if (code.isUsed) {
    // Check if there are incomplete profiles associated with this code
    const users = await db.getUsersByAccessCode(accessCode);
    const incompleteUser = users.find(user => {
      const profile = await db.getProfileByUserId(user.id);
      return !profile || !isProfileComplete(profile);
    });
    
    if (incompleteUser) {
      return { valid: true, resumeIncomplete: true };
    }
  }
  
  return { valid: !code.isUsed };
};
```

### 🔄 Token Refresh with Profile Status

The refresh endpoint now includes profile completion status to help with client-side routing:

```typescript
// Enhanced refresh response
{
  success: true,
  message: 'Token refreshed successfully',
  profileStatus: {
    hasProfile: boolean,
    isComplete: boolean
  }
}
```
