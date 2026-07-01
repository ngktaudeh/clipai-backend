import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = resolve(__dirname, '..');

dotenv.config({ path: resolve(rootDir, '.env') });

/**
 * Centralized config — all values from .env with sensible defaults
 */
export const config = {
  port: parseInt(process.env.PORT, 10) || 4000,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',

  groqApiKey: process.env.GROQ_API_KEY || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',

  maxFileSize: parseInt(process.env.MAX_FILE_SIZE, 10) || 524288000, // 500MB
  allowedMimeTypes: ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska'],

  dirs: {
    root: rootDir,
    uploads: resolve(rootDir, process.env.UPLOAD_DIR || './uploads'),
    temp: resolve(rootDir, process.env.TEMP_DIR || './temp'),
    output: resolve(rootDir, process.env.OUTPUT_DIR || './output'),
  },

  processing: {
    whisperModel: 'whisper-large-v3',
    geminiModel: 'gemini-2.5-flash',
    maxSegments: 5,
    minSegmentDuration: 15,
    maxSegmentDuration: 60,
  },
};

// Quick validation on startup
export function validateConfig() {
  const missing = [];
  if (!config.groqApiKey) missing.push('GROQ_API_KEY');
  if (!config.geminiApiKey) missing.push('GEMINI_API_KEY');
  if (missing.length > 0) {
    console.warn(`⚠️  Missing env vars: ${missing.join(', ')}. Transcribe/analysis will fail.`);
  }
  return missing.length === 0;
}
