import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ChatMessageDTO, ParticipantDTO } from '@meetly/shared';
import {
  AudioIndicator,
  ChatMessageItem,
  ControlButton,
  MeetingCodeForm,
  Menu,
  ParticipantRow,
  ReactionPicker,
} from '@/components/molecules';

const participant: ParticipantDTO = {
  id: 'p1',
  name: 'Bob',
  isHost: true,
  media: { audio: false, video: true, screen: false },
  handRaised: true,
  handRaisedAt: 1,
  joinedAt: 1,
};

describe('molecules', () => {
  it('MeetingCodeForm validates and normalises input', async () => {
    const onJoin = vi.fn();
    render(<MeetingCodeForm onJoin={onJoin} />);
    const input = screen.getByRole('textbox', { name: 'Enter a code or link' });
    await userEvent.type(input, 'nope');
    await userEvent.click(screen.getByRole('button', { name: 'Join' }));
    expect(onJoin).not.toHaveBeenCalled();
    expect(screen.getByText(/valid meeting code/)).toBeInTheDocument();

    await userEvent.clear(input);
    await userEvent.type(input, 'ABCDEFGHIJ{Enter}');
    expect(onJoin).toHaveBeenCalledWith('abc-defg-hij');
  });

  it('ControlButton reflects the off state', () => {
    render(<ControlButton label="Turn on microphone" icon={<svg />} state="off" />);
    expect(screen.getByRole('button', { name: 'Turn on microphone' }).className).toContain(
      'bg-danger',
    );
  });

  it('Menu opens, selects and closes', async () => {
    const onSelect = vi.fn();
    render(
      <Menu
        items={[{ id: 'a', label: 'Do thing', onSelect }]}
        trigger={(props) => (
          <button type="button" {...props}>
            Open
          </button>
        )}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByRole('button', { name: 'Open' })).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Do thing' }));
    expect(onSelect).toHaveBeenCalledOnce();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('Menu closes on Escape', async () => {
    render(
      <Menu
        items={[{ id: 'a', label: 'Item', onSelect: () => undefined }]}
        trigger={(props) => (
          <button type="button" {...props}>
            Open
          </button>
        )}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('ParticipantRow shows host, mic and hand state; moderation only for hosts', () => {
    const { rerender } = render(
      <ul>
        <ParticipantRow participant={participant} isSelf={false} canModerate={false} />
      </ul>,
    );
    expect(screen.getByText('Meeting host')).toBeInTheDocument();
    expect(screen.getByLabelText('Microphone off')).toBeInTheDocument();
    expect(screen.getByLabelText('Hand raised')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /More actions/ })).not.toBeInTheDocument();

    rerender(
      <ul>
        <ParticipantRow participant={participant} isSelf={false} canModerate />
      </ul>,
    );
    expect(screen.getByRole('button', { name: 'More actions for Bob' })).toBeInTheDocument();
  });

  it('ChatMessageItem escapes HTML and linkifies URLs', () => {
    const message: ChatMessageDTO = {
      id: 'm1',
      senderId: 'p1',
      senderName: 'Bob',
      text: '<b>hi</b> see https://example.com now',
      sentAt: Date.now(),
    };
    render(
      <ul>
        <ChatMessageItem message={message} isSelf={false} grouped={false} />
      </ul>,
    );
    expect(screen.getByText(/<b>hi<\/b>/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'https://example.com' })).toHaveAttribute(
      'target',
      '_blank',
    );
  });

  it('ReactionPicker emits the chosen emoji', async () => {
    const onPick = vi.fn();
    render(<ReactionPicker onPick={onPick} />);
    await userEvent.click(screen.getByRole('button', { name: 'React with 🎉' }));
    expect(onPick).toHaveBeenCalledWith('🎉');
  });

  it('AudioIndicator shows mic-off when muted', () => {
    render(<AudioIndicator level={0.5} muted />);
    expect(screen.getByTestId('mic-off-indicator')).toBeInTheDocument();
  });
});
