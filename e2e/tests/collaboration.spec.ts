import { expect, test } from '@playwright/test';
import {
  closeAll,
  createMeeting,
  expectReceivingVideo,
  joinMeeting,
  presentationTile,
  tile,
} from '../fixtures/meeting';

test.describe('Collaboration features', () => {
  test('raise and lower hand', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const alice = await joinMeeting(browser, code, 'Alice');
    const bob = await joinMeeting(browser, code, 'Bob');

    await alice.page.getByRole('button', { name: 'Raise hand' }).click();
    await expect(alice.page.getByRole('button', { name: 'Lower hand' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(tile(bob.page, 'Alice').getByLabel('Hand raised')).toBeVisible();
    await expect(
      bob.page.getByTestId('toast').filter({ hasText: 'Alice raised a hand' }),
    ).toBeVisible();

    await bob.page.getByRole('button', { name: 'People' }).click();
    const raised = bob.page.getByRole('region', { name: 'Raised hands' });
    await expect(raised).toContainText('Alice');

    await alice.page.getByRole('button', { name: 'Lower hand' }).click();
    await expect(tile(bob.page, 'Alice').getByLabel('Hand raised')).toHaveCount(0);
    await expect(raised).toHaveCount(0);
    await closeAll(alice, bob);
  });

  test('emoji reactions are broadcast', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const alice = await joinMeeting(browser, code, 'Alice');
    const bob = await joinMeeting(browser, code, 'Bob');

    await alice.page.getByRole('button', { name: 'Send a reaction' }).click();
    await alice.page.getByRole('button', { name: 'React with 🎉' }).click();
    await expect(alice.page.getByTestId('reaction').filter({ hasText: 'You' })).toBeVisible();
    await expect(bob.page.getByTestId('reaction').filter({ hasText: '🎉' })).toContainText('Alice');
    await expect(bob.page.getByTestId('reaction')).toHaveCount(0, { timeout: 10_000 });
    await closeAll(alice, bob);
  });

  test('participants panel lists everyone and supports search', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const alice = await joinMeeting(browser, code, 'Alice Host');
    const bob = await joinMeeting(browser, code, 'Bob Guest');

    await bob.page.getByRole('button', { name: 'People' }).click();
    const panel = bob.page.getByRole('complementary', { name: 'People' });
    const rows = panel.getByTestId('participant-row');
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText('Bob Guest (You)');
    await expect(
      panel.getByTestId('participant-row').filter({ hasText: 'Alice Host' }),
    ).toContainText('Meeting host');
    // Guests cannot moderate.
    await expect(panel.getByRole('button', { name: /More actions/ })).toHaveCount(0);

    await panel.getByRole('textbox', { name: 'Search for people' }).fill('alice');
    await expect(rows).toHaveCount(1);
    await panel.getByRole('textbox', { name: 'Search for people' }).fill('nobody');
    await expect(panel).toContainText('No one matches');

    await panel.getByRole('button', { name: 'Add people' }).click();
    expect(await bob.page.evaluate(() => navigator.clipboard.readText())).toContain(code);
    await closeAll(alice, bob);
  });

  test('meeting details panel shares the joining link', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const alice = await joinMeeting(browser, code, 'Alice');
    await alice.page.getByRole('button', { name: 'Meeting details' }).click();
    const panel = alice.page.getByRole('complementary', { name: 'Meeting details' });
    await expect(panel.getByTestId('meeting-link')).toHaveText(new RegExp(`/${code}$`));
    await panel.getByRole('button', { name: 'Copy joining info' }).click();
    expect(await alice.page.evaluate(() => navigator.clipboard.readText())).toMatch(
      new RegExp(`/${code}$`),
    );
    await closeAll(alice);
  });

  test('screen sharing shows a presentation to others', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const alice = await joinMeeting(browser, code, 'Alice');
    const bob = await joinMeeting(browser, code, 'Bob');
    await expectReceivingVideo(bob.page, 'Alice');

    await alice.page.getByRole('button', { name: 'Present now' }).click();
    await expect(alice.page.getByTestId('presenting-notice')).toBeVisible();

    const presentation = presentationTile(bob.page, 'Alice');
    await expect(presentation).toBeVisible();
    await expect(presentation).toHaveAttribute('data-video-active', 'true');
    await expect(bob.page.locator('[data-layout="spotlight"]')).toBeVisible();
    await expect
      .poll(() => presentation.locator('video').evaluate((v: HTMLVideoElement) => v.videoWidth))
      .toBeGreaterThan(0);

    // A participant who joins mid-presentation also receives it.
    const carol = await joinMeeting(browser, code, 'Carol');
    await expect(presentationTile(carol.page, 'Alice')).toHaveAttribute(
      'data-video-active',
      'true',
    );

    await alice.page
      .getByTestId('presenting-notice')
      .getByRole('button', { name: 'Stop presenting' })
      .click();
    await expect(presentationTile(bob.page, 'Alice')).toHaveCount(0);
    await expect(alice.page.getByRole('button', { name: 'Present now' })).toBeVisible();
    await closeAll(alice, bob, carol);
  });

  test('layouts and pinning', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const a = await joinMeeting(browser, code, 'Ann');
    const b = await joinMeeting(browser, code, 'Ben');
    await expect(a.page.locator('[data-layout="one-on-one"]')).toBeVisible();

    await a.page.getByRole('button', { name: 'More options' }).click();
    await a.page.getByRole('menuitemradio', { name: 'Tiled layout' }).click();
    await expect(a.page.locator('[data-layout="grid"]')).toBeVisible();

    await a.page.getByRole('button', { name: 'More options' }).click();
    await a.page.getByRole('menuitemradio', { name: 'Spotlight layout' }).click();
    await expect(a.page.locator('[data-layout="spotlight"]')).toBeVisible();

    await a.page.getByRole('button', { name: 'More options' }).click();
    await a.page.getByRole('menuitemradio', { name: 'Tiled layout' }).click();
    await tile(a.page, 'Ann').hover();
    await a.page.getByRole('button', { name: 'Pin Ann (You)' }).click();
    await expect(a.page.locator('[data-layout="spotlight"]')).toBeVisible();
    await a.page.getByRole('button', { name: 'Unpin Ann (You)' }).click({ force: true });
    await expect(a.page.locator('[data-layout="grid"]')).toBeVisible();
    await closeAll(a, b);
  });

  test('settings dialog lists devices', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const alice = await joinMeeting(browser, code, 'Alice');
    await alice.page.getByRole('button', { name: 'More options' }).click();
    await alice.page.getByRole('menuitem', { name: 'Settings' }).click();
    const dialog = alice.page.getByRole('dialog', { name: 'Settings' });
    await expect(dialog.getByRole('combobox', { name: 'Microphone' })).toBeAttached();
    await expect(dialog.getByRole('combobox', { name: 'Camera' })).toBeAttached();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(dialog).toBeHidden();
    await closeAll(alice);
  });
});

