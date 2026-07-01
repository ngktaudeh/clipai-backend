import Groq from 'groq-sdk';
import { config } from '../config/env.js';
import { logger } from '../utils/logger.js';

const groq = new Groq({ apiKey: config.groqApiKey });

/**
 * Transcribe audio using Groq Whisper API
 * Returns array of { text, start, end } segments with timestamps
 *
 * @param {string} audioPath - Path to audio file (mp3/wav)
 * @returns {Promise<Array<{text: string, start: number, end: number}>>}
 */
export async function transcribeAudio(audioPath) {
  logger.info('Starting transcription', { audioPath });

  const { default: fs } = await import('fs');

  const transcription = await groq.audio.transcriptions.create({
    file: fs.createReadStream(audioPath),
    model: config.processing.whisperModel,
    response_format: 'verbose_json',
    timestamp_granularities: ['word', 'segment'],
  });

  // Groq Whisper verbose_json returns segments with start/end
  const segments = (transcription.segments || []).map((seg) => ({
    text: seg.text?.trim() || '',
    start: seg.start || 0,
    end: seg.end || 0,
  }));

  logger.info('Transcription complete', {
    segments: segments.length,
    duration: segments.length > 0 ? segments[segments.length - 1].end : 0,
  });

  return segments;
}
