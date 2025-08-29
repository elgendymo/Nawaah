import { test, expect } from '@playwright/test';

test.describe('access flow', () => {
  test.skip('valid code redirects to contact then dashboard', async ({ page }) => {
    await page.goto('/');
    await page.fill('input', 'VALID');
    await page.click('text=Continue');
    await expect(page).toHaveURL('/onboarding/contact');
  });
});
