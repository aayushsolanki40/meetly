import { isValidMeetingCode } from '@meetly/shared';
import { buildAppConfig } from '../config/app-config';
import { validateEnv } from '../config/env.validation';
import { MeetingsService } from './meetings.service';

const config = buildAppConfig(validateEnv({ MAX_PARTICIPANTS: '2', ROOM_TTL_MINUTES: '1' }));

describe('MeetingsService', () => {
  let service: MeetingsService;
  beforeEach(() => {
    service = new MeetingsService(config);
  });

  it('creates meetings with unique valid codes', () => {
    const codes = new Set(Array.from({ length: 50 }, () => service.create().code));
    expect(codes.size).toBe(50);
    codes.forEach((c) => expect(isValidMeetingCode(c)).toBe(true));
  });

  it('looks up meetings and reports stats', () => {
    const room = service.create();
    room.addParticipant('a', 'A', { audio: true, video: true, screen: false });
    expect(service.get(room.code)).toBe(room);
    expect(service.get('zzz-zzzz-zzz')).toBeUndefined();
    expect(service.stats()).toEqual({ meetings: 1, participants: 1 });
    expect(service.toDTO(room)).toMatchObject({
      code: room.code,
      participantCount: 1,
      maxParticipants: 2,
    });
  });

  it('enforces capacity', () => {
    const room = service.create();
    room.addParticipant('a', 'A', { audio: true, video: true, screen: false });
    expect(service.isFull(room)).toBe(false);
    room.addParticipant('b', 'B', { audio: true, video: true, screen: false });
    expect(service.isFull(room)).toBe(true);
  });

  it('sweeps only empty, expired meetings', () => {
    const idle = service.create();
    const busy = service.create();
    busy.addParticipant('a', 'A', { audio: true, video: true, screen: false });
    const later = Date.now() + 2 * 60_000;
    expect(service.sweep(later)).toBe(1);
    expect(service.get(idle.code)).toBeUndefined();
    expect(service.get(busy.code)).toBe(busy);
  });

  it('starts and stops the sweep timer', () => {
    service.onModuleInit();
    expect(() => service.onModuleDestroy()).not.toThrow();
  });
});
