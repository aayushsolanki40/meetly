import {
  expect,
  type Browser,
  type BrowserContext,
  type Page,
  type APIRequestContext,
} from '@playwright/test';

export interface Participant {
  context: BrowserContext;
  page: Page;
  name: string;
}

export async function createMeeting(request: APIRequestContext): Promise<string> {
  const res = await request.post('/api/meetings');
  expect(res.status()).toBe(201);
  const body = (await res.json()) as { code: string };
  return body.code;
}

/** Opens the lobby for `code`, waits for the camera preview and joins. */
export async function joinMeeting(
  browser: Browser,
  code: string,
  name: string,
  options: { audio?: boolean; video?: boolean; viewport?: { width: number; height: number } } = {},
): Promise<Participant> {
  const context = await browser.newContext({
    permissions: ['camera', 'microphone', 'clipboard-read', 'clipboard-write'],
    viewport: options.viewport ?? { width: 1280, height: 800 },
  });
  const page = await context.newPage();
  await page.goto(`/${code}`);
  await expect(page.getByRole('heading', { name: 'Ready to join?' })).toBeVisible();
  await expect(page.getByTestId('preview-video')).toBeVisible();

  if (options.audio === false)
    await page.getByRole('button', { name: /Turn off microphone/ }).click();
  if (options.video === false) await page.getByRole('button', { name: /Turn off camera/ }).click();

  await page.getByLabel('Your name').fill(name);
  await page.getByRole('button', { name: 'Join now' }).click();
  await expect(page.getByTestId('meeting-room')).toBeVisible();
  return { context, page, name };
}

export const tile = (page: Page, name: string) =>
  page.locator(`[data-testid="participant-tile"][data-name="${name}"][data-presentation="false"]`);

export const presentationTile = (page: Page, name: string) =>
  page.locator(`[data-testid="participant-tile"][data-name="${name}"][data-presentation="true"]`);

/** Asserts that a remote tile is connected and actually rendering decoded frames. */
export async function expectReceivingVideo(page: Page, name: string): Promise<void> {
  const t = tile(page, name);
  await expect(t).toHaveAttribute('data-connection', 'connected');
  await expect(t).toHaveAttribute('data-video-active', 'true');
  await expect
    .poll(async () =>
      t
        .locator('video')
        .evaluate((v: HTMLVideoElement) => (v.videoWidth > 0 && !v.paused ? v.currentTime : 0)),
    )
    .toBeGreaterThan(0);
}

export async function closeAll(...participants: Participant[]): Promise<void> {
  await Promise.all(participants.map((p) => p.context.close().catch(() => undefined)));
}
