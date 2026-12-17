import { Module } from '@nestjs/common';
import { MeetingsModule } from '../meetings/meetings.module';
import { SignalingGateway } from './signaling.gateway';

@Module({
  imports: [MeetingsModule],
  providers: [SignalingGateway],
})
export class SignalingModule {}
