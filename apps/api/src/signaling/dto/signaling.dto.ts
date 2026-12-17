import { LIMITS, MEETING_CODE_PATTERN, REACTIONS } from '@meetly/shared';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const collapseWhitespace = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value;

export class MediaStateDto {
  @IsBoolean()
  audio: boolean;

  @IsBoolean()
  video: boolean;

  @IsBoolean()
  screen: boolean;
}

export class PartialMediaStateDto {
  @IsOptional()
  @IsBoolean()
  audio?: boolean;

  @IsOptional()
  @IsBoolean()
  video?: boolean;

  @IsOptional()
  @IsBoolean()
  screen?: boolean;
}

export class JoinRoomDto {
  @Transform(trim)
  @IsString()
  @Matches(MEETING_CODE_PATTERN, { message: 'code must look like abc-defg-hij' })
  code: string;

  @Transform(collapseWhitespace)
  @IsString()
  @MinLength(LIMITS.NAME_MIN)
  @MaxLength(LIMITS.NAME_MAX)
  name: string;

  @IsObject()
  @ValidateNested()
  @Type(() => MediaStateDto)
  media: MediaStateDto;
}

export class SessionDescriptionDto {
  @IsIn(['offer', 'answer', 'pranswer', 'rollback'])
  type: 'offer' | 'answer' | 'pranswer' | 'rollback';

  @IsOptional()
  @IsString()
  @MaxLength(LIMITS.SDP_MAX)
  sdp?: string;
}

export class IceCandidateDto {
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  candidate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  sdpMid?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  sdpMLineIndex?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(256)
  usernameFragment?: string | null;
}

export class SignalDataDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => SessionDescriptionDto)
  description?: SessionDescriptionDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => IceCandidateDto)
  candidate?: IceCandidateDto;
}

export class SignalDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  to: string;

  @IsObject()
  @ValidateNested()
  @Type(() => SignalDataDto)
  data: SignalDataDto;
}

export class ToggleHandDto {
  @IsBoolean()
  raised: boolean;
}

export class SendChatDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(LIMITS.CHAT_MAX)
  text: string;
}

export class SendReactionDto {
  @IsIn(REACTIONS as unknown as string[])
  emoji: string;
}

export class TargetParticipantDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  participantId: string;
}
