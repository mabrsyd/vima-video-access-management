import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import { env } from '../config/env';
import { UnsupportedMediaTypeError } from '../lib/errors';

// Ensure upload directory exists
if (!fs.existsSync(env.UPLOAD_DIR)) {
  fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });
}

const ALLOWED_MIME_TYPES = ['video/mp4', 'video/webm'];
const ALLOWED_EXTENSIONS = ['.mp4', '.webm'];

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, env.UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.includes(ext) ? ext : '.mp4';
    const uniqueName = `${crypto.randomUUID()}${safeExt}`;
    cb(null, uniqueName);
  }
});

const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!ALLOWED_MIME_TYPES.includes(file.mimetype) || !ALLOWED_EXTENSIONS.includes(ext)) {
    return cb(
      new UnsupportedMediaTypeError(
        'Format video tidak didukung. Hanya file MP4 (.mp4) dan WebM (.webm) yang diizinkan.'
      )
    );
  }
  cb(null, true);
};

/**
 * Validate actual file magic bytes to prevent spoofed extension/MIME uploads.
 * - MP4/ISOBMFF: 'ftyp' at byte offset 4
 * - WebM/Matroska: EBML signature 0x1A 0x45 0xDF 0xA3 at offset 0
 */
export function validateVideoMagicBytes(filePath: string, originalName: string): void {
  const ext = path.extname(originalName).toLowerCase();
  const fd = fs.openSync(filePath, 'r');
  try {
    const header = Buffer.alloc(12);
    const bytesRead = fs.readSync(fd, header, 0, 12, 0);
    if (bytesRead < 8) {
      throw new UnsupportedMediaTypeError('File video rusak atau terlalu kecil.');
    }

    if (ext === '.mp4') {
      const ftyp = header.subarray(4, 8).toString('ascii');
      if (ftyp !== 'ftyp') {
        throw new UnsupportedMediaTypeError(
          'Isi file tidak cocok dengan format MP4 yang valid (magic bytes tidak sesuai).'
        );
      }
    } else if (ext === '.webm') {
      const isEbml =
        header[0] === 0x1a &&
        header[1] === 0x45 &&
        header[2] === 0xdf &&
        header[3] === 0xa3;
      if (!isEbml) {
        throw new UnsupportedMediaTypeError(
          'Isi file tidak cocok dengan format WebM yang valid (magic bytes tidak sesuai).'
        );
      }
    }
  } finally {
    fs.closeSync(fd);
  }
}

export const uploadVideo = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, // convert MB to bytes
    files: 1,
    fields: 10
  }
});
