import { getDays, getStorageError } from '../domain/store.js';

const EMPTY_LIST_MESSAGE = 'Noch keine Tage gespeichert.';
const DAMAGED_LIST_MESSAGE = 'Gespeicherte Daten sind beschädigt. Neue Speicherungen ersetzen sie.';
const STATUS_DURATION_MS = 3000;

const SECTION_IDS = {
  upload: 'upload-status',
  review: 'review-status',
  schedule: 'schedule-status',
  settings: 'settings-status',
};

const TONES = new Set(['success', 'error', 'info']);
const timeouts = {};

function getStatusEl(section) {
  return document.getElementById(SECTION_IDS[section]);
}

function applyTone(el, tone) {
  el.classList.remove('is-success', 'is-error', 'is-info');
  el.classList.add(`is-${TONES.has(tone) ? tone : 'info'}`);
}

function clearStatus(section) {
  const el = getStatusEl(section);
  if (!el) return;
  el.textContent = '';
  el.hidden = true;
  el.classList.remove('is-success', 'is-error', 'is-info');
}

export function restoreScheduleInfo(days = getDays()) {
  const infoEl = document.getElementById('schedule-info');
  if (!infoEl) return;
  if (timeouts.scheduleInfo) {
    clearTimeout(timeouts.scheduleInfo);
    timeouts.scheduleInfo = null;
  }
  if (getStorageError() === 'unreadable') {
    infoEl.textContent = DAMAGED_LIST_MESSAGE;
    infoEl.hidden = false;
    applyTone(infoEl, 'error');
    return;
  }
  if (!days.length) {
    infoEl.textContent = EMPTY_LIST_MESSAGE;
    infoEl.hidden = false;
    applyTone(infoEl, 'info');
    return;
  }
  infoEl.textContent = days.length === 1 ? '1 Tag' : `${days.length} Tage`;
  infoEl.hidden = false;
  applyTone(infoEl, 'info');
}

export function setStatus(section, message, tone = 'info') {
  const el = getStatusEl(section);
  if (!el) return;
  if (timeouts[section]) {
    clearTimeout(timeouts[section]);
    timeouts[section] = null;
  }
  el.textContent = message;
  el.hidden = !message;
  applyTone(el, tone);
  if (!message) return;
  if (section === 'upload' && tone === 'info') return;
  timeouts[section] = setTimeout(() => {
    timeouts[section] = null;
    clearStatus(section);
  }, STATUS_DURATION_MS);
}