test.describe('Host controls', () => {
  test('host can mute a participant', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const host = await joinMeeting(browser, code, 'Host');
    const guest = await joinMeeting(browser, code, 'Guest');

    await host.page.getByRole('button', { name: 'People' }).click();
    await host.page.getByRole('button', { name: 'More actions for Guest' }).click();
    await host.page.getByRole('menuitem', { name: 'Mute for everyone' }).click();

    await expect(
      guest.page.getByTestId('toast').filter({ hasText: 'Host muted you' }),
    ).toBeVisible();
    await expect(guest.page.getByRole('button', { name: 'Turn on microphone' })).toBeVisible();
    await expect(tile(host.page, 'Guest')).toHaveAttribute('data-audio-on', 'false');
    await closeAll(host, guest);
  });

  test('host can remove a participant', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const host = await joinMeeting(browser, code, 'Host');
    const guest = await joinMeeting(browser, code, 'Guest');

    await host.page.getByRole('button', { name: 'People' }).click();
    await host.page.getByRole('button', { name: 'More actions for Guest' }).click();
    await host.page.getByRole('menuitem', { name: 'Remove from the call' }).click();

    await expect(
      guest.page.getByRole('heading', { name: "You've been removed from the meeting" }),
    ).toBeVisible();
    await expect(guest.page.getByRole('button', { name: 'Rejoin' })).toHaveCount(0);
    await expect(tile(host.page, 'Guest')).toHaveCount(0);
    await closeAll(host, guest);
  });

  test('host role transfers when the host leaves', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const host = await joinMeeting(browser, code, 'Host');
    const guest = await joinMeeting(browser, code, 'Guest');
    await host.page.getByRole('button', { name: 'Leave call' }).click();
    await expect(
      guest.page.getByTestId('toast').filter({ hasText: 'You are now the meeting host' }),
    ).toBeVisible();
    await guest.page.getByRole('button', { name: 'People' }).click();
    await expect(guest.page.getByTestId('participant-row').first()).toContainText('Meeting host');
    await closeAll(host, guest);
  });
});
