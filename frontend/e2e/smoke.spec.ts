import { test, expect } from '@playwright/test';

const accessCode = process.env.E2E_ACCESS_CODE || 'test-valid-code';

// Minimal smoke test for onboarding to dashboard flow

test('onboarding smoke flow', async ({ page }) => {
  await page.goto('/');
  await page.fill('input[placeholder="Enter your access key"]', accessCode);
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL('/onboarding/contact');

  await page.fill('input[name="fullName"]', 'Test User');
  await page.fill('input[name="email"]', 'test@example.com');
  await page.fill('input[name="phone"]', '+1234567890');
  await page.click('button[type="submit"]');

  await expect(page).toHaveURL('/onboarding/phase1');
  await page.selectOption('select[name="gender"]', 'male');
  await page.fill('input[name="age"]', '28');
  await page.fill('input[name="location"]', 'NY');
  await page.click('button[type="submit"]');

  await expect(page).toHaveURL('/onboarding/phase2');
  await page.selectOption('select[name="religiosity"]', 'moderate');
  await page.selectOption('select[name="education"]', 'bachelor');
  await page.fill('textarea[name="bio"]', 'hello');
  await page.click('button[type="submit"]');

  await expect(page).toHaveURL('/dashboard');
  await expect(page.locator('h2')).toContainText('Your Matches');
});
