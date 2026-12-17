import type { IceServerDTO } from '@meetly/shared';
import type { EnvironmentVariables } from './env.validation';

export interface AppConfig {
  env: string;
  port: number;
  corsOrigins: string[] | '*';
  maxParticipants: number;
  roomTtlMs: number;
  chatHistoryLimit: number;
  rateLimitPerMinute: number;
  iceServers: IceServerDTO[];
  swaggerEnabled: boolean;
  staticDir: string | null;
}

const splitList = (value: string): string[] =>
  value
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);

export function buildAppConfig(env: EnvironmentVariables): AppConfig {
  const iceServers: IceServerDTO[] = [];
  const stun = splitList(env.STUN_URLS);
  if (stun.length) iceServers.push({ urls: stun });
  const turn = splitList(env.TURN_URLS);
  if (turn.length) {
    iceServers.push({ urls: turn, username: env.TURN_USERNAME, credential: env.TURN_CREDENTIAL });
  }

  const origins = splitList(env.CORS_ORIGINS);
  return {
    env: env.NODE_ENV,
    port: env.API_PORT,
    corsOrigins: origins.length === 0 || origins.includes('*') ? '*' : origins,
    maxParticipants: env.MAX_PARTICIPANTS,
    roomTtlMs: env.ROOM_TTL_MINUTES * 60_000,
    chatHistoryLimit: env.CHAT_HISTORY_LIMIT,
    rateLimitPerMinute: env.RATE_LIMIT_PER_MINUTE,
    iceServers,
    swaggerEnabled: env.SWAGGER_ENABLED !== 'false',
    staticDir: env.STATIC_DIR.trim() || null,
  };
}

export const APP_CONFIG = 'APP_CONFIG';
