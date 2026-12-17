/**
 * Socket.IO event names. A single source of truth shared by the signaling
 * server (NestJS gateway) and the browser client.
 */
export const ClientEvents = {
  JoinRoom: 'room:join',
  LeaveRoom: 'room:leave',
  Signal: 'signal',
  UpdateMedia: 'media:update',
  ToggleHand: 'hand:toggle',
  SendChat: 'chat:send',
  SendReaction: 'reaction:send',
  HostMute: 'host:mute',
  HostRemove: 'host:remove',
} as const;

export const ServerEvents = {
  ParticipantJoined: 'participant:joined',
  ParticipantLeft: 'participant:left',
  ParticipantUpdated: 'participant:updated',
  HostChanged: 'host:changed',
  Signal: 'signal',
  ChatMessage: 'chat:message',
  Reaction: 'reaction',
  MutedByHost: 'host:muted',
  RemovedByHost: 'host:removed',
} as const;

export type ClientEvent = (typeof ClientEvents)[keyof typeof ClientEvents];
export type ServerEvent = (typeof ServerEvents)[keyof typeof ServerEvents];
