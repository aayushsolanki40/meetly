import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { Server, ServerOptions } from 'socket.io';
import { APP_CONFIG, type AppConfig } from '../config/app-config';

/**
 * Socket.IO adapter that reads CORS + transport limits from validated runtime
 * configuration instead of static decorator options.
 */
export class ConfiguredSocketIoAdapter extends IoAdapter {
  private readonly config: AppConfig;

  constructor(app: INestApplicationContext) {
    super(app);
    this.config = app.get<AppConfig>(APP_CONFIG);
  }

  override createIOServer(port: number, options?: ServerOptions): Server {
    return super.createIOServer(port, {
      ...options,
      path: '/socket.io',
      cors: {
        origin: this.config.corsOrigins === '*' ? true : this.config.corsOrigins,
        credentials: true,
      },
      // SDP blobs are the largest payloads (~10-20 KB); cap generously.
      maxHttpBufferSize: 256 * 1024,
      pingInterval: 10_000,
      pingTimeout: 8_000,
      connectionStateRecovery: undefined,
    }) as Server;
  }
}
