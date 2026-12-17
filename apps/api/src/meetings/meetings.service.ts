import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { generateMeetingCode, type MeetingDTO } from '@meetly/shared';
import { randomBytes } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from '../config/app-config';
import { Room } from './room';

const SWEEP_INTERVAL_MS = 60_000;

/**
 * Owns meeting lifecycle. Storage is in-process (single node); swap this
 * service for a Redis-backed implementation to scale horizontally.
 */
@Injectable()
export class MeetingsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MeetingsService.name);
  private readonly rooms = new Map<string, Room>();
  private sweepTimer?: NodeJS.Timeout;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  onModuleInit(): void {
    this.sweepTimer = setInterval(() => this.sweep(), SWEEP_INTERVAL_MS);
    this.sweepTimer.unref();
  }

  onModuleDestroy(): void {
    if (this.sweepTimer) clearInterval(this.sweepTimer);
  }

  create(): Room {
    let code: string;
    do {
      code = generateMeetingCode((n) => randomBytes(n));
    } while (this.rooms.has(code));
    const room = new Room(code, Date.now(), this.config.chatHistoryLimit);
    this.rooms.set(code, room);
    this.logger.log(`Meeting created ${code}`);
    return room;
  }

  get(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  isFull(room: Room): boolean {
    return room.size >= this.config.maxParticipants;
  }

  toDTO(room: Room): MeetingDTO {
    return {
      code: room.code,
      createdAt: room.createdAt,
      participantCount: room.size,
      maxParticipants: this.config.maxParticipants,
    };
  }

  stats(): { meetings: number; participants: number } {
    let participants = 0;
    for (const room of this.rooms.values()) participants += room.size;
    return { meetings: this.rooms.size, participants };
  }

  /** Removes empty meetings idle for longer than the configured TTL. */
  sweep(now = Date.now()): number {
    let removed = 0;
    for (const [code, room] of this.rooms) {
      if (room.isEmpty && now - room.lastActiveAt > this.config.roomTtlMs) {
        this.rooms.delete(code);
        removed++;
      }
    }
    if (removed > 0) this.logger.log(`Swept ${removed} idle meeting(s)`);
    return removed;
  }
}
