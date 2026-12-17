export interface MediaState {
  audio: boolean;
  video: boolean;
  screen: boolean;
}

export interface ParticipantDTO {
  id: string;
  name: string;
  isHost: boolean;
  media: MediaState;
  handRaised: boolean;
  /** Epoch millis — used to order hand raises. */
  handRaisedAt: number | null;
  joinedAt: number;
}

export interface ChatMessageDTO {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  sentAt: number;
}

export interface ReactionDTO {
  id: string;
  senderId: string;
  senderName: string;
  emoji: string;
  sentAt: number;
}

export interface MeetingDTO {
  code: string;
  createdAt: number;
  participantCount: number;
  maxParticipants: number;
}

export interface IceServerDTO {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface ClientConfigDTO {
  iceServers: IceServerDTO[];
  maxParticipants: number;
}

/** Transport-agnostic mirror of RTCSessionDescriptionInit. */
export interface SessionDescription {
  type: 'offer' | 'answer' | 'pranswer' | 'rollback';
  sdp?: string;
}

/** Transport-agnostic mirror of RTCIceCandidateInit. */
export interface IceCandidate {
  candidate?: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: string | null;
}

export interface SignalData {
  description?: SessionDescription;
  candidate?: IceCandidate;
}

/* ───────────────────────────── Client → Server payloads ───────────────────────────── */

export interface JoinRoomPayload {
  code: string;
  name: string;
  media: MediaState;
}

export interface SignalPayload {
  to: string;
  data: SignalData;
}

export type UpdateMediaPayload = Partial<MediaState>;

export interface ToggleHandPayload {
  raised: boolean;
}

export interface SendChatPayload {
  text: string;
}

export interface SendReactionPayload {
  emoji: string;
}

export interface TargetParticipantPayload {
  participantId: string;
}

/* ───────────────────────────── Server → Client payloads ───────────────────────────── */

export type JoinErrorCode = 'NOT_FOUND' | 'ROOM_FULL' | 'INVALID_PAYLOAD' | 'ALREADY_JOINED';

export type JoinRoomAck =
  | {
      ok: true;
      self: ParticipantDTO;
      participants: ParticipantDTO[];
      messages: ChatMessageDTO[];
    }
  | { ok: false; error: JoinErrorCode; message: string };

export type GenericAck = { ok: true } | { ok: false; error: string; message: string };

export interface IncomingSignal {
  from: string;
  data: SignalData;
}

export interface ParticipantLeftEvent {
  participantId: string;
}

export interface HostChangedEvent {
  hostId: string;
}
