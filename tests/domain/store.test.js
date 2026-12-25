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

const { initStore, persistStore, saveConfirmedDays, getDays, normalizeStore } = await import('../../src/domain/store.js');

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

  it('should load the persisted schedule', async () => {
    persistStore({ days: [makeDay()] });
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ days: [makeDay({ date: '2026-12-26', weekday: 'Samstag' })] }));
    await initStore();
    expect(getDays()[0].date).toBe('2026-12-26');
  });
});
