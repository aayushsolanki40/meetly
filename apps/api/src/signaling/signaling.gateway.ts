import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import {
  ClientEvents,
  ServerEvents,
  type ChatMessageDTO,
  type GenericAck,
  type JoinRoomAck,
  type ParticipantDTO,
  type ReactionDTO,
} from '@meetly/shared';
import { randomUUID } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import { validatePayload } from '../common/validate';
import { MeetingsService } from '../meetings/meetings.service';
import type { Room } from '../meetings/room';
import {
  JoinRoomDto,
  PartialMediaStateDto,
  SendChatDto,
  SendReactionDto,
  SignalDto,
  TargetParticipantDto,
  ToggleHandDto,
} from './dto/signaling.dto';

interface SocketData {
  roomCode?: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type EventsMap = Record<string, (...args: any[]) => void>;
type MeetSocket = Socket<EventsMap, EventsMap, EventsMap, SocketData>;

type Ack<T extends object = object> =
  ({ ok: true } & T) | { ok: false; error: string; message: string };

const fail = (error: string, message: string) => ({ ok: false as const, error, message });

/**
 * WebRTC signaling + meeting presence over Socket.IO.
 *
 * The server never touches media: it relays SDP/ICE between peers (full mesh)
 * and keeps the authoritative participant list, chat history and host role.
 */
@WebSocketGateway()
export class SignalingGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(SignalingGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(private readonly meetings: MeetingsService) {}

  handleConnection(client: MeetSocket): void {
    this.logger.debug(`socket connected ${client.id}`);
  }

  handleDisconnect(client: MeetSocket): void {
    this.leave(client, 'disconnect');
  }

  @SubscribeMessage(ClientEvents.JoinRoom)
  handleJoin(@ConnectedSocket() client: MeetSocket, @MessageBody() body: unknown): JoinRoomAck {
    const parsed = validatePayload(JoinRoomDto, body);
    if (!parsed.ok) return { ok: false, error: 'INVALID_PAYLOAD', message: parsed.message };
    if (client.data.roomCode) {
      return { ok: false, error: 'ALREADY_JOINED', message: 'Already in a meeting' };
    }

    const { code, name, media } = parsed.value;
    const room = this.meetings.get(code);
    if (!room) return { ok: false, error: 'NOT_FOUND', message: 'Meeting not found' };
    if (this.meetings.isFull(room)) {
      return { ok: false, error: 'ROOM_FULL', message: 'This meeting is full' };
    }

    const others = room.list();
    const self = room.addParticipant(client.id, name, {
      audio: media.audio,
      video: media.video,
      screen: false,
    });
    client.data.roomCode = code;
    void client.join(code);
    client.to(code).emit(ServerEvents.ParticipantJoined, self);
    this.logger.log(`${client.id} joined ${code} (${room.size} in call)`);

    return { ok: true, self, participants: others, messages: [...room.messages] };
  }

  @SubscribeMessage(ClientEvents.LeaveRoom)
  handleLeave(@ConnectedSocket() client: MeetSocket): GenericAck {
    this.leave(client, 'leave');
    return { ok: true };
  }

  @SubscribeMessage(ClientEvents.Signal)
  handleSignal(@ConnectedSocket() client: MeetSocket, @MessageBody() body: unknown): Ack {
    const ctx = this.context(client);
    if (!ctx) return fail('NOT_IN_ROOM', 'Join a meeting first');
    const parsed = validatePayload(SignalDto, body);
    if (!parsed.ok) return fail('INVALID_PAYLOAD', parsed.message);
    const { to, data } = parsed.value;
    if (!data.description && !data.candidate) return fail('INVALID_PAYLOAD', 'Empty signal');
    if (to === client.id || !ctx.room.getParticipant(to)) {
      return fail('UNKNOWN_PEER', 'Target is not in this meeting');
    }
    this.server.to(to).emit(ServerEvents.Signal, { from: client.id, data });
    return { ok: true };
  }

  @SubscribeMessage(ClientEvents.UpdateMedia)
  handleMedia(
    @ConnectedSocket() client: MeetSocket,
    @MessageBody() body: unknown,
  ): Ack<{ participant: ParticipantDTO }> {
    const ctx = this.context(client);
    if (!ctx) return fail('NOT_IN_ROOM', 'Join a meeting first');
    const parsed = validatePayload(PartialMediaStateDto, body);
    if (!parsed.ok) return fail('INVALID_PAYLOAD', parsed.message);
    const participant = ctx.room.updateMedia(client.id, parsed.value)!;
    client.to(ctx.room.code).emit(ServerEvents.ParticipantUpdated, participant);
    return { ok: true, participant };
  }

  @SubscribeMessage(ClientEvents.ToggleHand)
  handleHand(
    @ConnectedSocket() client: MeetSocket,
    @MessageBody() body: unknown,
  ): Ack<{ participant: ParticipantDTO }> {
    const ctx = this.context(client);
    if (!ctx) return fail('NOT_IN_ROOM', 'Join a meeting first');
    const parsed = validatePayload(ToggleHandDto, body);
    if (!parsed.ok) return fail('INVALID_PAYLOAD', parsed.message);
    const participant = ctx.room.setHand(client.id, parsed.value.raised)!;
    client.to(ctx.room.code).emit(ServerEvents.ParticipantUpdated, participant);
    return { ok: true, participant };
  }

  @SubscribeMessage(ClientEvents.SendChat)
  handleChat(
    @ConnectedSocket() client: MeetSocket,
    @MessageBody() body: unknown,
  ): Ack<{ message: ChatMessageDTO }> {
    const ctx = this.context(client);
    if (!ctx) return fail('NOT_IN_ROOM', 'Join a meeting first');
    const parsed = validatePayload(SendChatDto, body);
    if (!parsed.ok) return fail('INVALID_PAYLOAD', parsed.message);
    const message = ctx.room.addMessage(client.id, parsed.value.text)!;
    client.to(ctx.room.code).emit(ServerEvents.ChatMessage, message);
    return { ok: true, message };
  }

  @SubscribeMessage(ClientEvents.SendReaction)
  handleReaction(
    @ConnectedSocket() client: MeetSocket,
    @MessageBody() body: unknown,
  ): Ack<{ reaction: ReactionDTO }> {
    const ctx = this.context(client);
    if (!ctx) return fail('NOT_IN_ROOM', 'Join a meeting first');
    const parsed = validatePayload(SendReactionDto, body);
    if (!parsed.ok) return fail('INVALID_PAYLOAD', parsed.message);
    const reaction: ReactionDTO = {
      id: randomUUID(),
      senderId: client.id,
      senderName: ctx.self.name,
      emoji: parsed.value.emoji,
      sentAt: Date.now(),
    };
    client.to(ctx.room.code).emit(ServerEvents.Reaction, reaction);
    return { ok: true, reaction };
  }

  @SubscribeMessage(ClientEvents.HostMute)
  handleHostMute(@ConnectedSocket() client: MeetSocket, @MessageBody() body: unknown): Ack {
    const ctx = this.hostContext(client, body);
    if (!ctx.ok) return ctx;
    this.server.to(ctx.target.id).emit(ServerEvents.MutedByHost, { by: ctx.self.name });
    return { ok: true };
  }

  @SubscribeMessage(ClientEvents.HostRemove)
  handleHostRemove(@ConnectedSocket() client: MeetSocket, @MessageBody() body: unknown): Ack {
    const ctx = this.hostContext(client, body);
    if (!ctx.ok) return ctx;
    const targetSocket = this.server.sockets.sockets.get(ctx.target.id) as MeetSocket | undefined;
    if (targetSocket) {
      targetSocket.emit(ServerEvents.RemovedByHost, { by: ctx.self.name });
      this.leave(targetSocket, 'removed');
    }
    return { ok: true };
  }

  /* ─────────────────────────────── helpers ─────────────────────────────── */

  private context(client: MeetSocket): { room: Room; self: ParticipantDTO } | null {
    const code = client.data.roomCode;
    const room = code ? this.meetings.get(code) : undefined;
    const self = room?.getParticipant(client.id);
    return room && self ? { room, self } : null;
  }

  private hostContext(
    client: MeetSocket,
    body: unknown,
  ):
    | { ok: true; room: Room; self: ParticipantDTO; target: ParticipantDTO }
    | { ok: false; error: string; message: string } {
    const ctx = this.context(client);
    if (!ctx) return fail('NOT_IN_ROOM', 'Join a meeting first');
    if (ctx.room.hostId !== client.id) return fail('FORBIDDEN', 'Only the host can do that');
    const parsed = validatePayload(TargetParticipantDto, body);
    if (!parsed.ok) return fail('INVALID_PAYLOAD', parsed.message);
    const target = ctx.room.getParticipant(parsed.value.participantId);
    if (!target || target.id === client.id) return fail('UNKNOWN_PEER', 'Participant not found');
    return { ok: true, ...ctx, target };
  }

  private leave(client: MeetSocket, reason: string): void {
    const code = client.data.roomCode;
    if (!code) return;
    client.data.roomCode = undefined;
    void client.leave(code);
    const room = this.meetings.get(code);
    if (!room) return;

    const { removed, newHost } = room.removeParticipant(client.id);
    if (!removed) return;
    this.server.to(code).emit(ServerEvents.ParticipantLeft, { participantId: client.id });
    if (newHost) {
      this.server.to(code).emit(ServerEvents.HostChanged, { hostId: newHost.id });
      this.server.to(code).emit(ServerEvents.ParticipantUpdated, newHost);
    }
    this.logger.log(`${client.id} left ${code} (${reason}, ${room.size} remaining)`);
  }
}
