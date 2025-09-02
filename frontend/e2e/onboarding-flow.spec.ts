import { test, expect } from '@playwright/test';

test.describe('Complete Onboarding Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Start from the home page
    await page.goto('/');
  });

  test('should complete valid access code to dashboard flow', async ({ page }) => {
    // Step 1: Access code entry
    await expect(page.locator('h2')).toContainText('Enter Access Key');
    
    // Enter a valid access code (using a test code that should work)
    await page.fill('input[placeholder="Enter your access key"]', 'test001');
    await page.click('button[type="submit"]');
    
    // Should redirect to contact page
    await expect(page).toHaveURL('/onboarding/contact');
    await expect(page.locator('h1, h2')).toContainText('Contact Information');
    
    // Step 2: Fill contact information
    await page.fill('input[name="fullName"]', 'Test User');
    await page.fill('input[name="email"]', 'test@example.com');
    await page.fill('input[name="phone"]', '+1234567890');
    await page.click('button[type="submit"]');
    
    // Should redirect to phase1
    await expect(page).toHaveURL('/onboarding/phase1');
    await expect(page.locator('h1, h2')).toContainText(/Phase 1|Personal/);
    
    // Step 3: Fill Phase 1 form
    // Fill basic personal information
    await page.selectOption('select[name="gender"]', 'male');
    await page.fill('input[name="age"]', '28');
    await page.fill('input[name="location"]', 'New York, NY');
    
    // Continue to next step
    await page.click('button[type="submit"]');
    
    // Should redirect to phase2
    await expect(page).toHaveURL('/onboarding/phase2');
    await expect(page.locator('h1, h2')).toContainText(/Phase 2|Preferences/);
    
    // Step 4: Fill Phase 2 form
    // Fill preference information
    await page.selectOption('select[name="religiosity"]', 'moderate');
    await page.selectOption('select[name="education"]', 'bachelor');
    await page.fill('textarea[name="bio"]', 'Test bio for E2E testing');
    
    // Submit final form
    await page.click('button[type="submit"]');
    
    // Step 5: Should redirect to dashboard and show matches
    await expect(page).toHaveURL('/dashboard');
    
    // Verify dashboard loads with proper content
    await expect(page.locator('h1, h2')).toContainText(/Dashboard|Matches|Welcome/);
    
    // Should show either matches or empty state
    const hasMatches = await page.locator('.match-card').count() > 0;
    const emptyState = page.locator('[data-testid="empty-state"]');
    const hasEmptyState = (await emptyState.count()) > 0;

    expect(hasMatches || hasEmptyState).toBeTruthy();
    if (hasEmptyState) {
      await expect(emptyState).toContainText('No matches yet, we’ll notify you when new ones are available');
    }
  });

  test('should show friendly error for invalid access code', async ({ page }) => {
    // Enter invalid access code
    await page.fill('input[placeholder="Enter your access key"]', 'invalid-code-123');
    await page.click('button[type="submit"]');
    
    // Should stay on same page and show error
    await expect(page).toHaveURL('/');
    
    // Look for error message
    const errorMessage = page.locator('.bg-red-50, .text-red-700, [data-testid="error-message"]');
    await expect(errorMessage).toBeVisible();
    await expect(errorMessage).toContainText(/invalid|error|not found/i);
    
    // Verify form is still interactive
    await expect(page.locator('input[placeholder="Enter your access key"]')).toBeEnabled();
    await expect(page.locator('button[type="submit"]')).toBeEnabled();
  });

  test.skip('should block suspended user', async ({ page }) => {
    // Try to use an access code for a suspended user
    await page.fill('input[placeholder="Enter your access key"]', 'suspended-user-code');
    await page.click('button[type="submit"]');
    
    // Should redirect to suspended page or show suspended message
    const currentUrl = page.url();
    const isSuspendedPage = currentUrl.includes('/suspended');
    const hasSuspendedMessage = await page.locator('text=suspended').count() > 0;
    
    expect(isSuspendedPage || hasSuspendedMessage).toBeTruthy();
    
    if (isSuspendedPage) {
      await expect(page).toHaveURL('/suspended');
      await expect(page.locator('h1, h2')).toContainText(/suspended/i);
    }
  });

  test('should handle form validation errors gracefully', async ({ page }) => {
    // Use valid access code to get to contact page
    await page.fill('input[placeholder="Enter your access key"]', 'test001');
    await page.click('button[type="submit"]');
    
    await expect(page).toHaveURL('/onboarding/contact');
    
    // Try to submit empty contact form
    await page.click('button[type="submit"]');
    
    // Should show validation errors
    const errorElements = page.locator('.text-red-500, .text-red-700, [data-testid="error"]');
    const errorCount = await errorElements.count();
    
    expect(errorCount).toBeGreaterThan(0);
    
    // Should stay on contact page
    await expect(page).toHaveURL('/onboarding/contact');
  });

  test('should preserve form data when navigating back', async ({ page }) => {
    // Complete flow up to phase1
    await page.fill('input[placeholder="Enter your access key"]', 'test001');
    await page.click('button[type="submit"]');
    
    await expect(page).toHaveURL('/onboarding/contact');
    
    await page.fill('input[name="fullName"]', 'Test User');
    await page.fill('input[name="email"]', 'test@example.com');
    await page.fill('input[name="phone"]', '+1234567890');
    await page.click('button[type="submit"]');
    
    await expect(page).toHaveURL('/onboarding/phase1');
    
    // Fill some phase1 data
    await page.selectOption('select[name="gender"]', 'male');
    await page.fill('input[name="age"]', '28');
    
    // Go back to contact page
    await page.goBack();
    
    // Verify contact data is preserved
    await expect(page.locator('input[name="fullName"]')).toHaveValue('Test User');
    await expect(page.locator('input[name="email"]')).toHaveValue('test@example.com');
  });
});