import { expect, test } from '@playwright/test';
import { closeAll, createMeeting, joinMeeting } from '../fixtures/meeting';

test.describe('Lobby (pre-join)', () => {
  test('shows a live camera preview with working toggles', async ({ page, request }) => {
    const code = await createMeeting(request);
    await page.goto(`/${code}`);
    const video = page.getByTestId('preview-video');
    await expect(video).toBeVisible();
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.videoWidth))
      .toBeGreaterThan(0);
    await expect(page.getByTestId('presence')).toHaveText('No one else is here');

    await page.getByRole('button', { name: /Turn off camera/ }).click();
    await expect(page.getByText('Camera is off')).toBeVisible();
    await expect(video).toBeHidden();
    await page.getByRole('button', { name: /Turn on camera/ }).click();
    await expect(page.getByTestId('preview-video')).toBeVisible();

    await page.getByRole('button', { name: /Turn off microphone/ }).click();
    await expect(page.getByTestId('preview').getByTestId('mic-off-indicator')).toBeVisible();
  });

  test('lists media devices', async ({ page, request }) => {
    const code = await createMeeting(request);
    await page.goto(`/${code}`);
    await expect(page.getByRole('combobox', { name: 'Microphone' })).toBeAttached();
    await expect(page.getByRole('combobox', { name: 'Camera' })).toBeAttached();
  });

  test('requires a name and remembers it', async ({ page, request }) => {
    const code = await createMeeting(request);
    await page.goto(`/${code}`);
    const join = page.getByRole('button', { name: 'Join now' });
    await expect(join).toBeDisabled();
    await page.getByLabel('Your name').fill('   ');
    await expect(join).toBeDisabled();
    await page.getByLabel('Your name').fill('Ada Lovelace');
    await expect(join).toBeEnabled();
    await expect(page.getByTestId('preview')).toContainText('Ada Lovelace');
    await join.click();
    await expect(page.getByTestId('meeting-room')).toBeVisible();

    await page.goto(`/${code}`);
    await expect(page.getByLabel('Your name')).toHaveValue('Ada Lovelace');
  });

  test('canonicalises dash-less meeting URLs', async ({ page, request }) => {
    const code = await createMeeting(request);
    await page.goto(`/${code.replace(/-/g, '')}`);
    await expect(page).toHaveURL(new RegExp(`/${code}$`));
  });

  test('shows who is already in the call', async ({ browser, page, request }) => {
    const code = await createMeeting(request);
    const host = await joinMeeting(browser, code, 'Host');
    await page.goto(`/${code}`);
    await expect(page.getByTestId('presence')).toHaveText('1 person is in this call');
    await closeAll(host);
    await expect(page.getByTestId('presence')).toHaveText('No one else is here', {
      timeout: 20_000,
    });
  });

  test('keyboard shortcuts toggle devices', async ({ page, request }) => {
    const code = await createMeeting(request);
    await page.goto(`/${code}`);
    await expect(page.getByTestId('preview-video')).toBeVisible();
    const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
    await page.keyboard.press(`${mod}+d`);
    await expect(page.getByRole('button', { name: /Turn on microphone/ })).toBeVisible();
    await page.keyboard.press(`${mod}+e`);
    await expect(page.getByText('Camera is off')).toBeVisible();
  });
});
