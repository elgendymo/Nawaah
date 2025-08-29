# E2E Testing with Playwright

This directory contains end-to-end tests for the Nawaah frontend application using Playwright.

## Test Structure

### `onboarding-flow.spec.ts`
Complete user journey tests including:
- **Happy Path**: Valid access code → contact → phase1 → phase2 → dashboard
- **Error Scenarios**: Invalid access code, suspended user, form validation
- **Data Persistence**: Form data preservation during navigation

### `api-integration.spec.ts` 
API endpoint testing with Zod validation:
- **Request Validation**: Schema validation for all endpoints
- **Response Consistency**: Standardized error/success response formats
- **Authentication**: Cookie-based auth flow testing
- **Error Handling**: Malformed requests, trace ID propagation

## Running Tests

```bash
# Run all E2E tests
npm run test:e2e

# Run with UI mode for debugging
npm run test:e2e:ui

# Run specific test file
npx playwright test onboarding-flow.spec.ts

# Run with specific browser
npx playwright test --project=chromium
```

## Test Configuration

Tests are configured in `playwright.config.ts` with:
- **Multi-browser support**: Chromium, Firefox, WebKit
- **Mobile testing**: Pixel 5, iPhone 12 simulation
- **Automatic retries**: 2 retries on CI, 0 locally
- **Parallel execution**: Full parallelization for speed
- **Video/Screenshots**: Captured on failures for debugging

## Test Data

Tests use deterministic test data:
- `test-valid-code` - Valid access code for happy path
- `invalid-code-123` - Invalid code for error testing  
- `suspended-user-code` - Code for suspended user testing

## CI Integration

Tests run automatically in GitHub Actions:
1. **Unit tests pass** → **Build succeeds** → **E2E tests run**
2. **Preview deployment** → **E2E tests against live preview**
3. **Coverage thresholds** enforced (70% minimum)

## Debugging

When tests fail:
1. Check artifacts in `test-results/` directory
2. Review video recordings for failed tests
3. Use `--debug` flag for step-by-step execution
4. Enable `--ui` mode for interactive debugging

## Test Principles

- **Real user flows**: Tests simulate actual user behavior
- **API contract validation**: Zod schemas ensure API reliability
- **Cross-browser compatibility**: Tests across major browsers
- **Mobile responsiveness**: Touch and mobile viewport testing
- **Error resilience**: Comprehensive error scenario coverage