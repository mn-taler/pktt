import { timeToMinutes } from '../domain/times.js';

export const HOUR_HEIGHT = 56;
export const DAY_MINUTES = 24 * 60;
export const DEFAULT_DURATION_MINUTES = 30;
export const MIN_EVENT_HEIGHT = 96;

const PX_PER_MINUTE = HOUR_HEIGHT / 60;

export function appointmentWindow(appointment) {
  const start = timeToMinutes(appointment.start);
  if (start == null) return null;
  const parsedEnd = timeToMinutes(appointment.end);
  const end = parsedEnd != null && parsedEnd > start ? parsedEnd : Math.min(DAY_MINUTES, start + DEFAULT_DURATION_MINUTES);
  return { start, end };
}

export function layoutTimedAppointments(appointments) {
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

function linearPx(minutes) {
  return minutes * PX_PER_MINUTE;
}

export function buildDayLayout(appointments) {
  const items = layoutTimedAppointments(appointments);
  const inserts = [];

  const extraBefore = (minutes, inclusive) => inserts.reduce((sum, insert) => {
    if (inclusive ? insert.minute <= minutes : insert.minute < minutes) return sum + insert.extra;
    return sum;
  }, 0);

  const mapMinutes = (minutes) => linearPx(minutes) + extraBefore(minutes, true);

  items.forEach((item) => {
    const top = mapMinutes(item.start);
    const durationHeight = linearPx(item.end - item.start);
    const height = Math.max(durationHeight, MIN_EVENT_HEIGHT);
    const extra = top + height - mapMinutes(item.end);
    if (extra > 0.5) inserts.push({ minute: item.end, extra });
    item.height = height;
  });

  items.forEach((item) => {
    item.top = mapMinutes(item.start);
  });

  return {
    items,
    height: mapMinutes(DAY_MINUTES),
    mapMinutes,
    hourHeight(hour) {
      return mapMinutes((hour + 1) * 60) - mapMinutes(hour * 60);
    },
  };
}
