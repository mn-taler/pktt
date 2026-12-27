import { formatDayLabel, weekdayFromDate } from '../domain/dates.js';
import { createEmptyAppointment } from '../domain/appointments.js';
import { createEmptyDay } from '../domain/days.js';
import { addAppointment, addDay, deleteAppointment, deleteDay, updateAppointment } from '../domain/store.js';
import { formatTimeRange } from '../domain/times.js';
import { createDeleteActionBar, createEditorActionBar } from './action-bar.js';
import { bindDisclosure, createEditIcon, createPlusIcon, createTrashIcon, createTreeArrow } from './dom.js';
import { setStatus } from './status.js';

const expandedDays = new Set();
let editing = null;
let addingDay = null;
let addingNewDay = false;
let deletingDay = null;
let deletingAppointment = null;
let onScheduleChange = () => {};

function closeEditors() {
  editing = null;
  addingDay = null;
  addingNewDay = false;
  deletingDay = null;
  deletingAppointment = null;
}

function createIconButton(labelText, icon, className, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.setAttribute('aria-label', labelText);
  button.appendChild(icon);
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    onClick();
  });
  return button;
}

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

function createConfirmMessage(label) {
  const message = document.createElement('p');
  message.className = 'tree-link-confirm-message';

  const prefix = document.createElement('span');
  prefix.className = 'tree-link-confirm-prefix';
  prefix.textContent = 'Delete\u00a0';

  const target = document.createElement('span');
  target.className = 'tree-link-confirm-target';
  target.textContent = label;
  target.title = label;

  const suffix = document.createElement('span');
  suffix.className = 'tree-link-confirm-suffix';
  suffix.textContent = '?';

  message.appendChild(prefix);
  message.appendChild(target);
  message.appendChild(suffix);
  return message;
}

function createDeleteConfirm(label, onDelete, onCancel, extraClass) {
  const card = document.createElement('li');
  card.className = extraClass;

  const frame = document.createElement('div');
  frame.className = 'tree-link-confirm-frame';
  frame.appendChild(createConfirmMessage(label));
  frame.appendChild(createDeleteActionBar(onDelete, onCancel));
  card.appendChild(frame);
  return card;
}

async function persistMutation(mutate, successMessage) {
  try {
    await mutate();
    closeEditors();
    onScheduleChange();
    setStatus('schedule', successMessage, 'success');
  } catch (error) {
    setStatus('schedule', error.message || 'Save failed', 'error');
  }
}

function readDay(card) {
  return {
    date: card.querySelector('[data-field="date"]').value,
    weekday: card.querySelector('[data-field="weekday"]').value,
  };
}

function dayEditor(day) {
  const card = document.createElement('li');
  card.className = 'day-card day-card-editing';

  const body = document.createElement('div');
  body.className = 'appointment-editor-body';

  const fields = document.createElement('div');
  fields.className = 'review-day-fields';

  const date = textInput(day.date, { type: 'date' });
  date.dataset.field = 'date';
  const weekday = textInput(day.weekday, { placeholder: 'Weekday' });
  weekday.dataset.field = 'weekday';

  date.addEventListener('input', () => {
    weekday.value = weekdayFromDate(date.value);
  });

  fields.appendChild(field('Date', date));
  fields.appendChild(field('Weekday', weekday));

  const save = () => persistMutation(
    async () => {
      const nextDay = await addDay(readDay(card));
      const saved = nextDay.days.find((entry) => entry.date === date.value) || nextDay.days.at(-1);
      if (saved?.date) expandedDays.add(saved.date);
    },
    'Day added',
  );

  [date, weekday].forEach((input) => {
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        save();
      }
    });
  });

  body.appendChild(fields);
  card.appendChild(body);
  card.appendChild(createEditorActionBar(save, () => {
    closeEditors();
    onScheduleChange();
  }));
  requestAnimationFrame(() => date.focus());
  return card;
}

