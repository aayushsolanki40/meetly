import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { createApp } from './bootstrap';
import { APP_CONFIG, type AppConfig } from './config/app-config';

async function main(): Promise<void> {
  const app = await createApp();
  const config = app.get<AppConfig>(APP_CONFIG);
  await app.listen(config.port, '0.0.0.0');
  Logger.log(`Meetly API listening on :${config.port} (${config.env})`, 'Bootstrap');
}

main().catch((err: unknown) => {
  console.error('Fatal error during bootstrap', err);
  process.exit(1);
});
