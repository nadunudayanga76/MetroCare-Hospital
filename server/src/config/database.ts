import mongoose from 'mongoose';
import { env } from './env';
import { logger } from './logger';

export async function connectDatabase(uri: string = env.MONGODB_URI): Promise<void> {
  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    maxPoolSize: env.MONGODB_MAX_POOL_SIZE,
    minPoolSize: env.MONGODB_MIN_POOL_SIZE,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000
  });

  logger.info(
    {
      host: mongoose.connection.host,
      dbName: mongoose.connection.name
    },
    'Connected to MongoDB database'
  );
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('Disconnected from MongoDB database');
  }
}

export async function checkDatabaseHealth(): Promise<{ connected: boolean; latencyMs?: number }> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return { connected: false };
  }

  const start = Date.now();
  try {
    await mongoose.connection.db.admin().ping();
    return { connected: true, latencyMs: Date.now() - start };
  } catch {
    return { connected: false };
  }
}
