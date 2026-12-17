import { expect, test } from '@playwright/test';
import {
  closeAll,
  createMeeting,
  expectReceivingVideo,
  joinMeeting,
  tile,
} from '../fixtures/meeting';

test.describe('Video call', () => {
  test('a solo participant sees their own tile and the meeting code', async ({
    browser,
    request,
  }) => {
    const code = await createMeeting(request);
    const alice = await joinMeeting(browser, code, 'Alice');
    await expect(alice.page.getByTestId('participant-tile')).toHaveCount(1);
    await expect(tile(alice.page, 'Alice')).toHaveAttribute('data-local', 'true');
    await expect(tile(alice.page, 'Alice')).toHaveAttribute('data-video-active', 'true');
    await expect(alice.page.getByTestId('meeting-code')).toHaveText(code);
    await closeAll(alice);
  });

  test('two participants exchange live audio and video', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const alice = await joinMeeting(browser, code, 'Alice');
    const bob = await joinMeeting(browser, code, 'Bob');

    await expect(alice.page.getByTestId('toast').filter({ hasText: 'Bob joined' })).toBeVisible();
    await expectReceivingVideo(alice.page, 'Bob');
    await expectReceivingVideo(bob.page, 'Alice');

    // 1:1 layout: remote fills the stage, self is a floating tile.
    await expect(alice.page.locator('[data-layout="one-on-one"]')).toBeVisible();

    // Remote audio is played through a dedicated <audio> element with a live track.
    await expect
      .poll(() =>
        bob.page.getByTestId('remote-audio').evaluate((el: HTMLAudioElement) => {
          const track = (el.srcObject as MediaStream | null)?.getAudioTracks()[0];
          return track?.readyState;
        }),
      )
      .toBe('live');

    await closeAll(alice, bob);
  });

  test('microphone and camera state propagate to other participants', async ({
    browser,
    request,
  }) => {
    const code = await createMeeting(request);
    const alice = await joinMeeting(browser, code, 'Alice');
    const bob = await joinMeeting(browser, code, 'Bob');
    await expectReceivingVideo(bob.page, 'Alice');

    await alice.page.getByRole('button', { name: 'Turn off microphone' }).click();
    await expect(tile(bob.page, 'Alice')).toHaveAttribute('data-audio-on', 'false');
    await expect(tile(bob.page, 'Alice').getByTestId('mic-off-indicator')).toBeVisible();

    await alice.page.getByRole('button', { name: 'Turn on microphone' }).click();
    await expect(tile(bob.page, 'Alice')).toHaveAttribute('data-audio-on', 'true');

    await alice.page.getByRole('button', { name: 'Turn off camera' }).click();
    await expect(tile(bob.page, 'Alice')).toHaveAttribute('data-video-active', 'false');
    await expect(tile(bob.page, 'Alice').getByRole('img', { name: 'Alice' })).toBeVisible();

    await alice.page.getByRole('button', { name: 'Turn on camera' }).click();
    await expectReceivingVideo(bob.page, 'Alice');

    await closeAll(alice, bob);
  });

  test('joining with camera and mic off is reflected remotely', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const alice = await joinMeeting(browser, code, 'Alice', { audio: false, video: false });
    const bob = await joinMeeting(browser, code, 'Bob');
    await expect(tile(bob.page, 'Alice')).toHaveAttribute('data-connection', 'connected');
    await expect(tile(bob.page, 'Alice')).toHaveAttribute('data-audio-on', 'false');
    await expect(tile(bob.page, 'Alice')).toHaveAttribute('data-video-active', 'false');
    // Alice still receives Bob's media.
    await expectReceivingVideo(alice.page, 'Bob');
    await closeAll(alice, bob);
  });

  test('three participants form a full mesh grid', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const a = await joinMeeting(browser, code, 'Ann');
    const b = await joinMeeting(browser, code, 'Ben');
    const c = await joinMeeting(browser, code, 'Cat');

    for (const p of [a, b, c]) {
      await expect(p.page.locator('[data-layout="grid"]')).toBeVisible();
      await expect(p.page.getByTestId('participant-tile')).toHaveCount(3);
      for (const other of [a, b, c].filter((x) => x !== p)) {
        await expectReceivingVideo(p.page, other.name);
      }
    }
    await expect(a.page.getByRole('button', { name: 'People' }).locator('..')).toContainText('3');
    await closeAll(a, b, c);
  });

  test('leaving updates everyone and allows rejoining', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const alice = await joinMeeting(browser, code, 'Alice');
    const bob = await joinMeeting(browser, code, 'Bob');
    await expectReceivingVideo(alice.page, 'Bob');

    await bob.page.getByRole('button', { name: 'Leave call' }).click();
    await expect(bob.page.getByRole('heading', { name: 'You left the meeting' })).toBeVisible();
    await expect(
      alice.page.getByTestId('toast').filter({ hasText: 'Bob left the meeting' }),
    ).toBeVisible();
    await expect(tile(alice.page, 'Bob')).toHaveCount(0);

    await bob.page.getByRole('button', { name: 'Rejoin' }).click();
    await expect(bob.page.getByRole('heading', { name: 'Ready to join?' })).toBeVisible();
    await bob.page.getByRole('button', { name: 'Join now' }).click();
    await expectReceivingVideo(alice.page, 'Bob');
    await expectReceivingVideo(bob.page, 'Alice');

    await closeAll(alice, bob);
  });

  test('closing the tab removes the participant', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const alice = await joinMeeting(browser, code, 'Alice');
    const bob = await joinMeeting(browser, code, 'Bob');
    await expect(tile(alice.page, 'Bob')).toHaveCount(1);
    await bob.context.close();
    await expect(tile(alice.page, 'Bob')).toHaveCount(0, { timeout: 30_000 });
    await closeAll(alice);
  });

  test('return to home from the left screen', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const alice = await joinMeeting(browser, code, 'Alice');
    await alice.page.getByRole('button', { name: 'Leave call' }).click();
    await alice.page.getByRole('button', { name: 'Return to home screen' }).click();
    await expect(alice.page.getByRole('heading', { name: /Meet face to face/ })).toBeVisible();
    await closeAll(alice);
  });
});
