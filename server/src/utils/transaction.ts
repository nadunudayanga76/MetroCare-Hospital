import mongoose, { ClientSession } from 'mongoose';

/**
 * Executes a callback inside a MongoDB ACID transaction when connected to a
 * replica set (such as MongoDB Atlas). Falls back gracefully to a non-session
 * execution only when running against a standalone single-node dev/test instance
 * that does not support replica-set transactions.
 */
export async function runInTransaction<T>(
  work: (session: ClientSession | null) => Promise<T>
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const isStandaloneUnsupported =
      message.includes('Transaction numbers are only allowed on a replica set member') ||
      message.includes('Transaction is not supported');

    if (isStandaloneUnsupported) {
      return work(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}
