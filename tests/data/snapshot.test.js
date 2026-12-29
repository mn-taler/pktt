import { describe, expect, it, vi } from 'vitest';

vi.mock('../../src/data/supabase/client.js', () => ({
  supabaseRestAll: vi.fn(async (path) => {
    if (path.startsWith('/days')) {
      return [{ id: 'day-1', date: '2026-12-23', weekday: 'Mittwoch', custom: false }];
    }
    return [{
      day_id: 'day-1',
      position: 0,
      start_time: '07:20',
      end_time: '08:00',
      title: 'Essenszeit',
      person: 'Guten Appetit!',
      room: '',
      location: '',
      note: '',
      highlighted: false,
      custom: false,
    }];
  }),
  supabaseRpc: vi.fn(async () => null),
  supabaseRest: vi.fn(async () => null),
}));

const { loadSnapshot, upsertDays, deleteRemoteDay } = await import('../../src/data/supabase/snapshot.js');
const { supabaseRpc, supabaseRest } = await import('../../src/data/supabase/client.js');

describe('snapshot', () => {
  it('should join days with their appointments', async () => {
    const snapshot = await loadSnapshot();
    expect(snapshot.days).toHaveLength(1);
    expect(snapshot.days[0].appointments[0].title).toBe('Essenszeit');
    expect(snapshot.days[0].appointments[0].start).toBe('07:20');
  });

  it('should post an upsert_days payload', async () => {
    await upsertDays([{
      date: '2026-12-23',
      weekday: 'Mittwoch',
      appointments: [{ start: '7:20', end: '8:00', title: 'Essenszeit' }],
    }]);
    expect(supabaseRpc).toHaveBeenCalledWith('upsert_days', {
      payload: {
        days: [{
          date: '2026-12-23',
          weekday: 'Wednesday',
          custom: false,
          appointments: [{
            start: '07:20',
            end: '08:00',
            title: 'Essenszeit',
            person: '',
            room: '',
            location: '',
            note: '',
            highlighted: false,
            custom: false,
          }],
        }],
      },
    });
  });

  it('should delete a remote day by date', async () => {
    await deleteRemoteDay('2026-12-23');
    expect(supabaseRest).toHaveBeenCalledWith('/days?date=eq.2026-12-23', { method: 'DELETE' });
  });
});
