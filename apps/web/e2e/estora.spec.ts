import { test, expect } from '@playwright/test';

test.describe('ESTORA Luxury Real Estate Platform E2E', () => {
  test('homepage renders editorial hero and allows switching to Arabic RTL', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('ESTORA').first()).toBeVisible();
    await expect(page.getByText('Spaces That Define The Way You Live.')).toBeVisible();

    await page.getByRole('button', { name: 'Switch language' }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  });

  test('discovery page filters live residences and opens detail view', async ({ page }) => {
    await page.goto('/discover?city=New%20Cairo');
    await expect(page.getByText('Curated Egyptian Residences')).toBeVisible();
    const firstCard = page.locator('article a').first();
    await expect(firstCard).toBeVisible();
    await firstCard.click();
    await expect(page.getByText('Architectural Overview')).toBeVisible();
  });

  test('AI concierge runs natural language search and valuation', async ({ page }) => {
    await page.goto('/ai-concierge');
    await page.getByRole('button', { name: 'Run AI Match' }).click();
    await expect(page.getByText('Verified Query Summary')).toBeVisible();

    await page.getByRole('button', { name: 'Valuation' }).click();
    await page.getByRole('button', { name: 'Estimate Market Range' }).click();
    await expect(page.getByText('Estimated Valuation Range')).toBeVisible();
  });
});
