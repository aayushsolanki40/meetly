import { plainToInstance, Transform } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min, validateSync } from 'class-validator';

export enum NodeEnv {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

const toInt = ({ value }: { value: unknown }) =>
  value === undefined || value === '' ? undefined : Number(value);

export class EnvironmentVariables {
  @IsEnum(NodeEnv)
  @IsOptional()
  NODE_ENV: NodeEnv = NodeEnv.Development;

  @Transform(toInt)
  @IsInt()
  @Min(1)
  @Max(65535)
  @IsOptional()
  API_PORT = 3000;

  @IsString()
  @IsOptional()
  CORS_ORIGINS = '*';

  @Transform(toInt)
  @IsInt()
  @Min(2)
  @Max(50)
  @IsOptional()
  MAX_PARTICIPANTS = 8;

  @Transform(toInt)
  @IsInt()
  @Min(1)
  @IsOptional()
  ROOM_TTL_MINUTES = 1440;

  @Transform(toInt)
  @IsInt()
  @Min(0)
  @Max(5000)
  @IsOptional()
  CHAT_HISTORY_LIMIT = 200;

  @Transform(toInt)
  @IsInt()
  @Min(1)
  @IsOptional()
  RATE_LIMIT_PER_MINUTE = 300;

  @IsString()
  @IsOptional()
  STUN_URLS = 'stun:stun.l.google.com:19302';

  @IsString()
  @IsOptional()
  TURN_URLS = '';

  @IsString()
  @IsOptional()
  TURN_USERNAME = '';

  @IsString()
  @IsOptional()
  TURN_CREDENTIAL = '';

  @IsString()
  @IsOptional()
  SWAGGER_ENABLED = 'true';

  @IsString()
  @IsOptional()
  LOG_LEVEL = 'log';

  /** Optional: absolute/relative path of the built web app to serve (single-process mode). */
  @IsString()
  @IsOptional()
  STATIC_DIR = '';
}

/** Validates process.env at boot — the app refuses to start with bad config. */
export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: false,
    exposeDefaultValues: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    const details = errors.map(
      (e) => `${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`,
    );
    throw new Error(`Invalid environment configuration:\n  ${details.join('\n  ')}`);
  }
  return validated;
}
