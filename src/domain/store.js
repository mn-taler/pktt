import { MAX_APPOINTMENTS_PER_DAY, MAX_DAYS, STORAGE_CORRUPT_KEY, STORAGE_KEY } from '../config.js';
import { getSession } from '../auth/session.js';
import { isSupabaseConfigured } from '../data/supabase/config.js';
import { deleteRemoteDay, loadSnapshot, upsertDays } from '../data/supabase/snapshot.js';
import { readStoredValue, removeStoredValue, writeStoredValue } from '../data/storage.js';
import { normalizeAppointment } from './appointments.js';
import { parseDate } from './dates.js';
import { extractDaysPayload, mergeDays, normalizeDay, serializeDay, sortDays } from './days.js';

export const STORAGE_QUOTA = 'STORAGE_QUOTA';

let storageLoadError = null;
let memoryStore = createEmptyStore();

export function createEmptyStore() {
  return { days: [] };
}

export function getStorageError() {
  return storageLoadError;
}

export function storageErrorMessage(error) {
  if (error?.code === STORAGE_QUOTA) return 'Storage is full';
  return error?.message || 'Save failed';
}

export function isCloudActive() {
  return isSupabaseConfigured() && Boolean(getSession()?.access_token);
}

export function normalizeStore(data) {
  const days = extractDaysPayload(data)
    .map(normalizeDay)
    .filter(Boolean);
  return { days: sortDays(uniqueByDate(days)) };
}

function uniqueByDate(days) {
  const byDate = new Map();
  for (const day of days) byDate.set(day.date, day);
  return [...byDate.values()];
}

export function serializeStore(store) {
  return {
    days: sortDays(store.days || [])
      .map(serializeDay)
      .filter(Boolean),
  };
}

function createStorageError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function backupCorruptRaw(raw) {
  try {
    localStorage.setItem(STORAGE_CORRUPT_KEY, raw);
  } catch {
    /* ignore backup failures */
  }
}

export function clearLocalStore() {
  removeStoredValue(STORAGE_KEY);
  removeStoredValue(STORAGE_CORRUPT_KEY);
  storageLoadError = null;
  memoryStore = createEmptyStore();
}

export function persistStore(store) {
  memoryStore = normalizeStore(store);
  try {
    writeStoredValue(STORAGE_KEY, JSON.stringify(serializeStore(memoryStore)));
    storageLoadError = null;
  } catch {
    throw createStorageError(STORAGE_QUOTA, 'Storage is full');
  }
  return memoryStore;
}

function loadLocalStore() {
  storageLoadError = null;
  const raw = readStoredValue(STORAGE_KEY);
  if (!raw) {
    memoryStore = createEmptyStore();
    return memoryStore;
  }

  try {
    memoryStore = normalizeStore(JSON.parse(raw));
    return memoryStore;
  } catch {
    storageLoadError = 'unreadable';
    backupCorruptRaw(raw);
    memoryStore = createEmptyStore();
    return memoryStore;
  }
}

export function getStore() {
  return memoryStore;
}

export function getDays() {
  return memoryStore.days;
}

export async function initStore() {
  const local = loadLocalStore();
  if (!isCloudActive()) return local;

  try {
    const remote = normalizeStore(await loadSnapshot());
    if (remote.days.length > 0) {
      persistStore(remote);
      return memoryStore;
    }
    if (local.days.length > 0) await upsertDays(local.days);
    return local;
  } catch {
    return local;
  }
}

export async function saveConfirmedDays(incomingDays) {
  const current = getStore();
  const merged = mergeDays(current.days, incomingDays);
  persistStore({ days: merged.days });
  if (isCloudActive()) {
    const changed = merged.days.filter((day) => (
      merged.added.includes(day.date) || merged.replaced.includes(day.date)
    ));
    await upsertDays(changed);
  }
  return merged;
}

export async function saveStoreSafe(store) {
  try {
    persistStore(store);
    if (isCloudActive()) await upsertDays(getStore().days);
    return null;
  } catch (error) {
    return storageErrorMessage(error);
  }
}

function replaceDay(days, nextDay) {
  return sortDays((days || []).map((day) => (day.date === nextDay.date ? nextDay : day)));
}

async function commitDays(nextDays, syncCloud) {
  const previous = serializeStore(getStore());
  persistStore({ days: nextDays });
  try {
    if (isCloudActive()) await syncCloud();
  } catch (error) {
    persistStore(previous);
    throw error;
  }
  return getStore();
}

export async function deleteDay(date) {
  const iso = String(date || '').trim();
  return commitDays(
    getDays().filter((day) => day.date !== iso),
    () => deleteRemoteDay(iso),
  );
}

export async function addDay(day) {
  const normalized = normalizeDay({
    ...(day && typeof day === 'object' ? day : {}),
    custom: true,
    appointments: Array.isArray(day?.appointments) ? day.appointments : [],
  });
  if (!normalized) throw new Error('Please enter a valid date');
  if (getDays().some((entry) => entry.date === normalized.date)) {
    throw new Error('This day already exists');
  }
  if (getDays().length >= MAX_DAYS) {
    throw new Error('The timetable already has the maximum number of days');
  }
  return commitDays(sortDays([...getDays(), normalized]), () => upsertDays([normalized]));
}

export async function deleteAppointment(date, index) {
  const iso = String(date || '').trim();
  const current = getDays().find((day) => day.date === iso);
  if (!current || index < 0 || index >= current.appointments.length) {
    throw new Error('Appointment not found');
  }
  const remaining = current.appointments.filter((_, appointmentIndex) => appointmentIndex !== index);
  if (remaining.length === 0) return deleteDay(iso);
  const nextDay = normalizeDay({
    ...current,
    appointments: remaining,
  });
  return commitDays(replaceDay(getDays(), nextDay), () => upsertDays([nextDay]));
}

export async function addAppointment(date, appointment) {
  const iso = parseDate(date);
  if (!iso) throw new Error('Please enter a valid date');
  const normalized = normalizeAppointment({ ...appointment, custom: true });
  if (!normalized) throw new Error('Please enter at least a title, start time, or note');

  const current = getDays().find((day) => day.date === iso);
  if (current) {
    if (current.appointments.length >= MAX_APPOINTMENTS_PER_DAY) {
      throw new Error('This day already has the maximum number of appointments');
    }
    const nextDay = normalizeDay({
      ...current,
      appointments: [...current.appointments, normalized],
    });
    return commitDays(replaceDay(getDays(), nextDay), () => upsertDays([nextDay]));
  }

  if (getDays().length >= MAX_DAYS) {
    throw new Error('The timetable already has the maximum number of days');
  }
  const nextDay = normalizeDay({
    date: iso,
    custom: true,
    appointments: [normalized],
  });
  return commitDays(sortDays([...getDays(), nextDay]), () => upsertDays([nextDay]));
}

export async function updateAppointment(date, index, appointment) {
  const iso = String(date || '').trim();
  const current = getDays().find((day) => day.date === iso);
  if (!current || index < 0 || index >= current.appointments.length) {
    throw new Error('Appointment not found');
  }
  const normalized = normalizeAppointment(appointment);
  if (!normalized) throw new Error('Please enter at least a title, start time, or note');
  const appointments = current.appointments.map((entry, appointmentIndex) => (
    appointmentIndex === index ? {
      ...normalized,
      highlighted: current.appointments[index].highlighted,
      custom: current.appointments[index].custom,
    } : entry
  ));
  const nextDay = normalizeDay({ ...current, appointments });
  return commitDays(replaceDay(getDays(), nextDay), () => upsertDays([nextDay]));
}
