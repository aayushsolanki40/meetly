import { randomUUID } from 'node:crypto';
import type { ChatMessageDTO, MediaState, ParticipantDTO } from '@meetly/shared';

/**
 * In-memory aggregate for a single meeting. All mutations go through methods
 * so invariants (single host, capped chat history) always hold.
 */
export class Room {
  readonly participants = new Map<string, ParticipantDTO>();
  readonly messages: ChatMessageDTO[] = [];
  hostId: string | null = null;
  lastActiveAt: number;

  constructor(
    readonly code: string,
    readonly createdAt: number = Date.now(),
    private readonly chatHistoryLimit = 200,
  ) {
    this.lastActiveAt = createdAt;
  }

  get size(): number {
    return this.participants.size;
  }

  get isEmpty(): boolean {
    return this.participants.size === 0;
  }

  addParticipant(id: string, name: string, media: MediaState): ParticipantDTO {
    const isHost = this.hostId === null;
    if (isHost) this.hostId = id;
    const participant: ParticipantDTO = {
      id,
      name,
      isHost,
      media: { ...media },
      handRaised: false,
      handRaisedAt: null,
      joinedAt: Date.now(),
    };
    this.participants.set(id, participant);
    this.touch();
    return participant;
  }

  /**
   * Removes a participant. If they were the host, promotes the longest-present
   * participant and returns the new host.
   */
  removeParticipant(id: string): {
    removed: ParticipantDTO | null;
    newHost: ParticipantDTO | null;
  } {
    const removed = this.participants.get(id) ?? null;
    if (!removed) return { removed: null, newHost: null };
    this.participants.delete(id);
    this.touch();

    let newHost: ParticipantDTO | null = null;
    if (this.hostId === id) {
      this.hostId = null;
      const next = [...this.participants.values()].sort((a, b) => a.joinedAt - b.joinedAt)[0];
      if (next) {
        next.isHost = true;
        this.hostId = next.id;
        newHost = next;
      }
    }
    return { removed, newHost };
  }

  getParticipant(id: string): ParticipantDTO | undefined {
    return this.participants.get(id);
  }

  updateMedia(id: string, media: Partial<MediaState>): ParticipantDTO | undefined {
    const p = this.participants.get(id);
    if (!p) return undefined;
    p.media = { ...p.media, ...media };
    this.touch();
    return p;
  }

  setHand(id: string, raised: boolean): ParticipantDTO | undefined {
    const p = this.participants.get(id);
    if (!p) return undefined;
    p.handRaised = raised;
    p.handRaisedAt = raised ? Date.now() : null;
    this.touch();
    return p;
  }

  addMessage(senderId: string, text: string): ChatMessageDTO | undefined {
    const sender = this.participants.get(senderId);
    if (!sender) return undefined;
    const message: ChatMessageDTO = {
      id: randomUUID(),
      senderId,
      senderName: sender.name,
      text,
      sentAt: Date.now(),
    };
    if (this.chatHistoryLimit > 0) {
      this.messages.push(message);
      if (this.messages.length > this.chatHistoryLimit) {
        this.messages.splice(0, this.messages.length - this.chatHistoryLimit);
      }
    }
    this.touch();
    return message;
  }

  list(excludeId?: string): ParticipantDTO[] {
    return [...this.participants.values()].filter((p) => p.id !== excludeId);
  }

  private touch(): void {
    this.lastActiveAt = Date.now();
  }
}
