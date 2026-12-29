import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeDay } from '../helpers.js';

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
const { closeComposeSheet, initComposeSection } = await import('../../src/ui/compose.js');

function mount(days = []) {
  document.body.innerHTML = `
    <p id="schedule-status" hidden></p>
    <button type="button" id="compose-fab" aria-expanded="false" aria-controls="compose-sheet"></button>
    <div id="compose-sheet" hidden>
      <button type="button" id="compose-backdrop"></button>
      <button type="button" id="compose-close"></button>
      <p id="upload-status" hidden></p>
      <div id="compose-actions">
        <button type="button" id="pick-photo-button"></button>
        <button type="button" id="take-photo-button"></button>
        <button type="button" id="custom-appointment-button">Custom appointment</button>
      </div>
      <div id="custom-appointment-form" hidden>
        <input type="date" data-field="date" />
        <input data-field="start" />
        <input data-field="end" />
        <input data-field="title" />
        <input data-field="person" />
        <input data-field="room" />
        <input data-field="location" />
        <textarea data-field="note"></textarea>
        <button type="button" id="custom-appointment-cancel"></button>
        <button type="button" id="custom-appointment-save"></button>
      </div>
    </div>
  `;
  persistStore({ days });
  const saved = [];
  initComposeSection({
    onChange: (date) => saved.push(date),
  });
  return saved;
}

describe('compose sheet', () => {
  afterEach(() => {
    closeComposeSheet();
    document.body.innerHTML = '';
    document.body.className = '';
  });

  it('should open the add actions from the plus button', () => {
    mount();
    expect(document.getElementById('compose-sheet').hidden).toBe(true);
    document.getElementById('compose-fab').click();
    expect(document.getElementById('compose-sheet').hidden).toBe(false);
    expect(document.getElementById('compose-actions').hidden).toBe(false);
    expect(document.getElementById('custom-appointment-form').hidden).toBe(true);
    expect(document.getElementById('custom-appointment-button').textContent).toBe('Custom appointment');
  });

  it('should save a custom appointment and create the missing day', async () => {
    const saved = mount([makeDay({ date: '2026-12-23' })]);
    document.getElementById('compose-fab').click();
    document.getElementById('custom-appointment-button').click();

    const form = document.getElementById('custom-appointment-form');
    expect(form.hidden).toBe(false);
    expect(form.querySelector('[data-field="date"]').value).toBe(todayIsoDate());

    form.querySelector('[data-field="date"]').value = '2026-12-24';
    form.querySelector('[data-field="start"]').value = '08:15';
    form.querySelector('[data-field="end"]').value = '08:45';
    form.querySelector('[data-field="title"]').value = 'Eigener Termin';
    document.getElementById('custom-appointment-save').click();

    await vi.waitFor(() => {
      expect(getDays().map((day) => day.date)).toEqual(['2026-12-23', '2026-12-24']);
      expect(getDays()[1].appointments[0].title).toBe('Eigener Termin');
      expect(getDays()[1].appointments[0].custom).toBe(true);
      expect(document.getElementById('compose-sheet').hidden).toBe(true);
      expect(saved).toEqual(['2026-12-24']);
    });
  });
});
