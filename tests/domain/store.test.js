import { describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY } from '../../src/config.js';
import { makeAppointment, makeDay } from '../helpers.js';

vi.mock('../../src/data/supabase/config.js', () => ({
  isSupabaseConfigured: () => false,
  getSupabaseUrl: () => '',
  getSupabaseAnonKey: () => '',
}));

vi.mock('../../src/auth/session.js', () => ({
  getSession: () => null,
}));

const {
  initStore,
  persistStore,
  saveConfirmedDays,
  getDays,
  normalizeStore,
  deleteDay,
  deleteAppointment,
  updateAppointment,
  addAppointment,
  addDay,
} = await import('../../src/domain/store.js');

describe('normalizeStore', () => {
  it('should keep unique days sorted by date', () => {
    const store = normalizeStore({
      days: [
        makeDay({ date: '2026-12-25', weekday: 'Freitag' }),
        makeDay({ date: '23.12.2026' }),
        makeDay({ date: '2026-12-23', appointments: [makeAppointment({ title: 'Später' })] }),
      ],
    });
    expect(store.days.map((day) => day.date)).toEqual(['2026-12-23', '2026-12-25']);
    expect(store.days[0].appointments[0].title).toBe('Später');
  });
});

describe('saveConfirmedDays', () => {
  it('should overwrite matching dates in local storage', async () => {
    persistStore({
      days: [
        makeDay({ date: '2026-12-23', appointments: [makeAppointment({ title: 'Alt' })] }),
        makeDay({ date: '2026-12-24', weekday: 'Donnerstag' }),
      ],
    });

    const result = await saveConfirmedDays([
      makeDay({ date: '2026-12-23', appointments: [makeAppointment({ title: 'Neu' })] }),
    ]);

    expect(result.replaced).toEqual(['2026-12-23']);
    expect(getDays()).toHaveLength(2);
    expect(getDays()[0].appointments[0].title).toBe('Neu');
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)).days).toHaveLength(2);
  });

  it('should keep custom appointments when confirmed days replace a date', async () => {
    persistStore({
      days: [makeDay({
        date: '2026-12-23',
        appointments: [
          makeAppointment({ title: 'Alt' }),
          makeAppointment({ start: '16:00', end: '16:20', title: 'Eigener Termin', custom: true }),
        ],
      })],
    });

    await saveConfirmedDays([
      makeDay({ date: '2026-12-23', appointments: [makeAppointment({ title: 'Neu' })] }),
    ]);

    expect(getDays()[0].appointments.map((appointment) => appointment.title)).toEqual(['Neu', 'Eigener Termin']);
    expect(getDays()[0].appointments[1].custom).toBe(true);
  });

  it('should load the persisted schedule', async () => {
    persistStore({ days: [makeDay()] });
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ days: [makeDay({ date: '2026-12-26', weekday: 'Samstag' })] }));
    await initStore();
    expect(getDays()[0].date).toBe('2026-12-26');
  });
});

describe('schedule mutations', () => {
  it('should delete a stored day', async () => {
    persistStore({
      days: [
        makeDay({ date: '2026-12-23' }),
        makeDay({ date: '2026-12-24', weekday: 'Donnerstag' }),
      ],
    });

    await deleteDay('2026-12-23');
    expect(getDays().map((day) => day.date)).toEqual(['2026-12-24']);
  });

  it('should delete one appointment and keep the day', async () => {
    persistStore({
      days: [makeDay({
        appointments: [
          makeAppointment({ title: 'Erst' }),
          makeAppointment({ start: '09:00', end: '10:00', title: 'Zweit' }),
        ],
      })],
    });

    await deleteAppointment('2026-12-23', 0);
    expect(getDays()[0].appointments.map((appointment) => appointment.title)).toEqual(['Zweit']);
  });

  it('should delete the day after its last appointment is removed', async () => {
    persistStore({
      days: [makeDay({
        appointments: [makeAppointment({ title: 'Einzig' })],
      })],
    });

    await deleteAppointment('2026-12-23', 0);
    expect(getDays()).toEqual([]);
  });

  it('should update one appointment', async () => {
    persistStore({
      days: [makeDay({ appointments: [makeAppointment({ title: 'Alt' })] })],
    });

    await updateAppointment('2026-12-23', 0, makeAppointment({ title: 'Neu', note: 'Bitte nüchtern' }));
    expect(getDays()[0].appointments[0].title).toBe('Neu');
    expect(getDays()[0].appointments[0].note).toBe('Bitte nüchtern');
  });

  it('should add a custom appointment and keep the day sorted by time', async () => {
    persistStore({
      days: [makeDay({
        appointments: [makeAppointment({ start: '09:00', end: '10:00', title: 'Visite' })],
      })],
    });

    await addAppointment('2026-12-23', makeAppointment({
      start: '08:00',
      end: '08:30',
      title: 'Eigener Termin',
      note: 'Selbst eingetragen',
    }));

    expect(getDays()[0].appointments.map((appointment) => appointment.title)).toEqual(['Eigener Termin', 'Visite']);
    expect(getDays()[0].appointments[0].note).toBe('Selbst eingetragen');
    expect(getDays()[0].appointments[0].custom).toBe(true);
  });

  it('should create a missing day when adding a custom appointment', async () => {
    persistStore({
      days: [makeDay({ date: '2026-12-23' })],
    });

    await addAppointment('2026-12-24', makeAppointment({
      start: '08:00',
      end: '08:30',
      title: 'Eigener Termin',
    }));

    expect(getDays().map((day) => day.date)).toEqual(['2026-12-23', '2026-12-24']);
    expect(getDays()[1].custom).toBe(true);
    expect(getDays()[1].weekday).toBe('Thursday');
    expect(getDays()[1].appointments[0].title).toBe('Eigener Termin');
    expect(getDays()[1].appointments[0].custom).toBe(true);
  });

  it('should reject a custom appointment without a valid date', async () => {
    persistStore({ days: [makeDay({ date: '2026-12-23' })] });
    await expect(addAppointment('', makeAppointment({ title: 'Eigener Termin' }))).rejects.toThrow('Please enter a valid date');
    expect(getDays()).toHaveLength(1);
  });

  it('should add a custom day and keep the timetable sorted by date', async () => {
    persistStore({
      days: [makeDay({ date: '2026-12-23' })],
    });

    await addDay({ date: '2026-12-21', weekday: 'Montag' });

    expect(getDays().map((day) => day.date)).toEqual(['2026-12-21', '2026-12-23']);
    expect(getDays()[0].weekday).toBe('Monday');
    expect(getDays()[0].custom).toBe(true);
    expect(getDays()[0].appointments).toEqual([]);
  });

  it('should reject a custom day without a valid date or with an existing date', async () => {
    persistStore({
      days: [makeDay({ date: '2026-12-23' })],
    });

    await expect(addDay({ date: '' })).rejects.toThrow('Please enter a valid date');
    await expect(addDay({ date: '2026-12-23' })).rejects.toThrow('This day already exists');
    expect(getDays()).toHaveLength(1);
  });
});