function appointmentEditor(day, appointment, index = null) {
  const card = document.createElement('li');
  card.className = 'appointment-card appointment-card-editing';
  const isNew = index == null;

  const body = document.createElement('div');
  body.className = 'appointment-editor-body';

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

  const save = () => persistMutation(
    () => (isNew
      ? addAppointment(day.date, readAppointment(card))
      : updateAppointment(day.date, index, readAppointment(card))),
    isNew ? 'Appointment added' : 'Appointment saved',
  );

  [start, end, title, person, room, location].forEach((input) => {
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        save();
      }
    });
  });

  body.appendChild(grid);
  body.appendChild(noteField);
  card.appendChild(body);
  card.appendChild(createEditorActionBar(save, () => {
    closeEditors();
    onScheduleChange();
  }));
  requestAnimationFrame(() => title.focus());
  return card;
}

function appointmentCard(day, appointment, index) {
  if (deletingAppointment?.date === day.date && deletingAppointment.index === index) {
    return createDeleteConfirm(
      appointment.title || 'Appointment',
      () => persistMutation(
        () => deleteAppointment(day.date, index),
        'Appointment deleted',
      ),
      () => {
        deletingAppointment = null;
        onScheduleChange();
      },
      'appointment-card appointment-card-confirm',
    );
  }

  if (editing?.date === day.date && editing.index === index) {
    return appointmentEditor(day, appointment, index);
  }

  const item = document.createElement('li');
  item.className = 'appointment-card';

  const body = document.createElement('div');
  body.className = 'appointment-card-body';

  const time = document.createElement('div');
  time.className = 'appointment-time';
  time.textContent = formatTimeRange(appointment.start, appointment.end);
  body.appendChild(time);

  const title = appointment.title || 'Appointment';
  const titleEl = document.createElement('div');
  titleEl.className = 'appointment-title';
  titleEl.textContent = title;
  body.appendChild(titleEl);

  const metaParts = [
    ['person', appointment.person],
    ['room', appointment.room],
    ['location', appointment.location],
  ].filter(([, value]) => String(value || '').trim());
  if (metaParts.length > 0) {
    const metaEl = document.createElement('div');
    metaEl.className = 'appointment-meta';
    metaParts.forEach(([kind, value], metaIndex) => {
      if (metaIndex > 0) {
        const sep = document.createElement('span');
        sep.className = 'appointment-meta-sep';
        sep.textContent = ' · ';
        metaEl.appendChild(sep);
      }
      const part = document.createElement('span');
      part.className = `appointment-${kind}`;
      part.textContent = String(value).trim();
      metaEl.appendChild(part);
    });
    body.appendChild(metaEl);
  }

  if (appointment.note) {
    const note = document.createElement('div');
    note.className = 'appointment-note';
    note.textContent = appointment.note;
    body.appendChild(note);
  }

  const actions = document.createElement('div');
  actions.className = 'appointment-actions';
  actions.appendChild(createIconButton(`Delete ${title}`, createTrashIcon(), 'schedule-icon-action schedule-icon-delete', () => {
    closeEditors();
    deletingAppointment = { date: day.date, index };
    expandedDays.add(day.date);
    onScheduleChange();
  }));
  actions.appendChild(createIconButton(`Edit ${title}`, createEditIcon(), 'schedule-icon-action schedule-icon-edit', () => {
    closeEditors();
    editing = { date: day.date, index };
    expandedDays.add(day.date);
    onScheduleChange();
  }));

  item.appendChild(body);
  item.appendChild(actions);
  return item;
}

function pruneUiState(days) {
  const dates = new Set(days.map((day) => day.date));
  if (deletingDay && !dates.has(deletingDay)) deletingDay = null;
  if (addingDay && !dates.has(addingDay)) addingDay = null;
  if (editing) {
    const day = days.find((entry) => entry.date === editing.date);
    if (!day || editing.index < 0 || editing.index >= day.appointments.length) editing = null;
  }
  if (deletingAppointment) {
    const day = days.find((entry) => entry.date === deletingAppointment.date);
    if (!day || deletingAppointment.index < 0 || deletingAppointment.index >= day.appointments.length) {
      deletingAppointment = null;
    }
  }
}

