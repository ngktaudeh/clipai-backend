import { Router } from 'express';
import { join } from 'path';
import { existsSync } from 'fs';
import { config } from '../config/env.js';
import { jobQueue } from '../jobs/jobQueue.js';

const router = Router();

/**
 * GET /api/clips
 * List all clips from completed jobs
 * Optional query: ?status=ready (filter by status)
 */
router.get('/', (req, res) => {
  const allClips = [];
  const statusFilter = req.query.status;

  // Iterate all jobs in the queue (Map preserves insertion order)
  // We reverse to show newest first
  const jobs = Array.from(jobQueue.jobs.values()).reverse();

  for (const job of jobs) {
    if (job.clips && Array.isArray(job.clips)) {
      for (const clip of job.clips) {
        if (!statusFilter || clip.status === statusFilter) {
          allClips.push(clip);
        }
      }
    }
  }

  res.json(allClips);
});

/**
 * GET /api/clips/:id/download
 * Stream the processed clip video file for download
 *
 * The clip ID format is: {jobId}_{clipIndex}
 */
router.get('/:id/download', (req, res) => {
  const { id } = req.params;
  // ID format: {jobId}_{clipIndex}
  const lastUnderscore = id.lastIndexOf('_');
  if (lastUnderscore === -1) {
    return res.status(400).json({ error: 'Invalid clip ID format' });
  }

  const jobId = id.slice(0, lastUnderscore);
  const clipIndex = id.slice(lastUnderscore + 1);

  const clipPath = join(config.dirs.output, jobId, `clip_${clipIndex}`, `clip_${clipIndex}.mp4`);

  if (!existsSync(clipPath)) {
    return res.status(404).json({ error: 'File klip tidak ditemukan. Mungkin sudah dibersihkan.' });
  }

  const filename = `clipai-${id}.mp4`;
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Type', 'video/mp4');
  res.sendFile(clipPath);
});

/**
 * GET /api/clips/thumbnail/:id
 * Serve thumbnail image for a clip
 */
router.get('/thumbnail/:id', (req, res) => {
  const { id } = req.params;
  const lastUnderscore = id.lastIndexOf('_');
  if (lastUnderscore === -1) {
    return res.status(400).json({ error: 'Invalid clip ID format' });
  }

  const jobId = id.slice(0, lastUnderscore);
  const clipIndex = id.slice(lastUnderscore + 1);

  const thumbPath = join(config.dirs.output, jobId, `clip_${clipIndex}`, `thumb_${clipIndex}.jpg`);

  if (!existsSync(thumbPath)) {
    return res.status(404).json({ error: 'Thumbnail tidak ditemukan' });
  }

  res.setHeader('Content-Type', 'image/jpeg');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(thumbPath);
});

export default router;
