import { ClientSession } from 'mongoose';
import { CounterModel } from '../models/Counter.model';

/**
 * Generates collision-free sequential hospital business identifiers
 * such as PAT-2026-000001, INV-2026-000001, APT-2026-000001.
 */
export async function generateSequentialId(
  prefix: string,
  padLength = 6,
  includeYear = true,
  session: ClientSession | null = null
): Promise<string> {
  const year = new Date().getUTCFullYear();
  const counterKey = includeYear ? `${prefix}-${year}` : prefix;

  const counter = await CounterModel.findOneAndUpdate(
    { _id: counterKey },
    { $inc: { seq: 1 } },
    {
      upsert: true,
      new: true,
      ...(session ? { session } : {})
    }
  );

  const padded = String(counter.seq).padStart(padLength, '0');
  return includeYear ? `${prefix}-${year}-${padded}` : `${prefix}-${padded}`;
}
