import multer from 'multer';
import { resolve } from 'path';
import { config } from '../config/env.js';
import { logger } from '../utils/logger.js';

// Disk storage — keep original filename + timestamp to avoid collisions
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, config.dirs.uploads),
  filename: (_req, file, cb) => {
    const ts = Date.now();
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${ts}-${safeName}`);
  },
});

// File filter — only video formats
const fileFilter = (_req, file, cb) => {
  if (config.allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`Format tidak didukung: ${file.mimetype}. Hanya video (mp4, mov, avi, mkv).`), false);
  }
};

export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: config.maxFileSize },
});

// Wrapper to catch multer errors and format them
export function handleUploadError(err, _req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'File terlalu besar. Maksimal 500MB.' });
    }
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  }
  if (err) {
    logger.error('Upload error', { message: err.message });
    return res.status(400).json({ error: err.message });
  }
  next();
}
