export const LIMITS = {
  NAME_MIN: 1,
  NAME_MAX: 60,
  CHAT_MAX: 1000,
  SDP_MAX: 100_000,
  DEFAULT_MAX_PARTICIPANTS: 8,
} as const;

/** Reactions available in the reaction picker (server rejects anything else). */
export const REACTIONS = ['💖', '👍', '🎉', '👏', '😂', '😮', '😢', '🤔', '👎'] as const;
export type Reaction = (typeof REACTIONS)[number];

export const DEFAULT_MEDIA_STATE = { audio: true, video: true, screen: false } as const;
