import { test, expect } from '@playwright/test';

test.describe('CAD MASTER Smoke E2E', () => {
  let pageErrors: string[] = [];
  let consoleErrors: string[] = [];

  test.beforeEach(async ({ page }) => {
    pageErrors = [];
    consoleErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Ignore expected offline/unauthenticated Firebase & HMR websocket notices in CI
        if (
          text.includes('WebSocket') ||
          text.includes('ERR_INTERNET_DISCONNECTED') ||
          text.includes('Failed to load resource') ||
          text.includes('Please check your Firebase configuration') ||
          text.includes('@firebase/firestore') ||
          text.includes('Could not reach Cloud Firestore') ||
          text.includes('auth/network-request-failed')
        ) {
          return;
        }
        consoleErrors.push(text);
      }
    });
  });

  test.afterEach(() => {
    expect(pageErrors, `Unexpected page errors: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(consoleErrors, `Unexpected console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
  });

  test('loads Studio workspace with canvas and status bar', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('banner').getByText('CAD MASTER')).toBeVisible();
    await expect(page.locator('canvas').first()).toBeVisible();
    await expect(page.getByRole('contentinfo', { name: 'Status Bar' })).toBeVisible();
  });

  test('opens History timeline popover and More overflow menu on smaller viewports', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('/');
    await expect(page.locator('canvas').first()).toBeVisible();

    const historyBtn = page.getByRole('button', { name: 'Open undo redo history timeline' });
    await expect(historyBtn).toBeVisible();
    await historyBtn.click();
    await expect(page.getByText('History Timeline')).toBeVisible();

    const moreBtn = page.getByRole('button', { name: 'More status bar controls' });
    await expect(moreBtn).toBeVisible();
    await moreBtn.click();
    await expect(page.getByText('Selection Filter', { exact: true })).toBeVisible();
  });

  test('opens Command Palette with Ctrl+K and finds Drawing Compare', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('canvas').first()).toBeVisible();
    await page.keyboard.press('Control+k');
    const search = page.getByPlaceholder(/Search tools, \.cmd\/\.dwg/i);
    await expect(search).toBeVisible();
    await search.fill('Drawing Diff');
    await expect(page.getByText('Revisions & Drawing Diff Compare')).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('switches between Studio and Classic shells cleanly', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('canvas').first()).toBeVisible();
    await page.keyboard.press('Control+k');
    const search = page.getByPlaceholder(/Search tools, \.cmd\/\.dwg/i);
    await expect(search).toBeVisible();
    await search.fill('Classic');
    await page.getByRole('button', { name: /Switch to Classic Menu\/Ribbon Layout/i }).click();
    const filter = page.getByLabel('Selection Object Filter');
    await filter.scrollIntoViewIfNeeded();
    await expect(filter).toBeVisible();
  });
});
