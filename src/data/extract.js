import { extractDaysPayload, normalizeDay } from '../domain/days.js';
import { supabaseFunction } from './supabase/client.js';

export async function extractScheduleFromImage({ imageBase64, mimeType }) {
  const data = await supabaseFunction('extract-schedule', {
    imageBase64,
    mimeType: mimeType || 'image/jpeg',
  });
  const days = extractDaysPayload(data)
    .map(normalizeDay)
    .filter(Boolean);
  if (days.length === 0) {
    throw new Error('No daily plans were recognized in the photo');
  }
  return days;
}
