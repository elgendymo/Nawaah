# Integration Testing Guide 🧪

> **Complete integration testing suite for the Nawaah matching system**

## Overview

This guide covers the comprehensive integration testing framework for the Nawaah platform's matching system. The tests verify the complete end-to-end matching flow from user registration to receiving matches, including all automatic triggers and score comparison features.

## Test Structure

### **Test Types**

#### 1. **Happy Path Tests** (`matching-flow-happy-path.test.js`)
Tests the complete successful flow:
- User registration with valid access codes
- Profile completion (Phase 1 & 2) 
- Automatic match triggering for new users
- Match regeneration when new candidates join
- Score comparison and updates
- Manual match generation
- Batch processing
- Admin backfill operations

#### 2. **Sad Path Tests** (`matching-flow-sad-path.test.js`)
Tests error handling and failure scenarios:
- Invalid access codes
- Incomplete profile access attempts
- Authentication failures
- Unauthorized operations
- Rate limiting
- Malformed requests
- Method not allowed scenarios

## Running Integration Tests

### **Quick Start**

```bash
# Run all integration tests with automatic server management
npm run test:integration

# Run only happy path tests
npm run test:integration:happy

# Run only sad path tests  
npm run test:integration:sad
```

### **Manual Setup**

If you prefer to manage the server manually:

```bash
# Terminal 1: Start development server
cd frontend && npm run dev

# Terminal 2: Run tests against running server
npx jest --config jest.integration.config.js
```

## Test Configuration

### **Environment Variables**

```bash
# Test configuration
TEST_BASE_URL=http://localhost:3002    # Server URL for tests
INTERNAL_API_KEY=dev-internal-key-not-secure
ADMIN_API_KEY=dev-admin-key-not-secure
CRON_SECRET=dev-cron-secret-not-secure

# Test database
FORCE_SQLITE=true                      # Use SQLite for testing
DATABASE_PATH=./data/identifier.sqlite

# Test behavior
VERBOSE_TESTS=true                     # Show detailed test logs
```

### **Jest Configuration** (`jest.integration.config.js`)

- **Test Environment**: Node.js
- **Test Pattern**: `tests/integration/**/*.test.js`
- **Timeout**: 60 seconds per test
- **Execution**: Sequential (no parallel execution)
- **Reports**: HTML report generated in `tests/integration/reports/`

## Test Data & Setup

### **Test Users**

The tests use carefully designed test users with different compatibility levels:

#### **Female Seeker** (High Standards)
```javascript
{
  email: 'happy.seeker@test.nawaah.local',
  accessCode: 'TEST001',
  profile: {
    age: 26,
    city: 'Amsterdam',
    prayerFrequency: 'FIVE_TIMES_DAILY',
    educationLevel: 'MASTERS',
    deenRank: 5,  // Deen is most important
    // ... other attributes
  }
}
```

#### **High Compatibility Male**
```javascript
{
  email: 'happy.candidate1@test.nawaah.local', 
  accessCode: 'TEST002',
  profile: {
    age: 28,
    city: 'Amsterdam',        // Same city
    prayerFrequency: 'FIVE_TIMES_DAILY', // Same level
    educationLevel: 'MASTERS', // Same level
    deenRank: 5,              // Same priority
    // ... compatible attributes
  }
  // Expected compatibility: 90%+
}
```

#### **Medium Compatibility Male**
```javascript
{
  email: 'happy.candidate2@test.nawaah.local',
  accessCode: 'TEST003', 
  profile: {
    age: 32,
    city: 'Rotterdam',        // Different city
    prayerFrequency: 'REGULARLY', // Lower level
    educationLevel: 'BACHELORS',  // Lower education
    deenRank: 3,              // Different priority
    // ... moderately compatible
  }
  // Expected compatibility: 70-85%
}
```

### **Database Setup**

Tests automatically reset the database using:
```javascript
execSync('node scripts/add-frontend-test-data.js');
```

This ensures clean, consistent test data for each run.

## API Endpoints Tested

### **Authentication Flow**
- `POST /api/auth/verify-code` - Access code verification
- `POST /api/auth/register` - User registration
- `POST /api/profile/phase1` - Basic profile completion
- `POST /api/profile/phase2` - Value rankings (triggers matching)

