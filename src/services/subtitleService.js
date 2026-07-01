import { writeFile, mkdir } from 'fs/promises';
import { dirname } from 'path';
import { formatTime, parseTime } from '../utils/timeFormatter.js';
import { logger } from '../utils/logger.js';

/**
 * Generate .srt subtitle file for a video segment
 * Matches the transcript portion that falls within start_time-end_time
 */
export async function generateSRT(outputPath, transcriptSegments, clipStartTime, clipEndTime) {
  await mkdir(dirname(outputPath), { recursive: true });

  const clipStart = parseTime(clipStartTime);
  const clipEnd = parseTime(clipEndTime);

  // Filter transcript segments that overlap with the clip
  const relevantSegments = transcriptSegments
    .filter((seg) => seg.end > clipStart && seg.start < clipEnd)
    .map((seg) => ({
      text: seg.text,
      start: Math.max(seg.start - clipStart, 0),
      end: Math.min(seg.end - clipStart, clipEnd - clipStart),
    }));

  if (relevantSegments.length === 0) {
    logger.warn('No transcript segments match the clip time range');
    const fallback = `1\n${formatTime(0)} --> ${formatTime(clipEnd - clipStart)}\n[No transcript]\n`;
    await writeFile(outputPath, fallback, 'utf-8');
    return outputPath;
  }

  // Generate SRT entries
  const entries = relevantSegments.map((seg, i) => {
    const index = i + 1;
    const start = formatTime(seg.start);
    const end = formatTime(seg.end);
    const cleanText = seg.text.replace(/<[^>]+>/g, '').trim();
    return `${index}\n${start} --> ${end}\n${cleanText}`;
  });

  const srtContent = entries.join('\n\n') + '\n';
  await writeFile(outputPath, srtContent, 'utf-8');

  logger.info('SRT generated', {
    entries: entries.length,
    duration: formatTime(clipEnd - clipStart),
  });

  return outputPath;
}
