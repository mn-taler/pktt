import { createEmptyAppointment } from '../domain/appointments.js';
import { createEmptyDay, normalizeDay } from '../domain/days.js';
import { formatDayLabel } from '../domain/dates.js';
import { bindDisclosure, createTreeArrow } from './dom.js';

let draftDays = [];

function field(labelText, input) {
  const label = document.createElement('label');
  const caption = document.createElement('span');
  caption.textContent = labelText;
  label.appendChild(caption);
  label.appendChild(input);
  return label;
}

function textInput(value, attrs = {}) {
  const input = document.createElement('input');
  input.type = attrs.type || 'text';
  input.value = value || '';
  if (attrs.placeholder) input.placeholder = attrs.placeholder;
  return input;
}

function readAppointment(card) {
  return {
    start: card.querySelector('[data-field="start"]').value,
    end: card.querySelector('[data-field="end"]').value,
    title: card.querySelector('[data-field="title"]').value,
    person: card.querySelector('[data-field="person"]').value,
    room: card.querySelector('[data-field="room"]').value,
    location: card.querySelector('[data-field="location"]').value,
    note: card.querySelector('[data-field="note"]').value,
  };
}

function readDraftFromDom(root) {
  return [...root.querySelectorAll('.review-day')].map((dayEl) => ({
    date: dayEl.querySelector('[data-field="date"]').value,
    weekday: dayEl.querySelector('[data-field="weekday"]').value,
    appointments: [...dayEl.querySelectorAll('.review-appointment')].map(readAppointment),
  }));
}

function appointmentEditor(appointment, onRemove) {
  const card = document.createElement('div');
  card.className = 'appointment-card review-appointment';

  const grid = document.createElement('div');
  grid.className = 'review-appointment-fields';

  const start = textInput(appointment.start, { placeholder: '07:20' });
  start.dataset.field = 'start';
  const end = textInput(appointment.end, { placeholder: '08:00' });
  end.dataset.field = 'end';
  const title = textInput(appointment.title, { placeholder: 'Title' });
  title.dataset.field = 'title';
  const person = textInput(appointment.person, { placeholder: 'Person' });
  person.dataset.field = 'person';
  const room = textInput(appointment.room, { placeholder: 'Room' });
  room.dataset.field = 'room';
  const location = textInput(appointment.location, { placeholder: 'Location' });
  location.dataset.field = 'location';

  grid.appendChild(field('Start', start));
  grid.appendChild(field('End', end));
  const titleField = field('Title', title);
  titleField.classList.add('span-2');
  grid.appendChild(titleField);
  grid.appendChild(field('Person', person));
  grid.appendChild(field('Room', room));
  const locationField = field('Location', location);
  locationField.classList.add('span-2');
  grid.appendChild(locationField);

  const note = document.createElement('textarea');
  note.dataset.field = 'note';
  note.value = appointment.note || '';
  note.placeholder = 'Note';
  const noteField = field('Note', note);
  noteField.classList.add('review-note-field');

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = 'Remove appointment';
  remove.addEventListener('click', onRemove);

  card.appendChild(grid);
  card.appendChild(noteField);
  card.appendChild(remove);
  return card;
}

function renderDraft(root, onChange) {
  root.innerHTML = '';
  draftDays.forEach((day, dayIndex) => {
    const card = document.createElement('section');
    card.className = 'day-card review-day';

    const heading = document.createElement('div');
    heading.className = 'tree-label';
    heading.textContent = formatDayLabel(day);
    card.appendChild(heading);

    const dayFields = document.createElement('div');
    dayFields.className = 'review-day-fields';
    const date = textInput(day.date, { type: 'date' });
    date.dataset.field = 'date';
    const weekday = textInput(day.weekday);
    weekday.dataset.field = 'weekday';
    dayFields.appendChild(field('Date', date));
    dayFields.appendChild(field('Weekday', weekday));
    card.appendChild(dayFields);

    day.appointments.forEach((appointment, appointmentIndex) => {
      card.appendChild(appointmentEditor(appointment, () => {
        draftDays = readDraftFromDom(root);
        draftDays[dayIndex].appointments.splice(appointmentIndex, 1);
        onChange();
      }));
    });

    const toolbar = document.createElement('div');
    toolbar.className = 'review-day-toolbar';
    const add = document.createElement('button');
    add.type = 'button';
    add.textContent = 'Add appointment';
    add.addEventListener('click', () => {
      draftDays = readDraftFromDom(root);
      draftDays[dayIndex].appointments.push(createEmptyAppointment());
      onChange();
    });
    const removeDay = document.createElement('button');
    removeDay.type = 'button';
    removeDay.textContent = 'Remove day';
    removeDay.addEventListener('click', () => {
      draftDays = readDraftFromDom(root);
      draftDays.splice(dayIndex, 1);
      onChange();
    });
    toolbar.appendChild(add);
    toolbar.appendChild(removeDay);
    card.appendChild(toolbar);
    root.appendChild(card);
  });
}

export function getReviewDays() {
  const root = document.getElementById('review-days');
  if (!root || draftDays.length === 0) return [];
  return readDraftFromDom(root).map(normalizeDay).filter(Boolean);
}

export function showReview(days) {
  draftDays = (days || []).map((day) => normalizeDay(day) || createEmptyDay(day?.date)).filter((day) => day.date);
  const section = document.getElementById('review-section');
  const root = document.getElementById('review-days');
  const info = document.getElementById('review-info');
  if (!section || !root) return;
  section.hidden = draftDays.length === 0;
  if (info) {
    info.textContent = draftDays.length === 1 ? '1 day recognized' : `${draftDays.length} days recognized`;
  }
  const rerender = () => {
    renderDraft(root, rerender);
    section.hidden = draftDays.length === 0;
  };
  rerender();
}

export function hideReview() {
  draftDays = [];
  const section = document.getElementById('review-section');
  const root = document.getElementById('review-days');
  if (root) root.innerHTML = '';
  if (section) section.hidden = true;
}

export function initReviewSection({ onSave, onDiscard }) {
  const toggle = document.getElementById('review-toggle');
  const panel = document.getElementById('review-panel');
  if (toggle && panel) {
    if (!toggle.querySelector('.tree-arrow')) toggle.appendChild(createTreeArrow());
    bindDisclosure(toggle, panel);
  }
  document.getElementById('review-save')?.addEventListener('click', () => onSave?.());
  document.getElementById('review-discard')?.addEventListener('click', () => onDiscard?.());
}
