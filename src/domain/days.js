import { MAX_APPOINTMENTS_PER_DAY, MAX_DAYS } from '../config.js';
import { normalizeAppointment, serializeAppointment } from './appointments.js';
import { compareIsoDates, isPastDate, normalizeWeekday, parseDate, todayIsoDate } from './dates.js';
import { compareTimes } from './times.js';

export function createEmptyDay(date = '') {
  const iso = parseDate(date);
  return {
    date: iso,
    weekday: normalizeWeekday('', iso),
    custom: false,
    appointments: [],
  };
}

function asBoolean(value) {
  if (typeof value === 'boolean') return value;
  const raw = String(value || '').trim().toLowerCase();
  return raw === 'true' || raw === '1' || raw === 'yes' || raw === 'ja';
}

function limitAppointments(appointments) {
  const custom = appointments.filter((appointment) => appointment.custom);
  const recognized = appointments.filter((appointment) => !appointment.custom);
  const keptCustom = custom.slice(0, MAX_APPOINTMENTS_PER_DAY);
  const remaining = Math.max(0, MAX_APPOINTMENTS_PER_DAY - keptCustom.length);
  return [...keptCustom, ...recognized.slice(0, remaining)]
    .sort((a, b) => compareTimes(a.start, b.start) || a.title.localeCompare(b.title, 'en'));
}

export function normalizeDay(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const date = parseDate(entry.date || entry.header || '');
  if (!date) return null;

  const appointments = limitAppointments(
    (Array.isArray(entry.appointments) ? entry.appointments : [])
      .map(normalizeAppointment)
      .filter(Boolean),
  );

  return {
    date,
    weekday: normalizeWeekday(entry.weekday || entry.header, date),
    custom: asBoolean(entry.custom),
    appointments,
  };
}

export function serializeDay(day) {
  const normalized = normalizeDay(day);
  if (!normalized) return null;
  return {
    date: normalized.date,
    weekday: normalized.weekday,
    custom: normalized.custom,
    appointments: normalized.appointments.map(serializeAppointment),
  };
}

export function sortDays(days) {
  return [...days].sort((a, b) => compareIsoDates(a.date, b.date));
}

function recognizedAppointments(appointments) {
  return (appointments || []).map((appointment) => ({ ...appointment, custom: false }));
}

function mergeDayAppointments(existing, incoming) {
  const custom = (existing?.appointments || []).filter((appointment) => appointment.custom);
  return [...recognizedAppointments(incoming?.appointments), ...custom];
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
    const incoming = normalizeDay({
      ...(day && typeof day === 'object' ? day : {}),
      custom: false,
      appointments: recognizedAppointments(day?.appointments),
    });
    if (!incoming) continue;
    const existing = byDate.get(incoming.date);
    if (existing) {
      replaced.push(incoming.date);
      byDate.set(incoming.date, normalizeDay({
        date: incoming.date,
        weekday: incoming.weekday,
        custom: existing.custom,
        appointments: mergeDayAppointments(existing, incoming),
      }));
    } else {
      added.push(incoming.date);
      byDate.set(incoming.date, incoming);
    }
  }

  const days = sortDays([...byDate.values()]).slice(0, MAX_DAYS);
  return { days, added, replaced };
}

export function visibleDays(days, { showPast = false, today = todayIsoDate() } = {}) {
  const list = Array.isArray(days) ? days : [];
  if (showPast) return list;
  return list.filter((day) => !isPastDate(day?.date, today));
}

export function extractDaysPayload(data) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.days)) return data.days;
  return [];
}
