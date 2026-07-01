import express from 'express';
import cors from 'cors';
import { mkdir } from 'fs/promises';
import { config, validateConfig } from './config/env.js';
import { logger } from './utils/logger.js';
import { errorMiddleware, notFoundMiddleware } from './middleware/errorMiddleware.js';

// Routes
import uploadRouter from './routes/upload.js';
import statusRouter from './routes/status.js';
import clipsRouter from './routes/clips.js';

// ──── Initialize ────
const app = express();

// Ensure directories exist
await Promise.all([
  mkdir(config.dirs.uploads, { recursive: true }),
  mkdir(config.dirs.temp, { recursive: true }),
  mkdir(config.dirs.output, { recursive: true }),
]);

// Validate API keys (warn, don't crash)
validateConfig();

// ──── Middleware ────
app.use(cors({ origin: config.corsOrigin, credentials: true }));

// Body parser — JSON (for URL submissions)
app.use(express.json({ limit: '1mb' }));

// Request logging
app.use((req, _res, next) => {
  logger.debug(`${req.method} ${req.path}`);
  next();
});

// ──── Routes ────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/upload', uploadRouter);
app.use('/api/status', statusRouter);
app.use('/api/clips', clipsRouter);

// ──── Error handling ────
app.use(notFoundMiddleware);
app.use(errorMiddleware);

// ──── Periodic cleanup ────
import { jobQueue } from './jobs/jobQueue.js';
setInterval(() => jobQueue.cleanup(3600000), 600000); // Every 10 min, clean >1hr old

// ──── Start ────
app.listen(config.port, () => {
  logger.info(`🚀 ClipAI Backend running on http://localhost:${config.port}`);
  logger.info(`📂 Uploads: ${config.dirs.uploads}`);
  logger.info(`📂 Output:  ${config.dirs.output}`);
  logger.info(`🔗 CORS origin: ${config.corsOrigin}`);

  if (!config.groqApiKey) logger.warn('⚠️  GROQ_API_KEY not set — transcription will fail');
  if (!config.geminiApiKey) logger.warn('⚠️  GEMINI_API_KEY not set — analysis will fail');
});

export default app;
