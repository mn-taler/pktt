import { describe, expect, it } from 'vitest';
import { renderSchedule } from '../../src/ui/schedule.js';
import { makeAppointment, makeDay } from '../helpers.js';

describe('renderSchedule', () => {
  it('should render day labels and times', () => {
    const list = document.createElement('ul');
    renderSchedule(list, [
      makeDay({
        appointments: [
          makeAppointment({
            start: '13:00',
            end: '14:00',
            title: 'Aufnahmeuntersuchung',
            person: 'Hr. Yashar',
            room: '085',
            location: 'Arztzimmer EG',
            note: 'Bitte nüchtern',
          }),
        ],
      }),
    ]);

    expect(list.textContent).toContain('23.12.2026 - Mittwoch');
    expect(list.textContent).toContain('13:00–14:00');
    expect(list.querySelector('.appointment-person').textContent).toBe('Hr. Yashar');
    expect(list.querySelector('.appointment-room').textContent).toBe('085');
    expect(list.querySelector('.appointment-location').textContent).toBe('Arztzimmer EG');
    expect(list.querySelector('.appointment-note').textContent).toBe('Bitte nüchtern');
  });
});
