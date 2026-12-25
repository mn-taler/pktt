import { describe, expect, it } from 'vitest';
import { mergeDays, normalizeDay } from '../../src/domain/days.js';
import { makeAppointment, makeDay } from '../helpers.js';

describe('normalizeDay', () => {
  it('should parse a header date and sort appointments by time', () => {
    const day = normalizeDay({
      header: 'Mittwoch, den 23.12.2026',
      appointments: [
        makeAppointment({ start: '12:00', end: '12:35', title: 'Essenszeit' }),
        makeAppointment({ start: '7:20', end: '8:00', title: 'Essenszeit' }),
      ],
    });
    expect(day.date).toBe('2026-12-23');
    expect(day.weekday).toBe('Wednesday');
    expect(day.appointments.map((item) => item.start)).toEqual(['07:20', '12:00']);
  });

  it('should drop days without a valid date', () => {
    expect(normalizeDay({ date: 'morgen', appointments: [makeAppointment()] })).toBeNull();
  });
});

describe('mergeDays', () => {
  it('should replace days with the same date and keep the others', () => {
    const existing = [
      makeDay({ date: '2026-12-23', appointments: [makeAppointment({ title: 'Alt' })] }),
      makeDay({ date: '2026-12-24', weekday: 'Donnerstag', appointments: [makeAppointment({ title: 'Bleibt' })] }),
    ];
    const incoming = [
      makeDay({ date: '2026-12-23', appointments: [makeAppointment({ title: 'Neu' })] }),
      makeDay({ date: '2026-12-25', weekday: 'Freitag', appointments: [makeAppointment({ title: 'Zusatz' })] }),
    ];

    const result = mergeDays(existing, incoming);
    expect(result.replaced).toEqual(['2026-12-23']);
    expect(result.added).toEqual(['2026-12-25']);
    expect(result.days.map((day) => day.date)).toEqual(['2026-12-23', '2026-12-24', '2026-12-25']);
    expect(result.days[0].appointments[0].title).toBe('Neu');
    expect(result.days[1].appointments[0].title).toBe('Bleibt');
  });
});
