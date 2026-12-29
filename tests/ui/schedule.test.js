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
const { initScheduleSection, renderSchedule, resetScheduleUi } = await import('../../src/ui/schedule.js');

function mount(days) {
  document.body.innerHTML = `
    <button type="button" id="schedule-toggle" aria-expanded="true" aria-controls="schedule-panel"></button>
    <div id="schedule-panel">
      <p id="schedule-status" hidden></p>
      <ul id="day-list"></ul>
    </div>
  `;
  persistStore({ days });
  const list = document.getElementById('day-list');
  const refresh = () => renderSchedule(list, getDays());
  initScheduleSection({ onChange: refresh });
  refresh();
  return list;
}

describe('renderSchedule', () => {
  afterEach(() => {
    resetScheduleUi();
    document.body.innerHTML = '';
  });

  it('should render day labels and times', () => {
    const list = mount([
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

    expect(list.querySelector('.tree-label').textContent).toBe('23. Dec 2026 - Wednesday');
    expect(list.querySelector('.tree-count').textContent).toBe('1');
    expect(list.querySelector('.day-row .schedule-icon-add')).toBeNull();
    expect(list.querySelector('.day-row .schedule-icon-delete')).toBeTruthy();
    expect([...list.querySelectorAll('.day-row .schedule-icon-action')].map((button) => button.className)).toEqual([
      'schedule-icon-action schedule-icon-delete',
    ]);
    expect(list.textContent).toContain('13:00–14:00');
    expect(list.querySelector('.appointment-person').textContent).toBe('Hr. Yashar');
    expect(list.querySelector('.appointment-room').textContent).toBe('085');
    expect(list.querySelector('.appointment-location').textContent).toBe('Arztzimmer EG');
    expect(list.querySelector('.appointment-note').textContent).toBe('Bitte nüchtern');
    expect([...list.querySelectorAll('.appointment-actions .schedule-icon-action')].map((button) => button.className)).toEqual([
      'schedule-icon-action schedule-icon-delete',
      'schedule-icon-action schedule-icon-edit',
    ]);
  });

  it('should confirm before deleting a day', async () => {
    const list = mount([
      makeDay({ date: '2026-12-23' }),
      makeDay({ date: '2026-12-24', weekday: 'Donnerstag' }),
    ]);

    list.querySelector('.day-row .schedule-icon-delete').click();
    expect(list.querySelector('.day-card-confirm').textContent).toContain('23. Dec 2026 - Wednesday');
    list.querySelector('.tree-link-bar-cancel').click();
    expect(list.querySelector('.day-card-confirm')).toBeNull();
    expect(getDays()).toHaveLength(2);

    list.querySelector('.day-row .schedule-icon-delete').click();
    list.querySelector('.tree-link-bar-delete').click();
    await vi.waitFor(() => {
      expect(getDays().map((day) => day.date)).toEqual(['2026-12-24']);
      expect(list.querySelectorAll('.day-card')).toHaveLength(1);
    });
  });

  it('should edit and delete a single appointment', async () => {
    const list = mount([
      makeDay({
        appointments: [
          makeAppointment({ title: 'Essenszeit' }),
          makeAppointment({ start: '09:00', end: '10:00', title: 'Visite' }),
        ],
      }),
    ]);

    list.querySelector('.appointment-actions .schedule-icon-edit').click();
    const title = list.querySelector('[data-field="title"]');
    expect(title.value).toBe('Essenszeit');
    title.value = 'Frühstück';
    list.querySelector('.tree-link-bar-save').click();
    await vi.waitFor(() => {
      expect(getDays()[0].appointments.map((appointment) => appointment.title)).toEqual(['Frühstück', 'Visite']);
      expect(list.textContent).toContain('Frühstück');
      expect(list.querySelector('.appointment-card-editing')).toBeNull();
    });

    list.querySelector('.appointment-actions .schedule-icon-delete').click();
    expect(list.querySelector('.appointment-card-confirm').textContent).toContain('Frühstück');
    list.querySelector('.tree-link-bar-delete').click();
    await vi.waitFor(() => {
      expect(getDays()[0].appointments.map((appointment) => appointment.title)).toEqual(['Visite']);
      expect(list.textContent).not.toContain('Frühstück');
    });
  });
});
