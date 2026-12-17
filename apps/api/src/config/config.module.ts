import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_CONFIG, buildAppConfig } from './app-config';
import { ClientConfigController } from './client-config.controller';
import { validateEnv } from './env.validation';

@Global()
@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv })],
  controllers: [ClientConfigController],
  providers: [
    {
      provide: APP_CONFIG,
      inject: [ConfigService],
      // Injecting ConfigService guarantees .env files were loaded into process.env first.
      useFactory: (_config: ConfigService) => buildAppConfig(validateEnv(process.env)),
    },
  ],
  exports: [APP_CONFIG],
})
export class AppConfigModule {}
