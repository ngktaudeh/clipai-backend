import { Router } from 'express';
import { upload as multerUpload, handleUploadError } from '../middleware/fileUpload.js';
import { jobQueue } from '../jobs/jobQueue.js';
import { extractAudio, cutVideo, burnSubtitles, generateThumbnail } from '../services/ffmpegService.js';
import { transcribeAudio } from '../services/whisperService.js';
import { analyzeTranscript } from '../services/geminiService.js';
import { generateSRT } from '../services/subtitleService.js';
import { formatDuration, parseTime } from '../utils/timeFormatter.js';
import { config } from '../config/env.js';
import { logger } from '../utils/logger.js';
import sanitizeHtml from 'sanitize-html';
import { unlink } from 'fs/promises';
import { join } from 'path';

const router = Router();

/**
 * Sanitize caption HTML — only allow <span class="highlight">
 * Frontend uses dangerouslySetInnerHTML for captions
 */
function sanitizeCaption(html) {
  return sanitizeHtml(html, {
    allowedTags: ['span'],
    allowedAttributes: { span: ['class'] },
    allowedClasses: { span: ['highlight'] },
  });
}

/**
 * POST /api/upload
 * Accepts multipart video file or JSON with URL
 * Starts processing pipeline in background
 */
router.post(
  '/',
  (req, res, next) => {
    // Check if this is a file upload or a URL submission
    const contentType = req.headers['content-type'] || '';
    if (contentType.includes('multipart/form-data')) {
      // File upload — use multer
      multerUpload.single('video')(req, res, (err) => {
        if (err) return handleUploadError(err, req, res, next);
        next();
      });
    } else {
      // JSON body with URL — no multer needed
      next();
    }
  },
  async (req, res) => {
    try {
      let videoPath;
      let source = 'local';
      let sourceLabel = 'Upload File';

      if (req.file) {
        // ──── File upload mode ────
        videoPath = req.file.path;
        source = 'local';
        sourceLabel = 'Upload File';
      } else if (req.body && req.body.url) {
        // ──── URL mode ────
        const url = req.body.url;
        logger.info('URL submission received', { url });
        // For MVP, return a message that URL processing requires yt-dlp
        // TODO: integrate yt-dlp for YouTube/TikTok downloading
        return res.status(501).json({
          error: 'URL processing belum tersedia di versi ini. Silakan upload file video secara langsung.',
          note: 'Fitur download dari URL (YouTube/TikTok) akan hadir di update berikutnya.',
        });
      } else {
        return res.status(400).json({ error: 'Tidak ada file video atau URL yang diberikan.' });
      }

      // Create job
      const jobId = jobQueue.create(videoPath);
      jobQueue.update(jobId, { currentStep: 0, status: 'processing', source, sourceLabel });

      // Send immediate response
      res.json({ jobId });

      // ──── Start async processing pipeline ────
      processVideo(jobId, videoPath, source, sourceLabel).catch((err) => {
        logger.error('Pipeline error', { jobId, error: err.message });
        jobQueue.fail(jobId, err.message);
      });
    } catch (err) {
      logger.error('Upload route error', { error: err.message });
      res.status(500).json({ error: err.message });
    }
  }
);

/**
 * Main processing pipeline — runs asynchronously after upload response
 *
 * Steps: Upload(0) → Extract Audio(1) → Transcribe(2) → Analyze(3) → Process(4) → Done(5)
 */
