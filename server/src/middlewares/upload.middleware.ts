import multer from 'multer';
import { env } from '../config/env';
import { BadRequestError } from '../utils/AppError';

const ALLOWED_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]);

export const documentUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024,
    files: 1
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      cb(new BadRequestError('Unsupported file format. Allowed formats: PDF, JPEG, PNG, DOCX'));
      return;
    }
    cb(null, true);
  }
});
