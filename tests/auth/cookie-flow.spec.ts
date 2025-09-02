import { test, expect } from '@playwright/test';

test('entering a valid used code sets auth cookie and reaches dashboard', async ({ page }) => {
  await page.goto('/login');
  await page.getByPlaceholder('Enter access code').fill(process.env.E2E_USED_CODE as string);
  const [resp] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith('/api/access/verify') && r.status() === 200),
    page.getByRole('button', { name: /continue|verify/i }).click(),
  ]);
  // cookie should be stored on the same host
  const cookies = await page.context().cookies();
  const hasAuth = cookies.some(c => c.name === 'auth_token');
  expect(hasAuth).toBeTruthy();
  await expect(page).toHaveURL(/\/(dashboard|onboarding\/(phase1|phase2|contact))$/);
});