async function processVideo(jobId, videoPath, source, sourceLabel) {
  const tempDir = config.dirs.temp;
  const outputDir = config.dirs.output;
  const jobDir = join(outputDir, jobId);

  try {
    // ──── Step 1: Extract Audio ────
    jobQueue.update(jobId, { currentStep: 1, progress: 'Mengekstrak audio dari video...' });
    const audioPath = join(tempDir, `${jobId}.mp3`);
    await extractAudio(videoPath, audioPath);
    logger.info('Audio extracted', { jobId });

    // ──── Step 2: Transcribe ────
    jobQueue.update(jobId, { currentStep: 2, progress: 'Mentranskrip audio dengan AI...' });
    const transcriptSegments = await transcribeAudio(audioPath);
    const fullTranscript = transcriptSegments.map((s) => s.text).join(' ');
    logger.info('Transcription done', { jobId, words: fullTranscript.split(/\s+/).length });

    // Cleanup audio
    unlink(audioPath).catch(() => {});

    // ──── Step 3: Analyze with Gemini ────
    jobQueue.update(jobId, { currentStep: 3, progress: 'Menganalisa momen terbaik dengan AI...' });
    const geminiResults = await analyzeTranscript(fullTranscript);
    logger.info('Analysis done', { jobId, segments: geminiResults.length });

    // ──── Step 4: Process segments ────
    jobQueue.update(jobId, {
      currentStep: 4,
      progress: `Memproses ${geminiResults.length} klip...`,
    });

    const clips = [];
    for (let i = 0; i < geminiResults.length; i++) {
      const seg = geminiResults[i];
      const segStart = seg.start_time;
      const segEnd = seg.end_time;
      const durationSec = parseTime(segEnd) - parseTime(segStart);

      jobQueue.update(jobId, {
        progress: `Memproses klip ${i + 1}/${geminiResults.length}: "${seg.title}"...`,
      });

      const clipDir = join(jobDir, `clip_${i}`);

      // 4a. Cut video segment (no subtitles yet)
      const rawClipPath = join(clipDir, `raw_${i}.mp4`);
      await cutVideo(videoPath, segStart, segEnd, rawClipPath);

      // 4b. Generate SRT from matching transcript
      const srtPath = join(clipDir, `subtitle_${i}.srt`);
      await generateSRT(srtPath, transcriptSegments, segStart, segEnd);

      // 4c. Burn subtitles into final clip
      const finalClipPath = join(clipDir, `clip_${i}.mp4`);
      await burnSubtitles(rawClipPath, srtPath, finalClipPath);

      // Cleanup raw + srt
      unlink(rawClipPath).catch(() => {});
      unlink(srtPath).catch(() => {});

      // 4d. Generate thumbnail
      const thumbPath = join(clipDir, `thumb_${i}.jpg`);
      await generateThumbnail(finalClipPath, 0.5, thumbPath);

      // 4e. Calculate scores
      const overallScore = Math.round(
        (seg.hook_score + seg.trend_score + seg.visual_score + seg.audio_score) / 4
      );

      // 4f. Sanitize & convert caption: <highlight> → <span class="highlight">
      const rawCaption = seg.caption || '';
      const cleanCaption = sanitizeCaption(
        rawCaption.replace(/<highlight>/g, '<span class="highlight">')
                 .replace(/<\/highlight>/g, '</span>')
      );

      // 4g. Build Clip object — MUST match frontend Clip type exactly
      const clip = {
        id: `${jobId}_${i}`,
        title: seg.title,
        duration: formatDuration(durationSec),
        score: overallScore,
        status: 'ready',
        source,
        sourceLabel,
        caption: cleanCaption,
        thumbnail: `/api/clips/thumbnail/${jobId}_${i}`,
        hook: seg.hook_score,
        trend: seg.trend_score,
        visual: seg.visual_score,
        audio: seg.audio_score,
        aspectRatio: '9:16',
      };

      clips.push(clip);
    }

    // ──── Step 5: Done ────
    jobQueue.complete(jobId, clips);
    logger.info('Job complete!', { jobId, clips: clips.length });

    // Cleanup original upload after processing
    setTimeout(() => {
      unlink(videoPath).catch(() => {});
    }, 60000); // 1 minute delay

  } catch (err) {
    logger.error('Processing error', { jobId, error: err.message });
    jobQueue.fail(jobId, err.message);
    throw err;
  }
}

export default router;