### **Matching System**
- `GET /api/matches` - View current matches
- `POST /api/matches/generate` - Manual match generation
- `POST /api/matches/compare-scores` - Score comparison & updates
- `POST /api/matches/trigger-batch` - Batch processing (Admin)

### **Admin Operations**
- `POST /api/admin/backfill-matches` - Historical match generation
- `POST /api/cron/batch` - Batch generation (scheduled once per day; interval configured in `config/deployment/cron.config`)

### **Utility**
- `GET /api/health` - System health check

## Test Scenarios

### **Happy Path Flow**

1. **Female Seeker Registration**
   - ✅ Verify access code validity
   - ✅ Successful registration
   - ✅ Profile Phase 1 completion
   - ✅ Profile Phase 2 completion (triggers automatic matching)
   - ✅ Initially no matches (no male candidates)

2. **High Compatibility Male Joins**
   - ✅ Male registration and profile completion
   - ✅ Female seeker gets automatic matches (85%+ compatibility)
   - ✅ Match reasons are properly generated

3. **Medium Compatibility Male Joins**
   - ✅ Second male registration and profile completion
   - ✅ Female seeker now has multiple matches
   - ✅ Matches sorted by compatibility score
   - ✅ All matches above 70% threshold

4. **Score Comparison System**
   - ✅ Compare current vs. potential match scores
   - ✅ Update matches with improved scores (10+ point increases)
   - ✅ Report comparison results

5. **Manual Operations**
   - ✅ Manual match generation
   - ✅ Batch processing for community pool
   - ✅ Admin backfill (dry run & actual)

### **Sad Path Scenarios**

1. **Authentication Failures**
   - ❌ Invalid access codes rejected
   - ❌ Duplicate email registration rejected
   - ❌ Unauthenticated requests rejected

2. **Profile Validation**
   - ❌ Missing required fields rejected
   - ❌ Invalid age (under 18) rejected
   - ❌ Duplicate value rankings rejected

3. **Authorization Failures**
   - ❌ Incomplete profiles can't access matches
   - ❌ Wrong API keys rejected
   - ❌ Wrong admin keys rejected

4. **Request Validation**
   - ❌ Wrong HTTP methods rejected (405)
   - ❌ Malformed JSON handled gracefully
   - ❌ Rate limiting enforced

5. **System Resilience**
   - ✅ System remains healthy after failures
   - ✅ Valid operations still work after errors

## Admin Backfill Endpoint

### **Purpose**
The backfill endpoint allows administrators to generate historical matches for testing or data migration purposes.

### **Usage**

#### **Dry Run** (Preview Only)
```bash
curl -X POST http://localhost:3002/api/admin/backfill-matches \
  -H "x-admin-key: your-admin-key" \
  -H "Content-Type: application/json" \
  -d '{
    "communityPoolId": "1",
    "dryRun": true
  }'
```

#### **Actual Backfill**
```bash
curl -X POST http://localhost:3002/api/admin/backfill-matches \
  -H "x-admin-key: your-admin-key" \
  -H "Content-Type: application/json" \
  -d '{
    "communityPoolId": "1", 
    "dryRun": false,
    "matchRound": 1734567890
  }'
```

#### **Specific Seekers**
```bash
curl -X POST http://localhost:3002/api/admin/backfill-matches \
  -H "x-admin-key: your-admin-key" \
  -H "Content-Type: application/json" \
  -d '{
    "communityPoolId": "1",
    "seekerIds": ["user-id-1", "user-id-2"],
    "dryRun": false
  }'
```

### **Response Format**
```javascript
{
  "success": true,
  "message": "Backfill completed for 3 seekers",
  "results": {
    "requestId": "abc123",
    "communityPoolId": "1",
    "targetSeekers": 3,
    "processedSeekers": 3,
    "failedSeekers": 0,
    "totalMatches": 12,
    "matchRound": 1734567890,
    "dryRun": false,
    "executedAt": "2024-01-15T10:30:00.000Z",
    "seekerResults": [...],
    "errors": []
  }
}
```

## Custom Jest Matchers

The integration tests include custom matchers for matching system validation:

### **`toBeValidMatchScore(received)`**
Validates match compatibility scores (70-100 range).

