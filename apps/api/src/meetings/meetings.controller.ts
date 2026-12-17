import { Controller, Get, HttpCode, NotFoundException, Param, Post } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { normalizeMeetingCode } from '@meetly/shared';
import { MeetingResponse } from './dto/meeting.response';
import { MeetingsService } from './meetings.service';

@ApiTags('meetings')
@Controller('meetings')
export class MeetingsController {
  constructor(private readonly meetings: MeetingsService) {}

  @Post()
  @HttpCode(201)
  @ApiOperation({ summary: 'Create a new meeting and return its code.' })
  @ApiCreatedResponse({ type: MeetingResponse })
  create(): MeetingResponse {
    return this.meetings.toDTO(this.meetings.create());
  }

  @Get(':code')
  @ApiOperation({ summary: 'Look up a meeting by code (accepts codes with or without dashes).' })
  @ApiParam({ name: 'code', example: 'abc-defg-hij' })
  @ApiOkResponse({ type: MeetingResponse })
  @ApiNotFoundResponse({ description: 'Meeting does not exist or has expired' })
  findOne(@Param('code') rawCode: string): MeetingResponse {
    const code = normalizeMeetingCode(rawCode);
    const room = code ? this.meetings.get(code) : undefined;
    if (!room) throw new NotFoundException(`Meeting "${rawCode}" was not found`);
    return this.meetings.toDTO(room);
  }
}
