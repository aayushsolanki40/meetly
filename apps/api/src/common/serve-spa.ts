import { Logger } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const RESERVED = /^\/(api|socket\.io)(\/|$)/;

/**
 * Single-process mode: serve the built React app (with SPA fallback) from the
 * API. Used for local end-to-end runs and single-container deployments; the
 * Docker stack uses the nginx gateway instead.
 */
export function serveSpa(app: NestExpressApplication, dir: string): void {
  const root = resolve(dir);
  const index = join(root, 'index.html');
  if (!existsSync(index)) {
    Logger.warn(`STATIC_DIR=${root} has no index.html — static serving disabled`, 'ServeSpa');
    return;
  }

  app.useStaticAssets(root, {
    index: false,
    setHeaders: (res, path) => {
      res.setHeader(
        'Cache-Control',
        path.includes(`${join(root, 'assets')}`)
          ? 'public, max-age=31536000, immutable'
          : 'no-cache',
      );
    },
  });

  app.use((req: Request, res: Response, next: NextFunction) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || RESERVED.test(req.path)) return next();
    if (/\.[a-z0-9]+$/i.test(req.path)) return next(); // missing asset → 404
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(index);
  });
  Logger.log(`Serving web app from ${root}`, 'ServeSpa');
}
