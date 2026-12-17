import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ClientConfigDTO } from '@meetly/shared';
import { APP_CONFIG, type AppConfig } from './app-config';

@ApiTags('config')
@Controller('config')
export class ClientConfigController {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  @Get()
  @ApiOperation({ summary: 'Runtime client configuration (ICE servers, limits).' })
  @ApiOkResponse({ description: 'Client configuration' })
  getClientConfig(): ClientConfigDTO {
    return {
      iceServers: this.config.iceServers,
      maxParticipants: this.config.maxParticipants,
    };
  }
}
