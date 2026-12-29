const TIME = /^(\d{1,2})[:.](\d{2})$/;
const RANGE = /^(\d{1,2}[:.]\d{2})\s*[–\-—]\s*(\d{1,2}[:.]\d{2})$/;

export function parseTime(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const match = raw.match(TIME);
  if (!match) return '';
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return '';
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function parseTimeRange(value) {
  const raw = String(value || '').trim();
  const match = raw.match(RANGE);
  if (!match) {
    const single = parseTime(raw);
    return { start: single, end: '' };
  }
  return { start: parseTime(match[1]), end: parseTime(match[2]) };
}

export function formatTimeRange(start, end) {
  const from = parseTime(start);
  const to = parseTime(end);
  if (from && to) return `${from}–${to}`;
  return from || to || '';
}

export function compareTimes(a, b) {
  return parseTime(a).localeCompare(parseTime(b));
}

export function timeToMinutes(value) {
  const parsed = parseTime(value);
  if (!parsed) return null;
  const [hours, minutes] = parsed.split(':').map(Number);
  return hours * 60 + minutes;
}
