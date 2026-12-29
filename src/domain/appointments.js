import {
  MAX_LOCATION_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_PERSON_LENGTH,
  MAX_ROOM_LENGTH,
  MAX_TITLE_LENGTH,
} from '../config.js';
import { parseTime, parseTimeRange } from './times.js';

function clip(value, max) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function asBoolean(value) {
  if (typeof value === 'boolean') return value;
  const raw = String(value || '').trim().toLowerCase();
  return raw === 'true' || raw === '1' || raw === 'yes' || raw === 'ja';
}

export function createEmptyAppointment() {
  return {
    start: '',
    end: '',
    title: '',
    person: '',
    room: '',
    location: '',
    note: '',
    highlighted: false,
    custom: false,
  };
}

export function normalizeAppointment(entry) {
  if (entry == null) return null;
  if (typeof entry !== 'object') return null;

  let start = parseTime(entry.start);
  let end = parseTime(entry.end);
  if (!start && entry.time) {
    const range = parseTimeRange(entry.time);
    start = range.start;
    end = range.end || end;
  }

  const appointment = {
    start,
    end,
    title: clip(entry.title, MAX_TITLE_LENGTH),
    person: clip(entry.person, MAX_PERSON_LENGTH),
    room: clip(entry.room, MAX_ROOM_LENGTH),
    location: clip(entry.location, MAX_LOCATION_LENGTH),
    note: clip(entry.note, MAX_NOTE_LENGTH),
    highlighted: asBoolean(entry.highlighted),
    custom: asBoolean(entry.custom),
  };

  if (!appointment.title && !appointment.start && !appointment.note) return null;
  return appointment;
}

export function serializeAppointment(appointment) {
  const normalized = normalizeAppointment(appointment) || createEmptyAppointment();
  return { ...normalized };
}

export function appointmentMeta(appointment) {
  return [appointment.person, appointment.room, appointment.location]
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .join(' · ');
}
