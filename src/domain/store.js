import { STORAGE_CORRUPT_KEY, STORAGE_KEY } from '../config.js';
import { getSession } from '../auth/session.js';
import { isSupabaseConfigured } from '../data/supabase/config.js';
import { loadSnapshot, upsertDays } from '../data/supabase/snapshot.js';
import { readStoredValue, removeStoredValue, writeStoredValue } from '../data/storage.js';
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
  if (error?.code === STORAGE_QUOTA) return 'Speicher ist voll';
  return error?.message || 'Speichern fehlgeschlagen';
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
    throw createStorageError(STORAGE_QUOTA, 'Speicher ist voll');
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
