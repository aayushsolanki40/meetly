import { type LogLevel, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { serveSpa } from './common/serve-spa';
import { AppModule } from './app.module';
import { ConfiguredSocketIoAdapter } from './common/socket-io.adapter';
import { APP_CONFIG, type AppConfig } from './config/app-config';

const LOG_LEVELS: LogLevel[] = ['fatal', 'error', 'warn', 'log', 'debug', 'verbose'];

function resolveLogLevels(level = 'log'): LogLevel[] {
  const idx = LOG_LEVELS.indexOf(level as LogLevel);
  return LOG_LEVELS.slice(0, idx === -1 ? 4 : idx + 1);
}

/** Builds a fully configured (but not yet listening) application. */
export async function createApp(): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: resolveLogLevels(process.env.LOG_LEVEL),
  });
  const config = app.get<AppConfig>(APP_CONFIG);

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
  app.enableCors({
    origin: config.corsOrigins === '*' ? true : config.corsOrigins,
    credentials: true,
  });
  if (config.staticDir) serveSpa(app, config.staticDir);
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useWebSocketAdapter(new ConfiguredSocketIoAdapter(app));
  app.enableShutdownHooks();

  if (config.swaggerEnabled) {
    const doc = new DocumentBuilder()
      .setTitle('Meetly API')
      .setDescription(
        'REST endpoints for meetings. Real-time signaling runs over Socket.IO at /socket.io — see README for the event contract.',
      )
      .setVersion('1.0.0')
      .build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, doc));
  }
  return app;
}
