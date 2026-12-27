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
      <button type="button" id="schedule-add-day" class="schedule-icon-action schedule-icon-add" aria-label="Add day"></button>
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

    expect(document.getElementById('schedule-add-day')).toBeTruthy();
    expect(list.querySelector('.tree-label').textContent).toBe('23. Dec 2026 - Wednesday');
    expect(list.querySelector('.tree-count').textContent).toBe('1');
    expect(list.querySelector('.day-row .schedule-icon-add')).toBeTruthy();
    expect(list.querySelector('.day-row .schedule-icon-delete')).toBeTruthy();
    expect([...list.querySelectorAll('.day-row .schedule-icon-action')].map((button) => button.className)).toEqual([
      'schedule-icon-action schedule-icon-add',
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

  it('should add a custom appointment from the day plus button', async () => {
    const list = mount([
      makeDay({
        appointments: [makeAppointment({ start: '09:00', end: '10:00', title: 'Visite' })],
      }),
    ]);

    list.querySelector('.day-row .schedule-icon-add').click();
    const editor = list.querySelector('.appointment-card-editing');
    expect(editor).toBeTruthy();
    expect(editor.querySelector('[data-field="title"]').value).toBe('');

    editor.querySelector('[data-field="start"]').value = '08:15';
    editor.querySelector('[data-field="end"]').value = '08:45';
    editor.querySelector('[data-field="title"]').value = 'Eigener Termin';
    editor.querySelector('[data-field="note"]').value = 'Selbst eingetragen';
    list.querySelector('.tree-link-bar-save').click();

    await vi.waitFor(() => {
      expect(getDays()[0].appointments.map((appointment) => appointment.title)).toEqual(['Eigener Termin', 'Visite']);
      expect(list.textContent).toContain('Eigener Termin');
      expect(list.querySelector('.appointment-card-editing')).toBeNull();
      expect(list.querySelector('.tree-count').textContent).toBe('2');
    });
  });

  it('should add a custom day from the timetable plus button', async () => {
    const list = mount([
      makeDay({ date: '2026-12-23' }),
    ]);

    document.getElementById('schedule-add-day').click();
    const editor = list.querySelector('.day-card-editing');
    expect(editor).toBeTruthy();
    expect(editor.querySelector('[data-field="date"]').value).toBe('');

    const date = editor.querySelector('[data-field="date"]');
    date.value = '2026-12-24';
    date.dispatchEvent(new Event('input'));
    expect(editor.querySelector('[data-field="weekday"]').value).toBe('Thursday');
    list.querySelector('.tree-link-bar-save').click();

    await vi.waitFor(() => {
      expect(getDays().map((day) => day.date)).toEqual(['2026-12-23', '2026-12-24']);
      expect(list.textContent).toContain('24. Dec 2026 - Thursday');
      expect(list.querySelector('.day-card-editing')).toBeNull();
      expect(list.querySelectorAll('.day-card')).toHaveLength(2);
    });
  });
});
