import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  ClientEvents,
  ServerEvents,
  type ChatMessageDTO,
  type JoinRoomAck,
  type ParticipantDTO,
} from '@meetly/shared';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { createApp } from '../src/bootstrap';

const MEDIA = { audio: true, video: true, screen: false };

describe('Meetly API (e2e)', () => {
  let app: NestExpressApplication;
  let url: string;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    process.env.MAX_PARTICIPANTS = '3';
    process.env.LOG_LEVEL = 'error';
    process.env.RATE_LIMIT_PER_MINUTE = '1000';
    app = await createApp();
    await app.listen(0, '127.0.0.1');
    const { port } = app.getHttpServer().address() as AddressInfo;
    url = `http://127.0.0.1:${port}`;
  });

  afterEach(() => {
    sockets.splice(0).forEach((s) => s.disconnect());
  });

  afterAll(async () => {
    await app.close();
  });

  const connect = async (): Promise<Socket> => {
    const socket = io(url, { path: '/socket.io', transports: ['websocket'], forceNew: true });
    sockets.push(socket);
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
    });
    return socket;
  };

  const emit = <T>(socket: Socket, event: string, payload?: unknown): Promise<T> =>
    socket.timeout(3000).emitWithAck(event, payload) as Promise<T>;

  const once = <T>(socket: Socket, event: string): Promise<T> =>
    new Promise((resolve) => socket.once(event, resolve));

  const createMeeting = async (): Promise<string> => {
    const res = await request(app.getHttpServer()).post('/api/meetings').expect(201);
    return res.body.code as string;
  };

  const join = async (code: string, name: string) => {
    const socket = await connect();
    const ack = await emit<JoinRoomAck>(socket, ClientEvents.JoinRoom, {
      code,
      name,
      media: MEDIA,
    });
    return { socket, ack };
  };

  describe('REST', () => {
    it('GET /api/health', async () => {
      const res = await request(app.getHttpServer()).get('/api/health').expect(200);
      expect(res.body).toMatchObject({ status: 'ok' });
    });

    it('GET /api/config exposes ICE servers', async () => {
      const res = await request(app.getHttpServer()).get('/api/config').expect(200);
      expect(Array.isArray(res.body.iceServers)).toBe(true);
      expect(res.body.maxParticipants).toBe(3);
    });

    it('creates and fetches a meeting (dash-less code accepted)', async () => {
      const code = await createMeeting();
      expect(code).toMatch(/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/);
      const res = await request(app.getHttpServer())
        .get(`/api/meetings/${code.replace(/-/g, '')}`)
        .expect(200);
      expect(res.body).toMatchObject({ code, participantCount: 0 });
    });

    it('404s for unknown meetings', async () => {
      await request(app.getHttpServer()).get('/api/meetings/zzz-zzzz-zzz').expect(404);
      await request(app.getHttpServer()).get('/api/meetings/not-a-code').expect(404);
    });

    it('serves the OpenAPI document', async () => {
      const res = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
      expect(res.body.paths).toHaveProperty('/api/meetings');
    });

    it('sets security headers', async () => {
      const res = await request(app.getHttpServer()).get('/api/health');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-powered-by']).toBeUndefined();
    });
  });

  describe('signaling', () => {
    it('rejects joining an unknown meeting', async () => {
      const { ack } = await join('zzz-zzzz-zzz', 'Ghost');
      expect(ack).toMatchObject({ ok: false, error: 'NOT_FOUND' });
    });

    it('rejects invalid payloads', async () => {
      const socket = await connect();
      const ack = await emit<JoinRoomAck>(socket, ClientEvents.JoinRoom, { code: 'bad', name: '' });
      expect(ack).toMatchObject({ ok: false, error: 'INVALID_PAYLOAD' });
      const ack2 = await emit<JoinRoomAck>(socket, ClientEvents.JoinRoom, 'nope');
      expect(ack2).toMatchObject({ ok: false, error: 'INVALID_PAYLOAD' });
    });

    it('requires joining before other events', async () => {
      const socket = await connect();
      const ack = await emit(socket, ClientEvents.SendChat, { text: 'hi' });
      expect(ack).toMatchObject({ ok: false, error: 'NOT_IN_ROOM' });
    });

    it('joins, announces presence and assigns host', async () => {
      const code = await createMeeting();
      const alice = await join(code, '  Alice   Smith ');
      expect(alice.ack).toMatchObject({ ok: true, participants: [], messages: [] });
      if (!alice.ack.ok) throw new Error('join failed');
      expect(alice.ack.self).toMatchObject({ name: 'Alice Smith', isHost: true });

      const joined = once<ParticipantDTO>(alice.socket, ServerEvents.ParticipantJoined);
      const bob = await join(code, 'Bob');
      expect((await joined).name).toBe('Bob');
      if (!bob.ack.ok) throw new Error('join failed');
      expect(bob.ack.self.isHost).toBe(false);
      expect(bob.ack.participants.map((p) => p.name)).toEqual(['Alice Smith']);

      const again = await emit<JoinRoomAck>(bob.socket, ClientEvents.JoinRoom, {
        code,
        name: 'Bob',
        media: MEDIA,
      });
      expect(again).toMatchObject({ ok: false, error: 'ALREADY_JOINED' });
    });

    it('enforces room capacity', async () => {
      const code = await createMeeting();
      await join(code, 'A');
      await join(code, 'B');
      await join(code, 'C');
      const { ack } = await join(code, 'D');
      expect(ack).toMatchObject({ ok: false, error: 'ROOM_FULL' });
    });

    it('relays SDP and ICE only between members of the same meeting', async () => {
      const code = await createMeeting();
      const alice = await join(code, 'Alice');
      const bob = await join(code, 'Bob');
      const received = once<{ from: string; data: unknown }>(bob.socket, ServerEvents.Signal);
      const data = { description: { type: 'offer', sdp: 'v=0' } };
      const ack = await emit(alice.socket, ClientEvents.Signal, { to: bob.socket.id, data });
      expect(ack).toEqual({ ok: true });
      expect(await received).toEqual({ from: alice.socket.id, data });

      const other = await join(await createMeeting(), 'Eve');
      const denied = await emit(other.socket, ClientEvents.Signal, { to: bob.socket.id, data });
      expect(denied).toMatchObject({ ok: false, error: 'UNKNOWN_PEER' });
      const empty = await emit(alice.socket, ClientEvents.Signal, { to: bob.socket.id, data: {} });
      expect(empty).toMatchObject({ ok: false, error: 'INVALID_PAYLOAD' });
    });

    it('broadcasts media, hand raise, chat and reactions', async () => {
      const code = await createMeeting();
      const alice = await join(code, 'Alice');
      const bob = await join(code, 'Bob');

      const mediaEvt = once<ParticipantDTO>(bob.socket, ServerEvents.ParticipantUpdated);
      await emit(alice.socket, ClientEvents.UpdateMedia, { audio: false });
      expect((await mediaEvt).media.audio).toBe(false);

      const handEvt = once<ParticipantDTO>(bob.socket, ServerEvents.ParticipantUpdated);
      await emit(alice.socket, ClientEvents.ToggleHand, { raised: true });
      expect((await handEvt).handRaised).toBe(true);

      const chatEvt = once<ChatMessageDTO>(bob.socket, ServerEvents.ChatMessage);
      const chatAck = await emit<{ ok: boolean; message: ChatMessageDTO }>(
        alice.socket,
        ClientEvents.SendChat,
        { text: '  hello <b>world</b> ' },
      );
      expect(chatAck.message.text).toBe('hello <b>world</b>');
      expect((await chatEvt).senderName).toBe('Alice');

      const tooLong = await emit(alice.socket, ClientEvents.SendChat, { text: 'x'.repeat(1001) });
      expect(tooLong).toMatchObject({ ok: false });

      const reactionEvt = once<{ emoji: string }>(bob.socket, ServerEvents.Reaction);
      await emit(alice.socket, ClientEvents.SendReaction, { emoji: '🎉' });
      expect((await reactionEvt).emoji).toBe('🎉');
      const badReaction = await emit(alice.socket, ClientEvents.SendReaction, { emoji: '💩' });
      expect(badReaction).toMatchObject({ ok: false });

      // Late joiner receives chat history.
      const carol = await join(code, 'Carol');
      if (!carol.ack.ok) throw new Error('join failed');
      expect(carol.ack.messages).toHaveLength(1);
    });

    it('lets only the host mute or remove participants', async () => {
      const code = await createMeeting();
      const host = await join(code, 'Host');
      const guest = await join(code, 'Guest');
      const third = await join(code, 'Third');

      const forbidden = await emit(guest.socket, ClientEvents.HostMute, {
        participantId: third.socket.id,
      });
      expect(forbidden).toMatchObject({ ok: false, error: 'FORBIDDEN' });

      const muted = once<{ by: string }>(guest.socket, ServerEvents.MutedByHost);
      await emit(host.socket, ClientEvents.HostMute, { participantId: guest.socket.id });
      expect(await muted).toEqual({ by: 'Host' });

      const removed = once(guest.socket, ServerEvents.RemovedByHost);
      const left = once<{ participantId: string }>(third.socket, ServerEvents.ParticipantLeft);
      await emit(host.socket, ClientEvents.HostRemove, { participantId: guest.socket.id });
      await removed;
      expect((await left).participantId).toBe(guest.socket.id);

      const self = await emit(host.socket, ClientEvents.HostRemove, {
        participantId: host.socket.id,
      });
      expect(self).toMatchObject({ ok: false, error: 'UNKNOWN_PEER' });
    });

    it('transfers host and notifies on disconnect', async () => {
      const code = await createMeeting();
      const host = await join(code, 'Host');
      const guest = await join(code, 'Guest');
      const left = once<{ participantId: string }>(guest.socket, ServerEvents.ParticipantLeft);
      const hostChanged = once<{ hostId: string }>(guest.socket, ServerEvents.HostChanged);
      const hostId = host.socket.id;
      host.socket.disconnect();
      expect((await left).participantId).toBe(hostId);
      expect((await hostChanged).hostId).toBe(guest.socket.id);
    });

    it('supports explicit leave', async () => {
      const code = await createMeeting();
      const a = await join(code, 'A');
      const b = await join(code, 'B');
      const left = once<{ participantId: string }>(b.socket, ServerEvents.ParticipantLeft);
      expect(await emit(a.socket, ClientEvents.LeaveRoom)).toEqual({ ok: true });
      expect((await left).participantId).toBe(a.socket.id);
      const res = await request(app.getHttpServer()).get(`/api/meetings/${code}`).expect(200);
      expect(res.body.participantCount).toBe(1);
    });
  });
});

describe('Single-process SPA mode (STATIC_DIR)', () => {
  let app: NestExpressApplication;
  const dir = mkdtempSync(join(tmpdir(), 'meetly-spa-'));

  beforeAll(async () => {
    writeFileSync(join(dir, 'index.html'), '<!doctype html><div id="root"></div>');
    mkdirSync(join(dir, 'assets'));
    writeFileSync(join(dir, 'assets', 'app.js'), 'console.log(1)');
    process.env.STATIC_DIR = dir;
    app = await createApp();
    await app.init();
  });

  afterAll(async () => {
    delete process.env.STATIC_DIR;
    await app.close();
  });

  it('serves index.html for client-side routes', async () => {
    const res = await request(app.getHttpServer()).get('/abc-defg-hij').expect(200);
    expect(res.text).toContain('<div id="root">');
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  it('serves hashed assets with long-lived caching', async () => {
    const res = await request(app.getHttpServer()).get('/assets/app.js').expect(200);
    expect(res.headers['cache-control']).toContain('immutable');
  });

  it('does not shadow the API or missing files', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200);
    await request(app.getHttpServer()).get('/api/nope').expect(404);
    await request(app.getHttpServer()).get('/missing.png').expect(404);
  });
});
