import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { env } from '../../config/env';
import { BadRequestError, NotFoundError } from '../../utils/AppError';

export interface StoredFileResult {
  storageKey: string;
  storageProvider: 'local' | 's3';
  sizeBytes: number;
}

export interface IStorageProvider {
  save(buffer: Buffer, extension: string): Promise<StoredFileResult>;
  readStream(storageKey: string): fs.ReadStream;
  delete(storageKey: string): Promise<void>;
}

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx'
};

export function validateFileMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    // ZIP/OOXML magic header PK\x03\x04
    return buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
  }
  return false;
}

export function getExtensionForMime(mimeType: string): string {
  const ext = ALLOWED_MIME_TO_EXT[mimeType];
  if (!ext) {
    throw new BadRequestError('Unsupported file type. Allowed: PDF, JPG, PNG, DOCX');
  }
  return ext;
}

class LocalPrivateStorageProvider implements IStorageProvider {
  private readonly baseDir: string;

  constructor() {
    this.baseDir = path.resolve(process.cwd(), env.LOCAL_UPLOAD_DIR);
  }

  private resolveSafePath(storageKey: string): string {
    const cleanKey = path.basename(storageKey);
    const fullPath = path.resolve(this.baseDir, cleanKey);
    if (!fullPath.startsWith(this.baseDir)) {
      throw new BadRequestError('Invalid storage key');
    }
    return fullPath;
  }

  async save(buffer: Buffer, extension: string): Promise<StoredFileResult> {
    await fs.promises.mkdir(this.baseDir, { recursive: true });
    const storageKey = `${crypto.randomUUID()}${extension}`;
    const fullPath = this.resolveSafePath(storageKey);
    await fs.promises.writeFile(fullPath, buffer);
    return {
      storageKey,
      storageProvider: 'local',
      sizeBytes: buffer.length
    };
  }

  readStream(storageKey: string): fs.ReadStream {
    const fullPath = this.resolveSafePath(storageKey);
    if (!fs.existsSync(fullPath)) {
      throw new NotFoundError('Stored document file could not be found');
    }
    return fs.createReadStream(fullPath);
  }

  async delete(storageKey: string): Promise<void> {
    const fullPath = this.resolveSafePath(storageKey);
    if (fs.existsSync(fullPath)) {
      await fs.promises.unlink(fullPath);
    }
  }
}

export const storageService: IStorageProvider = new LocalPrivateStorageProvider();
