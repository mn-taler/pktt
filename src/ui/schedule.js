import { formatDayLabel } from '../domain/dates.js';
import { formatTimeRange } from '../domain/times.js';
import { bindDisclosure, createTreeArrow } from './dom.js';

const expandedDays = new Set();

function appointmentCard(appointment) {
  const item = document.createElement('li');
  item.className = 'appointment-card';

  const time = document.createElement('div');
  time.className = 'appointment-time';
  time.textContent = formatTimeRange(appointment.start, appointment.end);
  item.appendChild(time);

  const title = document.createElement('div');
  title.className = 'appointment-title';
  title.textContent = appointment.title || 'Termin';
  item.appendChild(title);

  const metaParts = [
    ['person', appointment.person],
    ['room', appointment.room],
    ['location', appointment.location],
  ].filter(([, value]) => String(value || '').trim());
  if (metaParts.length > 0) {
    const metaEl = document.createElement('div');
    metaEl.className = 'appointment-meta';
    metaParts.forEach(([kind, value], index) => {
      if (index > 0) {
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
    item.appendChild(metaEl);
  }

  if (appointment.note) {
    const note = document.createElement('div');
    note.className = 'appointment-note';
    note.textContent = appointment.note;
    item.appendChild(note);
  }

  return item;
}

export function renderSchedule(listEl, days) {
  listEl.innerHTML = '';
  for (const day of days) {
    const card = document.createElement('li');
    card.className = 'day-card';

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
    day.appointments.forEach((appointment) => panel.appendChild(appointmentCard(appointment)));

    toggle.addEventListener('click', () => {
      const nextOpen = panel.hidden;
      panel.hidden = !nextOpen;
      toggle.setAttribute('aria-expanded', String(nextOpen));
      if (nextOpen) expandedDays.add(day.date);
      else expandedDays.delete(day.date);
    });

    card.appendChild(toggle);
    card.appendChild(panel);
    listEl.appendChild(card);
  }
}

export function initScheduleSection() {
  const toggle = document.getElementById('schedule-toggle');
  const panel = document.getElementById('schedule-panel');
  if (!toggle || !panel) return;
  if (!toggle.querySelector('.tree-arrow')) toggle.appendChild(createTreeArrow());
  bindDisclosure(toggle, panel);
}
