import { balance, expect, openPublicFeed, signIn, signUp, submitButton, test } from './fixtures';

test.describe('session', () => {
  test('signed-out visitors land on the sign-in page', async ({ page }) => {
    await page.goto('/feed');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('an unknown username shows an error', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Username').fill('nobody');
    await submitButton(page, 'Sign in').click();
    await expect(page.getByText("No user 'nobody'")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('sign in renders the server-fetched feed, sign out ends the session', async ({ page }) => {
    await signIn(page, 'walter');
    await expect(page.getByLabel('walter')).toBeVisible();
    await expect(page.locator('.tx-row').first()).toBeVisible();

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/feed');
    await expect(page).toHaveURL(/\/login$/);
  });
});

test('a like updates at once and survives a reload', async ({ page }) => {
  await signUp(page);
  await openPublicFeed(page);
  // New activity can arrive at the top of the feed, so pin one row by link.
  const href = await page.locator('.tx-row__main').first().getAttribute('href');
  const row = page.locator('.tx-row').filter({ has: page.locator(`a[href="${href}"]`) });
  const like = row.getByRole('button', { name: 'Like' });

  const wasLiked = (await like.getAttribute('class'))!.includes('liked');
  const count = Number((await like.textContent())!.replace(/\D/g, ''));
  // Server Actions are POSTs; wait for this one before reloading.
  const saved = page.waitForResponse((r) => r.request().method() === 'POST');
  await like.click();
  const expected = new RegExp(`${wasLiked ? count - 1 : count + 1}$`);
  await expect(like).toHaveText(expected);
  await saved;

  await page.reload();
  await openPublicFeed(page);
  await expect(like).toHaveText(expected);
  await expect(like).toHaveClass(wasLiked ? /^icon$/ : /liked/);
});

test.describe('new transaction wizard', () => {
  test('pays a contact and updates the balance', async ({ page }) => {
    await signUp(page);
    await expect(balance(page)).toHaveText('$500.00');
    const note = `e2e payment ${Date.now()}`;

    await page.getByRole('link', { name: '+ New' }).click();
    const next = page.getByRole('button', { name: 'Next →' });
    await expect(next).toBeDisabled();
    await page.getByLabel('Amount (USD)').fill('12.34');
    await page.getByLabel('Note').fill(note);
    await next.click();

    await page.getByRole('button', { name: /Walter White/ }).click();
    await next.click();

    const review = page.locator('.step.review');
    await expect(review).toContainText('$12.34');
    await expect(review).toContainText('Walter White');
    await page.getByRole('button', { name: 'Send' }).click();

    await expect(page.getByRole('heading', { name: 'Transaction sent' })).toBeVisible();
    await expect(page).toHaveURL(/\/feed$/);
    await expect(balance(page)).toHaveText('$487.66');

    await page.getByRole('button', { name: 'Mine' }).click();
    await expect(page.locator('.tx-row', { hasText: note })).toBeVisible();
  });

  test('paying more than the balance fails, and Back returns to review', async ({ page }) => {
    await signUp(page);
    await page.goto('/transactions/new');
    await page.getByLabel('Amount (USD)').fill('600');
    await page.getByRole('button', { name: 'Next →' }).click();
    await page.getByRole('button', { name: /Walter White/ }).click();
    await page.getByRole('button', { name: 'Next →' }).click();
    await page.getByRole('button', { name: 'Send' }).click();

    await expect(page.getByRole('heading', { name: 'Transaction failed' })).toBeVisible();
    // The message also appears as a notification; check the wizard's copy.
    await expect(page.locator('.step.failed')).toContainText(
      'Insufficient funds — your balance is $500.00.',
    );
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();

    await page.getByRole('button', { name: '← Back' }).click();
    await expect(page.locator('.step.review')).toContainText('$600.00');
    await expect(balance(page)).toHaveText('$500.00');
  });
});

test('a comment posts and is still there after a reload', async ({ page }) => {
  await signUp(page);
  await openPublicFeed(page);
  await page.locator('.tx-row__main').first().click();
  await expect(page).toHaveURL(/\/transactions\/[^/]+$/);

  const text = `e2e comment ${Date.now()}`;
  await page.getByPlaceholder('Add a comment…').fill(text);
  await page.getByRole('button', { name: 'Post' }).click();
  await expect(page.locator('.comment-list')).toContainText(text);
  await expect(page.getByPlaceholder('Add a comment…')).toHaveValue('');

  await page.reload();
  await expect(page.locator('.comment-list')).toContainText(text);
});

test('a bank account can be added and removed', async ({ page }) => {
  await signUp(page);
  await page.getByRole('link', { name: 'Banks' }).click();
  await expect(page.getByText('No bank accounts. Add one below.')).toBeVisible();

  const add = page.getByRole('button', { name: 'Add account' });
  await expect(add).toBeDisabled();
  await page.getByLabel('Bank name').fill('E2E Credit Union');
  await page.getByLabel('Account number').fill('123456789');
  await page.getByLabel('Routing number').fill('987654321');
  await add.click();

  const row = page.locator('.bank-row', { hasText: 'E2E Credit Union' });
  await expect(row).toContainText('Acct ••6789');
  await page.reload();
  await expect(row).toBeVisible();

  await row.getByRole('button', { name: 'Remove' }).click();
  await expect(row).toHaveCount(0);
  await expect(page.getByText('No bank accounts. Add one below.')).toBeVisible();
});