```javascript
expect(match.compatibilityScore).toBeValidMatchScore();
```

### **`toBeValidCompatibilityReason(received)`** 
Validates match reason structure.

```javascript
expect(match.reasons[0]).toBeValidCompatibilityReason();
```

## Test Utilities

### **Global Utilities** (`global.testUtils`)

```javascript
// Sleep utility
await testUtils.sleep(1000);

// Extract auth token from response
const token = testUtils.extractAuthToken(response);

// Generate unique test email
const email = testUtils.generateTestEmail('seeker');

// Log test progress  
testUtils.logTestProgress('Running compatibility check');

// Validate match response structure
testUtils.validateMatchResponse(response);
```

## Performance & Reliability

### **Test Execution**
- **Sequential Execution**: Tests run one at a time to avoid conflicts
- **Automatic Cleanup**: Database reset between test suites
- **Server Management**: Automatic server start/stop in test runner
- **Timeout Handling**: 60-second timeout per test

### **Error Handling**
- **Graceful Failures**: Tests continue even if some fail
- **Detailed Logging**: Comprehensive error reporting
- **Resource Cleanup**: Automatic cleanup on interruption

### **Reliability Features**
- **Server Health Checks**: Verify server availability before tests
- **Rate Limit Awareness**: Tests respect API rate limits
- **Database Isolation**: Each test suite starts with clean data

## Reports & Monitoring

### **HTML Reports**
Generated at: `tests/integration/reports/integration-test-report.html`

### **Console Output**
```
🚀 Starting Integration Test Runner...
🌐 Checking if server is running...
✅ Server is already running
🧪 Running integration tests...

📊 Test Run Summary
====================
Status: ✅ PASSED
Exit Code: 0
Base URL: http://localhost:3002
Test Report: file:///path/to/report.html
```

### **Performance Metrics**
- Test execution time
- Server startup time  
- API response times
- Match generation performance

## Troubleshooting

### **Common Issues**

#### **Server Not Starting**
```bash
# Check if port is available
lsof -i :3002

# Manual server start
cd frontend && npm run dev
```

#### **Database Issues**
```bash
# Reset test database
node scripts/add-frontend-test-data.js

# Check database file
ls -la frontend/data/identifier.sqlite
```

#### **Authentication Failures**
```bash
# Verify access codes exist
sqlite3 frontend/data/identifier.sqlite "SELECT * FROM access_codes;"
```

#### **Rate Limiting**
```bash
# Wait between test runs or adjust rate limits
# Rate limits reset automatically over time
```

### **Debug Mode**

Enable verbose logging:
```bash
VERBOSE_TESTS=true npm run test:integration
```

### **Test Isolation**

Run individual test files:
```bash
# Happy path only
npx jest tests/integration/matching-flow-happy-path.test.js

# Sad path only  
npx jest tests/integration/matching-flow-sad-path.test.js
```

## Best Practices

### **Test Design**
- ✅ Test complete flows, not individual functions
- ✅ Use realistic test data with varying compatibility
- ✅ Verify both success and error scenarios
- ✅ Test automatic triggers and manual operations

### **Data Management**
- ✅ Reset database between test suites
- ✅ Use consistent, predictable test data
- ✅ Clean up resources after tests

### **Assertions**
- ✅ Validate complete response structures
- ✅ Check compatibility scores and reasons
- ✅ Verify database state changes
- ✅ Test error messages and codes

### **Performance**
- ✅ Set appropriate timeouts
- ✅ Use sequential execution for consistency
- ✅ Monitor test execution time
- ✅ Optimize database operations

## Continuous Integration

### **GitHub Actions**
```yaml
# .github/workflows/integration-tests.yml
name: Integration Tests
on: [push, pull_request]

jobs:
  integration:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - run: npm install
      - run: npm run test:integration
      - uses: actions/upload-artifact@v3
        with:
          name: test-reports
          path: tests/integration/reports/
```

### **Pre-deployment Testing**
```bash
# Run integration tests before deployment
npm run test:integration && npm run deploy
```

This comprehensive integration testing suite ensures the Nawaah matching system works correctly end-to-end, providing confidence in the platform's reliability and user experience.