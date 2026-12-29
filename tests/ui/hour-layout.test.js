import { describe, expect, it } from 'vitest';
import { makeAppointment } from '../helpers.js';
import { HOUR_HEIGHT, MIN_EVENT_HEIGHT, buildDayLayout } from '../../src/ui/hour-layout.js';

describe('buildDayLayout', () => {
  it('should keep empty hours at the base height', () => {
    const layout = buildDayLayout([]);
    expect(layout.hourHeight(7)).toBe(HOUR_HEIGHT);
    expect(layout.height).toBe(24 * HOUR_HEIGHT);
  });

  it('should give short appointments a readable minimum height and push later times down', () => {
    const layout = buildDayLayout([
      makeAppointment({ start: '08:00', end: '08:10', title: 'Kurz' }),
      makeAppointment({ start: '08:10', end: '09:10', title: 'Danach' }),
    ]);

    const shortEvent = layout.items.find((item) => item.appointment.title === 'Kurz');
    const nextEvent = layout.items.find((item) => item.appointment.title === 'Danach');

    expect(shortEvent.height).toBe(MIN_EVENT_HEIGHT);
    expect(nextEvent.top).toBeGreaterThanOrEqual(shortEvent.top + shortEvent.height);
    expect(layout.hourHeight(8)).toBeGreaterThan(HOUR_HEIGHT);
    expect(layout.mapMinutes(8 * 60 + 10)).toBeGreaterThanOrEqual(shortEvent.top + shortEvent.height);
  });

  it('should keep long appointments proportional to their duration', () => {
    const layout = buildDayLayout([
      makeAppointment({ start: '10:00', end: '13:00', title: 'Lang' }),
    ]);
    const event = layout.items[0];
    expect(event.height).toBe(3 * HOUR_HEIGHT);
    expect(layout.height).toBe(24 * HOUR_HEIGHT);
  });
});
