import { ApiProperty } from '@nestjs/swagger';
import type { MeetingDTO } from '@meetly/shared';

export class MeetingResponse implements MeetingDTO {
  @ApiProperty({ example: 'abc-defg-hij' })
  code: string;

  @ApiProperty({ example: 1734470000000, description: 'Epoch milliseconds' })
  createdAt: number;

  @ApiProperty({ example: 2 })
  participantCount: number;

  @ApiProperty({ example: 8 })
  maxParticipants: number;
}
