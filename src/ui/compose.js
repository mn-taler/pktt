import { todayIsoDate } from '../domain/dates.js';
import { addAppointment } from '../domain/store.js';
import { setStatus } from './status.js';

let onSaved = () => {};

function sheetEl() {
  return document.getElementById('compose-sheet');
}

function fabEl() {
  return document.getElementById('compose-fab');
}

function formEl() {
  return document.getElementById('custom-appointment-form');
}

function actionsEl() {
  return document.getElementById('compose-actions');
}

function setCustomFormOpen(open) {
  const form = formEl();
  const actions = actionsEl();
  if (form) form.hidden = !open;
  if (actions) actions.hidden = open;
}

function resetCustomForm() {
  const form = formEl();
  if (!form) return;
  form.querySelectorAll('[data-field]').forEach((input) => {
    input.value = input.dataset.field === 'date' ? todayIsoDate() : '';
  });
}

function readCustomAppointment(form) {
  return {
    date: form.querySelector('[data-field="date"]').value,
    start: form.querySelector('[data-field="start"]').value,
    end: form.querySelector('[data-field="end"]').value,
    title: form.querySelector('[data-field="title"]').value,
    person: form.querySelector('[data-field="person"]').value,
    room: form.querySelector('[data-field="room"]').value,
    location: form.querySelector('[data-field="location"]').value,
    note: form.querySelector('[data-field="note"]').value,
  };
}

export function isComposeSheetOpen() {
  return Boolean(sheetEl() && !sheetEl().hidden);
}

export function openComposeSheet() {
  const sheet = sheetEl();
  const fab = fabEl();
  if (!sheet) return;
  sheet.hidden = false;
  document.body.classList.add('is-composing');
  if (fab) fab.setAttribute('aria-expanded', 'true');
}

export function closeComposeSheet() {
  const sheet = sheetEl();
  const fab = fabEl();
  if (!sheet) return;
  sheet.hidden = true;
  document.body.classList.remove('is-composing');
  if (fab) fab.setAttribute('aria-expanded', 'false');
  setCustomFormOpen(false);
}

export function setComposeBusy(busy) {
  ['pick-photo-button', 'take-photo-button', 'custom-appointment-button', 'custom-appointment-save'].forEach((id) => {
    const button = document.getElementById(id);
    if (button) button.disabled = busy;
  });
}

async function saveCustomAppointment() {
  const form = formEl();
  if (!form) return;
  const entry = readCustomAppointment(form);
  try {
    await addAppointment(entry.date, entry);
    closeComposeSheet();
    onSaved(entry.date);
    setStatus('schedule', 'Appointment added', 'success');
  } catch (error) {
    setStatus('upload', error.message || 'Save failed', 'error');
  }
}

export function initComposeSection({ onChange } = {}) {
  if (onChange) onSaved = onChange;
  const fab = fabEl();
  const sheet = sheetEl();
  if (!fab || !sheet) return;

  fab.addEventListener('click', () => {
    if (isComposeSheetOpen()) {
      closeComposeSheet();
      return;
    }
    resetCustomForm();
    setCustomFormOpen(false);
    openComposeSheet();
  });

  document.getElementById('compose-backdrop')?.addEventListener('click', () => closeComposeSheet());
  document.getElementById('compose-close')?.addEventListener('click', () => closeComposeSheet());
  document.getElementById('custom-appointment-button')?.addEventListener('click', () => {
    resetCustomForm();
    setCustomFormOpen(true);
    formEl()?.querySelector('[data-field="title"]')?.focus();
  });
  document.getElementById('custom-appointment-cancel')?.addEventListener('click', () => {
    setCustomFormOpen(false);
  });
  document.getElementById('custom-appointment-save')?.addEventListener('click', () => {
    saveCustomAppointment();
  });

  formEl()?.querySelectorAll('input').forEach((input) => {
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        saveCustomAppointment();
      }
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isComposeSheetOpen()) {
      closeComposeSheet();
    }
  });
}
