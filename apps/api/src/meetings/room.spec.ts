import { Room } from './room';

const media = { audio: true, video: true, screen: false };

describe('Room', () => {
  it('makes the first participant host', () => {
    const room = new Room('abc-defg-hij');
    const a = room.addParticipant('a', 'Alice', media);
    const b = room.addParticipant('b', 'Bob', media);
    expect(a.isHost).toBe(true);
    expect(b.isHost).toBe(false);
    expect(room.hostId).toBe('a');
  });

  it('promotes the longest-present participant when the host leaves', () => {
    jest.useFakeTimers();
    const room = new Room('abc-defg-hij');
    room.addParticipant('a', 'Alice', media);
    jest.advanceTimersByTime(10);
    room.addParticipant('b', 'Bob', media);
    jest.advanceTimersByTime(10);
    room.addParticipant('c', 'Carol', media);
    const { removed, newHost } = room.removeParticipant('a');
    expect(removed?.id).toBe('a');
    expect(newHost?.id).toBe('b');
    expect(room.getParticipant('b')?.isHost).toBe(true);
    jest.useRealTimers();
  });

  it('does not change host when a guest leaves', () => {
    const room = new Room('abc-defg-hij');
    room.addParticipant('a', 'Alice', media);
    room.addParticipant('b', 'Bob', media);
    expect(room.removeParticipant('b').newHost).toBeNull();
    expect(room.hostId).toBe('a');
  });

  it('returns nulls when removing an unknown participant', () => {
    const room = new Room('abc-defg-hij');
    expect(room.removeParticipant('x')).toEqual({ removed: null, newHost: null });
  });

  it('merges partial media updates', () => {
    const room = new Room('abc-defg-hij');
    room.addParticipant('a', 'Alice', media);
    expect(room.updateMedia('a', { audio: false })?.media).toEqual({
      audio: false,
      video: true,
      screen: false,
    });
    expect(room.updateMedia('zzz', { audio: false })).toBeUndefined();
  });

  it('tracks hand raise timestamps', () => {
    const room = new Room('abc-defg-hij');
    room.addParticipant('a', 'Alice', media);
    const raised = room.setHand('a', true);
    expect(raised?.handRaised).toBe(true);
    expect(raised?.handRaisedAt).toEqual(expect.any(Number));
    expect(room.setHand('a', false)?.handRaisedAt).toBeNull();
  });

  it('caps chat history', () => {
    const room = new Room('abc-defg-hij', Date.now(), 3);
    room.addParticipant('a', 'Alice', media);
    for (let i = 0; i < 5; i++) room.addMessage('a', `m${i}`);
    expect(room.messages.map((m) => m.text)).toEqual(['m2', 'm3', 'm4']);
    expect(room.addMessage('ghost', 'x')).toBeUndefined();
  });

  it('lists participants excluding one id', () => {
    const room = new Room('abc-defg-hij');
    room.addParticipant('a', 'Alice', media);
    room.addParticipant('b', 'Bob', media);
    expect(room.list('a').map((p) => p.id)).toEqual(['b']);
  });
});
