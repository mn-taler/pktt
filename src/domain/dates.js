import { GERMAN_WEEKDAYS, MAX_WEEKDAY_LENGTH, MONTHS_SHORT, WEEKDAYS } from '../config.js';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DE_DATE = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/;
const HEADER_DATE = /(?:den\s+)?(\d{1,2})\.(\d{1,2})\.(\d{4})/i;

function pad(value) {
  return String(value).padStart(2, '0');
}

function isValidYmd(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function matchWeekdayName(value, names) {
  const raw = String(value || '').trim().toLowerCase();
  if (!raw) return -1;
  const exact = names.findIndex((day) => day.toLowerCase() === raw);
  if (exact >= 0) return exact;
  return names.findIndex((day) => raw.startsWith(day.toLowerCase()));
}

export function toIsoDate(year, month, day) {
  if (!isValidYmd(year, month, day)) return '';
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function parseDate(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';

  const iso = raw.match(ISO_DATE);
  if (iso) return toIsoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const de = raw.match(DE_DATE);
  if (de) return toIsoDate(Number(de[3]), Number(de[2]), Number(de[1]));

  const header = raw.match(HEADER_DATE);
  if (header) return toIsoDate(Number(header[3]), Number(header[2]), Number(header[1]));

  return '';
}

export function weekdayFromDate(isoDate) {
  const parsed = parseDate(isoDate);
  if (!parsed) return '';
  const [year, month, day] = parsed.split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
}

export function normalizeWeekday(value, isoDate) {
  const english = matchWeekdayName(value, WEEKDAYS);
  if (english >= 0) return WEEKDAYS[english].slice(0, MAX_WEEKDAY_LENGTH);
  const german = matchWeekdayName(value, GERMAN_WEEKDAYS);
  if (german >= 0) return WEEKDAYS[german].slice(0, MAX_WEEKDAY_LENGTH);
  return weekdayFromDate(isoDate);
}

export function formatDayLabel(day) {
  const weekday = normalizeWeekday(day?.weekday, day?.date);
  const iso = parseDate(day?.date);
  if (!iso) return weekday || 'Unknown day';
  const [year, month, date] = iso.split('-');
  return `${Number(date)}. ${MONTHS_SHORT[Number(month) - 1]} ${year} - ${weekday}`;
}

export function compareIsoDates(a, b) {
  return String(a || '').localeCompare(String(b || ''));
}

export function todayIsoDate(now = new Date()) {
  return toIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function shiftIsoDate(isoDate, days) {
  const iso = parseDate(isoDate);
  if (!iso || !Number.isInteger(days)) return '';
  const [year, month, day] = iso.split('-').map(Number);
  return todayIsoDate(new Date(year, month - 1, day + days));
}

export function isPastDate(isoDate, today = todayIsoDate()) {
  const iso = parseDate(isoDate);
  return Boolean(iso) && iso < today;
}
