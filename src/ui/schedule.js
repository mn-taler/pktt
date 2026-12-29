import { formatDayLabel, isPastDate, shiftIsoDate, todayIsoDate, weekdayFromDate } from '../domain/dates.js';
import { deleteAppointment, updateAppointment } from '../domain/store.js';
import { formatTimeRange, timeToMinutes } from '../domain/times.js';
import { createDeleteActionBar, createEditorActionBar } from './action-bar.js';
import { bindDisclosure, createEditIcon, createTrashIcon, createTreeArrow } from './dom.js';
import { setStatus } from './status.js';

const HOUR_HEIGHT = 56;
const DAY_MINUTES = 24 * 60;
const DEFAULT_DURATION_MINUTES = 30;
const MIN_EVENT_MINUTES = 24;
const NOW_TICK_MS = 30000;

let selectedDate = todayIsoDate();
let editing = null;
let deletingAppointment = null;
let onScheduleChange = () => {};
let lastScrolledDate = '';
let nowTimer = null;
let currentDays = [];
let currentShowPast = false;
let dayViewEl = null;

function closeEditors() {
  editing = null;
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

function createDeleteConfirm(label, onDelete, onCancel) {
  const card = document.createElement('div');
  card.className = 'appointment-card appointment-card-confirm';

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

function appointmentEditor(day, appointment, index) {
  const card = document.createElement('div');
  card.className = 'appointment-card appointment-card-editing';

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
    () => updateAppointment(day.date, index, readAppointment(card)),
    'Appointment saved',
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

function fillAppointmentBody(body, appointment) {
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

  return title;
}

function appointmentActions(day, appointment, index, title) {
  const actions = document.createElement('div');
  actions.className = 'appointment-actions';
  actions.appendChild(createIconButton(`Delete ${title}`, createTrashIcon(), 'schedule-icon-action schedule-icon-delete', () => {
    closeEditors();
    deletingAppointment = { date: day.date, index };
    onScheduleChange();
  }));
  actions.appendChild(createIconButton(`Edit ${title}`, createEditIcon(), 'schedule-icon-action schedule-icon-edit', () => {
    closeEditors();
    editing = { date: day.date, index };
    onScheduleChange();
  }));
  return actions;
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
    );
  }

  if (editing?.date === day.date && editing.index === index) {
    return appointmentEditor(day, appointment, index);
  }

  const item = document.createElement('div');
  item.className = 'appointment-card';
  if (appointment.highlighted) item.classList.add('is-highlighted');

  const body = document.createElement('div');
  body.className = 'appointment-card-body';
  const title = fillAppointmentBody(body, appointment);
  item.appendChild(body);
  item.appendChild(appointmentActions(day, appointment, index, title));
  return item;
}

function appointmentWindow(appointment) {
  const start = timeToMinutes(appointment.start);
  if (start == null) return null;
  const parsedEnd = timeToMinutes(appointment.end);
  const end = parsedEnd != null && parsedEnd > start ? parsedEnd : Math.min(DAY_MINUTES, start + DEFAULT_DURATION_MINUTES);
  return { start, end };
}

function layoutTimedAppointments(appointments) {
  const items = appointments
    .map((appointment, index) => {
      const window = appointmentWindow(appointment);
      return window ? { appointment, index, ...window, column: 0, columns: 1 } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.start - b.start || a.end - b.end || a.index - b.index);

  let cluster = [];
  let clusterEnd = -1;

  const flushCluster = () => {
    if (!cluster.length) return;
    const columnEnds = [];
    cluster.forEach((item) => {
      let column = columnEnds.findIndex((end) => end <= item.start);
      if (column < 0) {
        column = columnEnds.length;
        columnEnds.push(item.end);
      } else {
        columnEnds[column] = item.end;
      }
      item.column = column;
    });
    cluster.forEach((item) => {
      item.columns = columnEnds.length;
    });
    cluster = [];
    clusterEnd = -1;
  };

  items.forEach((item) => {
    if (cluster.length && item.start >= clusterEnd) flushCluster();
    cluster.push(item);
    clusterEnd = Math.max(clusterEnd, item.end);
  });
  flushCluster();
  return items;
}

function minutesNow(now = new Date()) {
  return now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
}

function updateNowLine(root = dayViewEl) {
  const line = root?.querySelector('.now-line');
  if (!line) return;
  const top = (minutesNow() / DAY_MINUTES) * (24 * HOUR_HEIGHT);
  line.style.top = `${top}px`;
}

function scrollDayView(day, appointments) {
  if (!dayViewEl || lastScrolledDate === selectedDate) return;
  lastScrolledDate = selectedDate;
  const timed = appointments
    .map((appointment) => appointmentWindow(appointment))
    .filter(Boolean)
    .sort((a, b) => a.start - b.start);
  let minutes = 7 * 60;
  if (selectedDate === todayIsoDate()) minutes = Math.max(0, minutesNow() - 60);
  else if (timed[0]) minutes = Math.max(0, timed[0].start - 30);
  dayViewEl.scrollTop = (minutes / 60) * HOUR_HEIGHT;
}

function renderDayNav() {
  const weekdayEl = document.getElementById('day-weekday');
  const dateEl = document.getElementById('day-date');
  const prev = document.getElementById('day-prev');
  const today = todayIsoDate();
  const weekday = weekdayFromDate(selectedDate);
  const label = formatDayLabel({ date: selectedDate, weekday });
  if (weekdayEl) weekdayEl.textContent = weekday;
  if (dateEl) dateEl.textContent = label.replace(` - ${weekday}`, '');
  if (prev) prev.disabled = !currentShowPast && selectedDate <= today;
}

function renderHourGrid(day) {
  const grid = document.createElement('div');
  grid.className = 'hour-grid';
  grid.style.height = `${24 * HOUR_HEIGHT}px`;

  const hours = document.createElement('div');
  hours.className = 'hour-labels';
  for (let hour = 0; hour < 24; hour += 1) {
    const label = document.createElement('div');
    label.className = 'hour-label';
    label.style.height = `${HOUR_HEIGHT}px`;
    label.textContent = `${String(hour).padStart(2, '0')}:00`;
    hours.appendChild(label);
  }

  const canvas = document.createElement('div');
  canvas.className = 'hour-canvas';
  for (let hour = 0; hour < 24; hour += 1) {
    const row = document.createElement('div');
    row.className = 'hour-row';
    row.style.height = `${HOUR_HEIGHT}px`;
    canvas.appendChild(row);
  }

  layoutTimedAppointments(day.appointments).forEach((item) => {
    const event = appointmentCard(day, item.appointment, item.index);
    event.classList.add('hour-event');
    const duration = Math.max(item.end - item.start, MIN_EVENT_MINUTES);
    event.style.top = `${(item.start / 60) * HOUR_HEIGHT}px`;
    event.style.height = `${(duration / 60) * HOUR_HEIGHT}px`;
    event.style.left = `calc(${(item.column / item.columns) * 100}% + 2px)`;
    event.style.width = `calc(${100 / item.columns}% - 4px)`;
    canvas.appendChild(event);
  });

  if (selectedDate === todayIsoDate()) {
    const line = document.createElement('div');
    line.className = 'now-line';
    line.setAttribute('aria-hidden', 'true');
    canvas.appendChild(line);
  }

  grid.appendChild(hours);
  grid.appendChild(canvas);
  return grid;
}

function pruneUiState(day) {
  if (editing) {
    if (!day || editing.date !== day.date || editing.index < 0 || editing.index >= day.appointments.length) {
      editing = null;
    }
  }
  if (deletingAppointment) {
    if (!day || deletingAppointment.date !== day.date || deletingAppointment.index < 0 || deletingAppointment.index >= day.appointments.length) {
      deletingAppointment = null;
    }
  }
}

function clampSelectedDate(showPast) {
  const today = todayIsoDate();
  if (!selectedDate) selectedDate = today;
  if (!showPast && isPastDate(selectedDate, today)) selectedDate = today;
}

export function getSelectedScheduleDay() {
  return selectedDate;
}

export function selectScheduleDay(date) {
  const iso = String(date || '').trim();
  if (!iso) return;
  selectedDate = iso;
  lastScrolledDate = '';
}

export function renderSchedule(viewEl, days, { showPast = false } = {}) {
  dayViewEl = viewEl;
  currentDays = Array.isArray(days) ? days : [];
  currentShowPast = Boolean(showPast);
  clampSelectedDate(currentShowPast);
  renderDayNav();

  const day = currentDays.find((entry) => entry.date === selectedDate) || {
    date: selectedDate,
    weekday: weekdayFromDate(selectedDate),
    appointments: [],
  };
  pruneUiState(day);
  viewEl.innerHTML = '';

  if (editing?.date === day.date || deletingAppointment?.date === day.date) {
    const index = editing?.index ?? deletingAppointment.index;
    viewEl.appendChild(appointmentCard(day, day.appointments[index], index));
    return;
  }

  const untimed = day.appointments
    .map((appointment, index) => ({ appointment, index }))
    .filter(({ appointment }) => timeToMinutes(appointment.start) == null);
  if (untimed.length) {
    const list = document.createElement('div');
    list.className = 'untimed-list';
    untimed.forEach(({ appointment, index }) => {
      list.appendChild(appointmentCard(day, appointment, index));
    });
    viewEl.appendChild(list);
  }

  viewEl.appendChild(renderHourGrid(day));
  updateNowLine(viewEl);
  scrollDayView(day, day.appointments);
}

function shiftSelectedDay(delta) {
  const next = shiftIsoDate(selectedDate, delta);
  if (!next) return;
  if (!currentShowPast && isPastDate(next)) return;
  selectedDate = next;
  lastScrolledDate = '';
  closeEditors();
  onScheduleChange();
}

export function initScheduleSection({ onChange } = {}) {
  if (onChange) onScheduleChange = onChange;
  const toggle = document.getElementById('schedule-toggle');
  const panel = document.getElementById('schedule-panel');
  if (toggle && panel) {
    if (!toggle.querySelector('.tree-arrow')) toggle.appendChild(createTreeArrow());
    bindDisclosure(toggle, panel);
  }

  document.getElementById('day-prev')?.addEventListener('click', () => shiftSelectedDay(-1));
  document.getElementById('day-next')?.addEventListener('click', () => shiftSelectedDay(1));

  if (!nowTimer) {
    nowTimer = setInterval(() => updateNowLine(), NOW_TICK_MS);
  }
}

export function resetScheduleUi() {
  closeEditors();
  selectedDate = todayIsoDate();
  lastScrolledDate = '';
}
