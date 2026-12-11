import http from 'http';
import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env } from './config/env';
import { logger } from './config/logger';
import { startBackgroundJobs, stopBackgroundJobs } from './jobs';
import { seedRolesAndPermissions } from './seeds/seedRolesAndPermissions';

let server: http.Server | null = null;

async function bootstrap(): Promise<void> {
  await connectDatabase();
  await seedRolesAndPermissions();

  const app = createApp();
  server = app.listen(env.PORT, () => {
    startBackgroundJobs();
    logger.info(
      {
        port: env.PORT,
        apiPrefix: env.API_PREFIX,
        env: env.NODE_ENV
      },
      `HMS Server listening on port ${env.PORT}`
    );
  });
}

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Received shutdown signal');
  stopBackgroundJobs();

  if (server) {
    await new Promise<void>((resolve) => {
      server?.close(() => resolve());
    });
  }

  await disconnectDatabase();
  process.exit(0);
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

bootstrap().catch((error: unknown) => {
  logger.fatal({ err: error }, 'Failed to start HMS server');
  process.exit(1);
});
