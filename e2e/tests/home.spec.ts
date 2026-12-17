import { expect, test } from '@playwright/test';

test.describe('Home page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('renders the hero, clock and primary actions', async ({ page }) => {
    await expect(page).toHaveTitle(/Meetly/);
    await expect(page.getByRole('heading', { name: /Meet face to face/ })).toBeVisible();
    await expect(page.getByTestId('header-clock')).toContainText(/\d{1,2}:\d{2}/);
    await expect(page.getByRole('button', { name: 'New meeting' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Join' })).toBeDisabled();
  });

  test('starts an instant meeting', async ({ page }) => {
    await page.getByRole('button', { name: 'New meeting' }).click();
    await page.getByRole('menuitem', { name: 'Start an instant meeting' }).click();
    await expect(page).toHaveURL(/\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/);
    await expect(page.getByRole('heading', { name: 'Ready to join?' })).toBeVisible();
  });

  test('creates a meeting for later and copies the link', async ({ page }) => {
    await page.getByRole('button', { name: 'New meeting' }).click();
    await page.getByRole('menuitem', { name: 'Create a meeting for later' }).click();
    const dialog = page.getByRole('dialog', { name: "Here's the link to your meeting" });
    await expect(dialog).toBeVisible();
    const link = await dialog.getByTestId('meeting-link').textContent();
    expect(link).toMatch(/\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/);

    await dialog.getByRole('button', { name: 'Copy joining info' }).click();
    await expect(
      page.getByTestId('toast').filter({ hasText: 'Copied meeting link' }),
    ).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(link);

    await dialog.getByRole('button', { name: 'Join now' }).click();
    await expect(page).toHaveURL(link!);
  });

  test('validates meeting codes before joining', async ({ page }) => {
    const input = page.getByRole('textbox', { name: 'Enter a code or link' });
    await input.fill('not a code');
    await page.getByRole('button', { name: 'Join' }).click();
    await expect(page.getByText('Enter a valid meeting code')).toBeVisible();
  });

  test('accepts codes without dashes and full links', async ({ page, request }) => {
    const { code } = await (await request.post('/api/meetings')).json();
    await page
      .getByRole('textbox', { name: 'Enter a code or link' })
      .fill(code.replace(/-/g, '').toUpperCase());
    await page.getByRole('button', { name: 'Join' }).click();
    await expect(page).toHaveURL(new RegExp(`/${code}$`));

    await page.goto('/');
    await page
      .getByRole('textbox', { name: 'Enter a code or link' })
      .fill(`https://example.com/${code}`);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/${code}$`));
  });

  test('shows keyboard shortcuts help', async ({ page }) => {
    await page.getByRole('button', { name: 'Help and keyboard shortcuts' }).click();
    const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
    await expect(dialog).toContainText('Turn microphone on / off');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('feature carousel navigates between slides', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Get a link you can share' })).toBeVisible();
    await page.getByRole('button', { name: 'Next slide' }).click();
    await expect(page.getByRole('heading', { name: 'See everyone together' })).toBeVisible();
    await page.getByRole('tab', { name: 'Slide 3' }).click();
    await expect(page.getByRole('heading', { name: 'Your meeting is safe' })).toBeVisible();
  });
});

test.describe('Routing', () => {
  test('unknown meeting shows a helpful error', async ({ page }) => {
    await page.goto('/zzz-zzzz-zzz');
    await expect(page.getByRole('heading', { name: 'Check your meeting code' })).toBeVisible();
    await page.getByRole('button', { name: 'Return to home screen' }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('malformed paths show page not found', async ({ page }) => {
    await page.goto('/some/deep/path');
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  });
});
