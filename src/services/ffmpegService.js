import Ffmpeg from 'fluent-ffmpeg';
import { mkdir } from 'fs/promises';
import { dirname } from 'path';
import { logger } from '../utils/logger.js';
import { parseTime } from '../utils/timeFormatter.js';

/**
 * Ensure output directory exists before writing
 */
async function ensureDir(filePath) {
  await mkdir(dirname(filePath), { recursive: true });
}

/**
 * Extract audio track from video file
 *
 * @param {string} videoPath - Input video path
 * @param {string} outputPath - Output audio path (.mp3)
 * @returns {Promise<string>} - Output path
 */
export function extractAudio(videoPath, outputPath) {
  return new Promise(async (resolve, reject) => {
    await ensureDir(outputPath);
    logger.info('Extracting audio', { videoPath, outputPath });

    Ffmpeg(videoPath)
      .output(outputPath)
      .noVideo()
      .audioCodec('libmp3lame')
      .audioBitrate('128k')
      .on('end', () => {
        logger.info('Audio extraction complete');
        resolve(outputPath);
      })
      .on('error', (err) => {
        logger.error('FFmpeg audio extraction failed', { error: err.message });
        reject(new Error(`Gagal extract audio: ${err.message}`));
      })
      .run();
  });
}

/**
 * Cut a video segment
 *
 * @param {string} videoPath - Input video path
 * @param {string} startTime - "MM:SS" or "HH:MM:SS"
 * @param {string} endTime - "MM:SS" or "HH:MM:SS"
 * @param {string} outputPath - Output video path (.mp4)
 * @returns {Promise<string>}
 */
export function cutVideo(videoPath, startTime, endTime, outputPath) {
  return new Promise(async (resolve, reject) => {
    await ensureDir(outputPath);
    const startSec = parseTime(startTime);
    const duration = parseTime(endTime) - startSec;

    logger.info('Cutting video segment', { startTime, endTime, duration: `${duration}s` });

    Ffmpeg(videoPath)
      .setStartTime(startSec)
      .setDuration(duration)
      .output(outputPath)
      .videoCodec('libx264')
      .audioCodec('aac')
      .outputOptions(['-preset fast', '-crf 23', '-movflags +faststart'])
      .on('end', () => {
        logger.info('Video cut complete', { outputPath });
        resolve(outputPath);
      })
      .on('error', (err) => {
        logger.error('FFmpeg cut failed', { error: err.message });
        reject(new Error(`Gagal potong video: ${err.message}`));
      })
      .run();
  });
}

/**
 * Burn SRT subtitles into video (bottom center, white text, dark bg)
 *
 * @param {string} videoPath - Input video path
 * @param {string} srtPath - Subtitle file path (.srt)
 * @param {string} outputPath - Output video path
 * @returns {Promise<string>}
 */
export function burnSubtitles(videoPath, srtPath, outputPath) {
  return new Promise(async (resolve, reject) => {
    await ensureDir(outputPath);
    logger.info('Burning subtitles', { videoPath, srtPath });

    // Use subtitles filter with styling
    const vfSubtitles = `subtitles=${srtPath}:force_style='FontName=Inter,FontSize=18,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BackColour=&H80000000,BorderStyle=3,Outline=1,Shadow=1,Alignment=2,MarginV=40'`;

    Ffmpeg(videoPath)
      .videoFilters(vfSubtitles)
      .output(outputPath)
      .videoCodec('libx264')
      .audioCodec('aac')
      .outputOptions(['-preset fast', '-crf 23', '-movflags +faststart'])
      .on('end', () => {
        logger.info('Subtitle burn complete');
        resolve(outputPath);
      })
      .on('error', (err) => {
        logger.error('FFmpeg subtitle burn failed', { error: err.message });
        reject(new Error(`Gagal burn subtitle: ${err.message}`));
      })
      .run();
  });
}

/**
 * Generate thumbnail screenshot from video at specific time
 *
 * @param {string} videoPath - Input video path
 * @param {number} timeSeconds - Timestamp in seconds
 * @param {string} outputPath - Output image path (.jpg)
 * @returns {Promise<string>}
 */
export function generateThumbnail(videoPath, timeSeconds, outputPath) {
  return new Promise(async (resolve, reject) => {
    await ensureDir(outputPath);
    logger.info('Generating thumbnail', { timeSeconds });

    Ffmpeg(videoPath)
      .screenshots({
        count: 1,
        timemarks: [timeSeconds],
        filename: outputPath.split('/').pop(),
        folder: dirname(outputPath),
        size: '400x720',
      })
      .on('end', () => {
        logger.info('Thumbnail generated');
        resolve(outputPath);
      })
      .on('error', (err) => {
        logger.error('FFmpeg thumbnail failed', { error: err.message });
        reject(new Error(`Gagal generate thumbnail: ${err.message}`));
      });
  });
}
