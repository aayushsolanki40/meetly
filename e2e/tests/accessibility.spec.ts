import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { closeAll, createMeeting, joinMeeting } from '../fixtures/meeting';

const scan = (page: Page) =>
  new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .disableRules(['color-contrast'])
    .analyze();

test.describe('Accessibility (axe, WCAG 2 A/AA)', () => {
  test('home page has no violations', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect((await scan(page)).violations).toEqual([]);
  });

  test('lobby has no violations', async ({ page, request }) => {
    await page.goto(`/${await createMeeting(request)}`);
    await expect(page.getByTestId('preview-video')).toBeVisible();
    expect((await scan(page)).violations).toEqual([]);
  });

  test('meeting room has no violations', async ({ browser, request }) => {
    const alice = await joinMeeting(browser, await createMeeting(request), 'Alice');
    await alice.page.getByRole('button', { name: 'Chat with everyone' }).click();
    expect((await scan(alice.page)).violations).toEqual([]);
    await closeAll(alice);
  });
});
