import { expect, test as base, type Page } from '@playwright/test';

// Every test fails on an uncaught error or a console error, which is how a
// hydration mismatch shows up.
export const test = base.extend<{ consoleErrors: void }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });
      await use();
      expect(errors, 'browser errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function signIn(page: Page, username: string) {
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await submitButton(page, 'Sign in').click();
  await expect(page).toHaveURL(/\/feed$/);
}

// The auth card's tabs share their names with the submit buttons.
export const submitButton = (page: Page, name: string) =>
  page.locator('form').getByRole('button', { name });

/**
 * Signs up a new user, who starts with $500 and no banks. The mock backend
 * is shared by every test, so tests that change data use their own user.
 */
export async function signUp(page: Page) {
  const username = `e2e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  await page.goto('/login');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByLabel('First name').fill('Test');
  await page.getByLabel('Last name').fill('User');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill('secret');
  await submitButton(page, 'Create account').click();
  await expect(page).toHaveURL(/\/feed$/);
  return username;
}

/** The feed opens on "Mine", which is empty for a new user. */
export async function openPublicFeed(page: Page) {
  await page.getByRole('button', { name: 'Public' }).click();
  await expect(page.locator('.tx-row').first()).toBeVisible();
}

export const balance = (page: Page) => page.locator('.topbar__balance strong');