export function renderSchedule(listEl, days) {
  pruneUiState(days);
  listEl.innerHTML = '';
  if (addingNewDay) {
    listEl.appendChild(dayEditor(createEmptyDay()));
  }
  for (const day of days) {
    if (deletingDay === day.date) {
      listEl.appendChild(createDeleteConfirm(
        formatDayLabel(day),
        () => persistMutation(() => deleteDay(day.date), 'Day deleted'),
        () => {
          deletingDay = null;
          onScheduleChange();
        },
        'day-card day-card-confirm',
      ));
      continue;
    }

    const card = document.createElement('li');
    card.className = 'day-card';

    const row = document.createElement('div');
    row.className = 'day-row';

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'tree-toggle';
    const open = expandedDays.has(day.date) || expandedDays.size === 0;
    if (open) expandedDays.add(day.date);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.appendChild(createTreeArrow());

    const label = document.createElement('span');
    label.className = 'tree-label';
    label.textContent = formatDayLabel(day);
    toggle.appendChild(label);

    const count = document.createElement('span');
    count.className = 'tree-count';
    count.textContent = String(day.appointments.length);
    toggle.appendChild(count);

    const panel = document.createElement('ul');
    panel.className = 'appointment-list';
    panel.hidden = !open;
    if (addingDay === day.date) {
      panel.appendChild(appointmentEditor(day, createEmptyAppointment()));
    }
    day.appointments.forEach((appointment, index) => {
      panel.appendChild(appointmentCard(day, appointment, index));
    });

    toggle.addEventListener('click', () => {
      const nextOpen = panel.hidden;
      panel.hidden = !nextOpen;
      toggle.setAttribute('aria-expanded', String(nextOpen));
      if (nextOpen) expandedDays.add(day.date);
      else expandedDays.delete(day.date);
    });

    row.appendChild(toggle);
    row.appendChild(createIconButton(
      `Add appointment ${formatDayLabel(day)}`,
      createPlusIcon(),
      'schedule-icon-action schedule-icon-add',
      () => {
        closeEditors();
        addingDay = day.date;
        expandedDays.add(day.date);
        onScheduleChange();
      },
    ));
    row.appendChild(createIconButton(
      `Delete ${formatDayLabel(day)}`,
      createTrashIcon(),
      'schedule-icon-action schedule-icon-delete',
      () => {
        closeEditors();
        deletingDay = day.date;
        onScheduleChange();
      },
    ));

    card.appendChild(row);
    card.appendChild(panel);
    listEl.appendChild(card);
  }
}

function openSchedulePanel() {
  const toggle = document.getElementById('schedule-toggle');
  const panel = document.getElementById('schedule-panel');
  if (!toggle || !panel || !panel.hidden) return;
  panel.hidden = false;
  toggle.setAttribute('aria-expanded', 'true');
}

export function initScheduleSection({ onChange } = {}) {
  if (onChange) onScheduleChange = onChange;
  const toggle = document.getElementById('schedule-toggle');
  const panel = document.getElementById('schedule-panel');
  const addDayButton = document.getElementById('schedule-add-day');
  if (addDayButton && !addDayButton.querySelector('svg')) {
    addDayButton.appendChild(createPlusIcon());
    addDayButton.addEventListener('click', (event) => {
      event.stopPropagation();
      closeEditors();
      addingNewDay = true;
      openSchedulePanel();
      onScheduleChange();
    });
  }
  if (!toggle || !panel) return;
  if (!toggle.querySelector('.tree-arrow')) toggle.appendChild(createTreeArrow());
  bindDisclosure(toggle, panel);
}

export function resetScheduleUi() {
  closeEditors();
}
