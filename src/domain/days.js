import { MAX_APPOINTMENTS_PER_DAY, MAX_DAYS } from '../config.js';
import { normalizeAppointment, serializeAppointment } from './appointments.js';
import { compareIsoDates, normalizeWeekday, parseDate } from './dates.js';
import { compareTimes } from './times.js';

export function createEmptyDay(date = '') {
  const iso = parseDate(date);
  return {
    date: iso,
    weekday: normalizeWeekday('', iso),
    appointments: [],
  };
}

export function normalizeDay(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const date = parseDate(entry.date || entry.header || '');
  if (!date) return null;

  const appointments = (Array.isArray(entry.appointments) ? entry.appointments : [])
    .map(normalizeAppointment)
    .filter(Boolean)
    .slice(0, MAX_APPOINTMENTS_PER_DAY)
    .sort((a, b) => compareTimes(a.start, b.start) || a.title.localeCompare(b.title, 'de'));

  return {
    date,
    weekday: normalizeWeekday(entry.weekday || entry.header, date),
    appointments,
  };
}

export function serializeDay(day) {
  const normalized = normalizeDay(day);
  if (!normalized) return null;
  return {
    date: normalized.date,
    weekday: normalized.weekday,
    appointments: normalized.appointments.map(serializeAppointment),
  };
}

export function sortDays(days) {
  return [...days].sort((a, b) => compareIsoDates(a.date, b.date));
}

export function mergeDays(existingDays, incomingDays) {
  const byDate = new Map();
  for (const day of existingDays || []) {
    const normalized = normalizeDay(day);
    if (normalized) byDate.set(normalized.date, normalized);
  }

  const replaced = [];
  const added = [];
  for (const day of incomingDays || []) {
    const normalized = normalizeDay(day);
    if (!normalized) continue;
    if (byDate.has(normalized.date)) replaced.push(normalized.date);
    else added.push(normalized.date);
    byDate.set(normalized.date, normalized);
  }

  const days = sortDays([...byDate.values()]).slice(0, MAX_DAYS);
  return { days, added, replaced };
}

export function extractDaysPayload(data) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.days)) return data.days;
  return [];
}
