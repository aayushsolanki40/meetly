import { expect, test } from '@playwright/test';

test.describe('Mobile layout', () => {
  test('home page stacks content and keeps actions reachable', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'New meeting' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Enter a code or link' })).toBeVisible();
  });

  test('in-call controls and full-screen panels work on a phone', async ({ page, request }) => {
    const { code } = await (await request.post('/api/meetings')).json();
    await page.goto(`/${code}`);
    await page.getByLabel('Your name').fill('Mobile User');
    await page.getByRole('button', { name: 'Join now' }).click();
    await expect(page.getByTestId('meeting-room')).toBeVisible();

    for (const name of [
      'Turn off microphone',
      'Turn off camera',
      'Leave call',
      'People',
      'Chat with everyone',
    ]) {
      await expect(page.getByRole('button', { name })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Chat with everyone' }).click();
    const panel = page.getByRole('complementary', { name: 'In-call messages' });
    const box = await panel.boundingBox();
    const viewport = page.viewportSize()!;
    expect(Math.round(box!.width)).toBe(viewport.width);
    await page.getByRole('button', { name: 'Close in-call messages' }).click();
    await expect(panel).toBeHidden();
  });
});
