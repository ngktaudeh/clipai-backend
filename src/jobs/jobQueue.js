import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger.js';

/**
 * In-memory job tracker (Map: jobId → jobState)
 * Used by SSE/polling to report progress and results
 *
 * Job state shape:
 * {
 *   jobId: string,
 *   status: 'uploading' | 'processing' | 'done' | 'error',
 *   currentStep: number,    // 0-5 index into processingSteps
 *   progress: string,        // human-readable current action
 *   clips: Clip[] | null,    // populated when done
 *   error: string | null,    // populated on error
 *   videoPath: string,       // original uploaded video path
 *   createdAt: number,
 *   updatedAt: number,
 * }
 */
class JobQueue {
  constructor() {
    /** @type {Map<string, object>} */
    this.jobs = new Map();
  }

  /**
   * Create a new job entry
   * @param {string} videoPath
   * @returns {string} jobId
   */
  create(videoPath) {
    const jobId = uuidv4();
    const job = {
      jobId,
      status: 'uploading',
      currentStep: 0,
      progress: 'Video diterima, memulai proses...',
      clips: null,
      error: null,
      videoPath,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    this.jobs.set(jobId, job);
    logger.info('Job created', { jobId });
    return jobId;
  }

  /**
   * Get job state by ID
   * @param {string} jobId
   * @returns {object|null}
   */
  get(jobId) {
    return this.jobs.get(jobId) || null;
  }

  /**
   * Update job fields (merges with existing)
   * @param {string} jobId
   * @param {object} updates
   */
  update(jobId, updates) {
    const job = this.jobs.get(jobId);
    if (!job) {
      logger.warn('Attempted to update nonexistent job', { jobId });
      return;
    }
    Object.assign(job, updates, { updatedAt: Date.now() });
    logger.debug('Job updated', { jobId, ...updates });
  }

  /**
   * Mark job as done with clip results
   * @param {string} jobId
   * @param {Array} clips - Array of Clip objects matching frontend type
   */
  complete(jobId, clips) {
    this.update(jobId, {
      status: 'done',
      currentStep: 5, // Done step
      progress: 'Selesai!',
      clips,
    });
  }

  /**
   * Mark job as failed
   * @param {string} jobId
   * @param {string} errorMessage
   */
  fail(jobId, errorMessage) {
    this.update(jobId, {
      status: 'error',
      progress: 'Gagal',
      error: errorMessage,
    });
    logger.error('Job failed', { jobId, error: errorMessage });
  }

  /**
   * Remove job from memory (for cleanup)
   * @param {string} jobId
   */
  remove(jobId) {
    this.jobs.delete(jobId);
    logger.debug('Job removed', { jobId });
  }

  /**
   * Clean up old jobs (older than ttlMs)
   * @param {number} ttlMs - Time-to-live in ms
   */
  cleanup(ttlMs = 3600000) {
    const cutoff = Date.now() - ttlMs;
    let removed = 0;
    for (const [jobId, job] of this.jobs) {
      if (job.updatedAt < cutoff) {
        this.jobs.delete(jobId);
        removed++;
      }
    }
    if (removed > 0) logger.info('Job cleanup', { removed });
  }
}

// Singleton
export const jobQueue = new JobQueue();
