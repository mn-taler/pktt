import { describe, expect, it } from 'vitest';
import { mergeDays, normalizeDay, visibleDays } from '../../src/domain/days.js';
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

  it('should keep custom appointments when a matching day is uploaded again', () => {
    const existing = [
      makeDay({
        date: '2026-12-23',
        appointments: [
          makeAppointment({ title: 'Alt' }),
          makeAppointment({ start: '15:00', end: '15:30', title: 'Eigener Termin', custom: true }),
        ],
      }),
    ];
    const incoming = [
      makeDay({ date: '2026-12-23', appointments: [makeAppointment({ title: 'Neu' })] }),
    ];

    const result = mergeDays(existing, incoming);
    expect(result.days[0].appointments.map((appointment) => appointment.title)).toEqual(['Neu', 'Eigener Termin']);
    expect(result.days[0].appointments.map((appointment) => appointment.custom)).toEqual([false, true]);
  });

  it('should keep a custom day that is missing from the upload', () => {
    const existing = [
      makeDay({ date: '2026-12-23' }),
      makeDay({
        date: '2026-12-24',
        weekday: 'Donnerstag',
        custom: true,
        appointments: [makeAppointment({ title: 'Selbst angelegt', custom: true })],
      }),
    ];
    const incoming = [
      makeDay({ date: '2026-12-23', appointments: [makeAppointment({ title: 'Neu' })] }),
    ];

    const result = mergeDays(existing, incoming);
    expect(result.days.map((day) => day.date)).toEqual(['2026-12-23', '2026-12-24']);
    expect(result.days[1].custom).toBe(true);
    expect(result.days[1].appointments[0].title).toBe('Selbst angelegt');
  });

  it('should merge recognized appointments into a custom day with the same date', () => {
    const existing = [
      makeDay({
        date: '2026-12-23',
        custom: true,
        appointments: [makeAppointment({ start: '18:00', end: '18:30', title: 'Eigener Termin', custom: true })],
      }),
    ];
    const incoming = [
      makeDay({ date: '2026-12-23', appointments: [makeAppointment({ title: 'Visite' })] }),
    ];

    const result = mergeDays(existing, incoming);
    expect(result.replaced).toEqual(['2026-12-23']);
    expect(result.days[0].custom).toBe(true);
    expect(result.days[0].appointments.map((appointment) => appointment.title)).toEqual(['Visite', 'Eigener Termin']);
  });
});

describe('visibleDays', () => {
  it('should hide past days unless showPast is enabled', () => {
    const days = [
      makeDay({ date: '2026-12-28' }),
      makeDay({ date: '2026-12-29' }),
      makeDay({ date: '2026-12-30' }),
    ];

    expect(visibleDays(days, { today: '2026-12-29' }).map((day) => day.date)).toEqual([
      '2026-12-29',
      '2026-12-30',
    ]);
    expect(visibleDays(days, { showPast: true, today: '2026-12-29' }).map((day) => day.date)).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
    ]);
  });
});
