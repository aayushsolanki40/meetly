import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { MeetingsService } from '../meetings/meetings.service';

@ApiTags('health')
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly meetings: MeetingsService) {}

  @Get()
  @ApiOperation({ summary: 'Liveness / readiness probe.' })
  @ApiOkResponse({ description: 'Service is healthy' })
  check() {
    const stats = this.meetings.stats();
    return {
      status: 'ok',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      meetings: stats.meetings,
      participants: stats.participants,
    };
  }
}
