import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeAppointment, makeDay } from '../helpers.js';

vi.mock('../../src/data/supabase/config.js', () => ({
  isSupabaseConfigured: () => false,
  getSupabaseUrl: () => '',
  getSupabaseAnonKey: () => '',
}));

vi.mock('../../src/auth/session.js', () => ({
  getSession: () => null,
}));

const { persistStore, getDays } = await import('../../src/domain/store.js');
const { todayIsoDate } = await import('../../src/domain/dates.js');
const {
  initScheduleSection,
  renderSchedule,
  resetScheduleUi,
  selectScheduleDay,
} = await import('../../src/ui/schedule.js');

function mount(days, { showPast = true } = {}) {
  document.body.innerHTML = `
    <button type="button" id="schedule-toggle" aria-expanded="true" aria-controls="schedule-panel"></button>
    <div id="schedule-panel">
      <p id="schedule-status" hidden></p>
      <button type="button" id="day-prev"></button>
      <p id="day-weekday"></p>
      <p id="day-date"></p>
      <button type="button" id="day-next"></button>
      <div id="day-view"></div>
    </div>
  `;
  persistStore({ days });
  const view = document.getElementById('day-view');
  const refresh = () => renderSchedule(view, getDays(), { showPast });
  initScheduleSection({ onChange: refresh });
  refresh();
  return view;
}

describe('renderSchedule', () => {
  afterEach(() => {
    resetScheduleUi();
    document.body.innerHTML = '';
  });

  it('should start on today and render appointments in the hour grid', () => {
    const today = todayIsoDate();
    const view = mount([
      makeDay({
        date: today,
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

    expect(document.getElementById('day-weekday').textContent).toBeTruthy();
    expect(view.querySelector('.hour-grid')).toBeTruthy();
    expect(view.querySelector('.now-line')).toBeTruthy();
    expect(view.querySelector('.hour-event .appointment-title').textContent).toBe('Aufnahmeuntersuchung');
    expect(Number.parseFloat(view.querySelector('.hour-event').style.height)).toBeGreaterThanOrEqual(96);
    expect(view.textContent).toContain('13:00–14:00');
    expect(view.querySelector('.appointment-person').textContent).toBe('Hr. Yashar');
    expect(view.querySelector('.appointment-room').textContent).toBe('085');
    expect(view.querySelector('.appointment-location').textContent).toBe('Arztzimmer EG');
    expect(view.querySelector('.appointment-note').textContent).toBe('Bitte nüchtern');
    expect([...view.querySelectorAll('.appointment-actions .schedule-icon-action')].map((button) => button.className)).toEqual([
      'schedule-icon-action schedule-icon-delete',
      'schedule-icon-action schedule-icon-edit',
    ]);
  });

  it('should navigate across empty calendar days', () => {
    const view = mount([
      makeDay({ date: '2026-12-23' }),
    ]);
    selectScheduleDay('2026-12-23');
    renderSchedule(view, getDays(), { showPast: true });

    expect(document.getElementById('day-date').textContent).toContain('23. Dec 2026');
    document.getElementById('day-next').click();
    expect(document.getElementById('day-date').textContent).toContain('24. Dec 2026');
    expect(view.querySelector('.hour-event')).toBeNull();
    expect(view.querySelector('.now-line')).toBeNull();
  });

  it('should edit and delete a single appointment', async () => {
    const view = mount([
      makeDay({
        date: '2026-12-23',
        appointments: [
          makeAppointment({ title: 'Essenszeit' }),
          makeAppointment({ start: '09:00', end: '10:00', title: 'Visite' }),
        ],
      }),
    ]);
    selectScheduleDay('2026-12-23');
    renderSchedule(view, getDays(), { showPast: true });

    view.querySelector('.appointment-actions .schedule-icon-edit').click();
    const title = view.querySelector('[data-field="title"]');
    expect(title.value).toBe('Essenszeit');
    title.value = 'Frühstück';
    view.querySelector('.tree-link-bar-save').click();
    await vi.waitFor(() => {
      expect(getDays()[0].appointments.map((appointment) => appointment.title)).toEqual(['Frühstück', 'Visite']);
      expect(view.textContent).toContain('Frühstück');
      expect(view.querySelector('.appointment-card-editing')).toBeNull();
    });

    view.querySelector('.appointment-actions .schedule-icon-delete').click();
    expect(view.querySelector('.appointment-card-confirm').textContent).toContain('Frühstück');
    view.querySelector('.tree-link-bar-delete').click();
    await vi.waitFor(() => {
      expect(getDays()[0].appointments.map((appointment) => appointment.title)).toEqual(['Visite']);
      expect(view.textContent).not.toContain('Frühstück');
    });
  });

  it('should remove the day after its last appointment is deleted', async () => {
    const view = mount([
      makeDay({
        date: '2026-12-23',
        appointments: [makeAppointment({ title: 'Visite' })],
      }),
    ]);
    selectScheduleDay('2026-12-23');
    renderSchedule(view, getDays(), { showPast: true });

    view.querySelector('.appointment-actions .schedule-icon-delete').click();
    view.querySelector('.tree-link-bar-delete').click();
    await vi.waitFor(() => {
      expect(getDays()).toEqual([]);
      expect(view.querySelector('.hour-event')).toBeNull();
      expect(document.getElementById('day-date').textContent).toContain('23. Dec 2026');
    });
  });
});
