import { Router } from 'express';
import { jobQueue } from '../jobs/jobQueue.js';

const router = Router();

/**
 * GET /api/status/:jobId
 *
 * Response maps directly to frontend ProgressIndicator + ClipGrid:
 * {
 *   currentStep: number,   // 0-5 index into processingSteps
 *   status: "processing" | "done" | "error",
 *   progress: string,       // human-readable current action
 *   clips: Clip[] | null,   // null during processing, populated when done
 *   error: string | null,   // populated on error
 * }
 *
 * Frontend processingSteps order:
 *   Upload(0) → Extract Audio(1) → Transcribe(2) → Analyze(3) → Processing(4) → Done(5)
 */
router.get('/:jobId', (req, res) => {
  const { jobId } = req.params;
  const job = jobQueue.get(jobId);

  if (!job) {
    return res.status(404).json({ error: 'Job tidak ditemukan atau sudah kadaluarsa.' });
  }

  // Return exactly what the frontend needs — no transformation needed
  res.json({
    currentStep: job.currentStep,
    status: job.status,
    progress: job.progress,
    clips: job.clips,       // null | Clip[] matching frontend type
    error: job.error,        // null | string
  });
});

export default router;
