import { DARK_MODE_KEY, SHOW_PAST_APPOINTMENTS_KEY, THEME_COLOR_DARK, THEME_COLOR_LIGHT } from '../config.js';
import { readStoredValue, writeStoredValue } from './storage.js';

export function prefersDarkMode() {
  if (!window.matchMedia) return true;
  if (window.matchMedia('(prefers-color-scheme: light)').matches) return false;
  return true;
}

export function resolveDarkMode() {
  const stored = readStoredValue(DARK_MODE_KEY);
  if (stored === 'true') return true;
  if (stored === 'false') return false;
  return prefersDarkMode();
}

export function applyDarkMode(enabled) {
  document.documentElement.classList.toggle('dark', enabled);
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.content = enabled ? THEME_COLOR_DARK : THEME_COLOR_LIGHT;
}

export function saveDarkMode(enabled) {
  writeStoredValue(DARK_MODE_KEY, String(enabled));
}

export function resolveShowPastAppointments() {
  return readStoredValue(SHOW_PAST_APPOINTMENTS_KEY) === 'true';
}

export function saveShowPastAppointments(enabled) {
  writeStoredValue(SHOW_PAST_APPOINTMENTS_KEY, String(Boolean(enabled)));
}
