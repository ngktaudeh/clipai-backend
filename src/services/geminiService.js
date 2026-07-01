import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../config/env.js';
import { logger } from '../utils/logger.js';

const genAI = new GoogleGenerativeAI(config.geminiApiKey);
const model = genAI.getGenerativeModel({ model: config.processing.geminiModel });

/**
 * Analyze full transcript with Gemini to find the best short-video segments
 *
 * @param {string} fullTranscript - Complete transcript text
 * @returns {Promise<Array<{
 *   start_time: string, end_time: string,
 *   title: string, caption: string, reason: string,
 *   hook_score: number, trend_score: number,
 *   visual_score: number, audio_score: number
 * }>>}
 */
export async function analyzeTranscript(fullTranscript) {
  logger.info('Starting Gemini analysis', { transcriptLength: fullTranscript.length });

  const prompt = `Analisis transkrip video berikut. Identifikasi 3-5 segmen paling menarik untuk short video (durasi 15-60 detik). Prioritaskan hook kuat di awal, informasi self-contained, insight/value, emosi/energi tinggi.

Kembalikan HANYA JSON array tanpa penjelasan apapun, dengan format:
[
  {
    "start_time": "00:12",
    "end_time": "00:45",
    "title": "Judul singkat dan menarik",
    "caption": "Highlight kata kunci, gunakan format: kata <highlight>KATA_PENTING</highlight> kata",
    "reason": "Alasan kenapa segmen ini bagus",
    "hook_score": 85,
    "trend_score": 78,
    "visual_score": 80,
    "audio_score": 90
  }
]

TRANSKRIP:
${fullTranscript}`;

  const result = await model.generateContent(prompt);
  const response = result.response;
  const text = response.text();

  // Gemini sometimes wraps JSON in markdown code blocks — strip them
  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    logger.error('Gemini returned no JSON array', { responsePreview: text.slice(0, 300) });
    throw new Error('Gemini tidak mengembalikan format JSON yang valid');
  }

  let segments;
  try {
    segments = JSON.parse(jsonMatch[0]);
  } catch (err) {
    logger.error('Failed to parse Gemini JSON', { text: jsonMatch[0].slice(0, 200) });
    throw new Error('Gagal parse response Gemini');
  }

  // Validate & clamp values
  const validated = segments.map((seg, i) => ({
    start_time: seg.start_time || '00:00',
    end_time: seg.end_time || '00:30',
    title: String(seg.title || `Klip #${i + 1}`).slice(0, 120),
    caption: String(seg.caption || '').slice(0, 200),
    reason: String(seg.reason || ''),
    hook_score: clamp(seg.hook_score, 0, 100),
    trend_score: clamp(seg.trend_score, 0, 100),
    visual_score: clamp(seg.visual_score, 0, 100),
    audio_score: clamp(seg.audio_score, 0, 100),
  }));

  logger.info('Gemini analysis complete', { segments: validated.length });
  return validated;
}

function clamp(val, min, max) {
  const n = Number(val);
  return isNaN(n) ? Math.round((min + max) / 2) : Math.round(Math.max(min, Math.min(max, n)));
}
