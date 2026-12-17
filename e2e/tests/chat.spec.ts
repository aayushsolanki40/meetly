import { expect, test } from '@playwright/test';
import { closeAll, createMeeting, joinMeeting } from '../fixtures/meeting';

test.describe('In-call chat', () => {
  test('messages are delivered in real time with unread badges', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const alice = await joinMeeting(browser, code, 'Alice');
    const bob = await joinMeeting(browser, code, 'Bob');

    await alice.page.getByRole('button', { name: 'Chat with everyone' }).click();
    const panel = alice.page.getByRole('complementary', { name: 'In-call messages' });
    await expect(panel).toBeVisible();
    await expect(panel.getByText('No messages yet')).toBeVisible();

    const input = panel.getByRole('textbox', { name: 'Send a message to everyone' });
    await input.fill('Hello from Alice 👋');
    await input.press('Enter');
    await expect(panel.getByTestId('chat-message')).toHaveCount(1);
    await expect(panel).toContainText('You');
    await expect(input).toHaveValue('');

    // Bob gets a preview toast + unread badge while chat is closed.
    await expect(
      bob.page.getByTestId('toast').filter({ hasText: 'Hello from Alice' }),
    ).toBeVisible();
    await expect(bob.page.getByLabel('1 unread messages')).toBeVisible();

    await bob.page.getByRole('button', { name: 'Chat with everyone' }).click();
    const bobPanel = bob.page.getByRole('complementary', { name: 'In-call messages' });
    await expect(bobPanel.getByTestId('chat-message')).toContainText('Hello from Alice 👋');
    await expect(bobPanel).toContainText('Alice');
    await expect(bob.page.getByLabel('1 unread messages')).toHaveCount(0);

    // Reply using the send button; links are rendered safely.
    await bobPanel.getByRole('textbox').fill('Docs: https://example.com <script>alert(1)</script>');
    await bobPanel.getByRole('button', { name: 'Send message' }).click();
    await expect(panel.getByRole('link', { name: 'https://example.com' })).toHaveAttribute(
      'rel',
      /noopener/,
    );
    await expect(panel).toContainText('<script>alert(1)</script>');

    await closeAll(alice, bob);
  });

  test('late joiners receive chat history', async ({ browser, request }) => {
    const code = await createMeeting(request);
    const alice = await joinMeeting(browser, code, 'Alice');
    await alice.page.getByRole('button', { name: 'Chat with everyone' }).click();
    const input = alice.page.getByRole('textbox', { name: 'Send a message to everyone' });
    for (const text of ['first', 'second']) {
      await input.fill(text);
      await input.press('Enter');
    }
    const carol = await joinMeeting(browser, code, 'Carol');
    await carol.page.getByRole('button', { name: 'Chat with everyone' }).click();
    const messages = carol.page.getByTestId('chat-message');
    await expect(messages).toHaveCount(2);
    await expect(messages.first()).toContainText('first');
    await closeAll(alice, carol);
  });

  test('send button is disabled for empty messages and Shift+Enter adds a newline', async ({
    browser,
    request,
  }) => {
    const code = await createMeeting(request);
    const alice = await joinMeeting(browser, code, 'Alice');
    await alice.page.getByRole('button', { name: 'Chat with everyone' }).click();
    const send = alice.page.getByRole('button', { name: 'Send message' });
    await expect(send).toBeDisabled();
    const input = alice.page.getByRole('textbox', { name: 'Send a message to everyone' });
    await input.fill('line one');
    await input.press('Shift+Enter');
    await input.pressSequentially('line two');
    await expect(input).toHaveValue('line one\nline two');
    await send.click();
    await expect(alice.page.getByTestId('chat-message')).toContainText('line two');
    await alice.page.getByRole('button', { name: 'Close in-call messages' }).click();
    await expect(alice.page.getByRole('complementary', { name: 'In-call messages' })).toBeHidden();
    await closeAll(alice);
  });
});
