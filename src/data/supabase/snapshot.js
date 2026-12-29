import { serializeDay } from '../../domain/days.js';
import { supabaseRest, supabaseRestAll, supabaseRpc } from './client.js';

export async function loadSnapshot() {
  const [days, appointments] = await Promise.all([
    supabaseRestAll('/days?select=id,date,weekday,custom&order=date.asc,id.asc'),
    supabaseRestAll('/appointments?select=day_id,position,start_time,end_time,title,person,room,location,note,highlighted,custom&order=position.asc,id.asc'),
  ]);

  const appointmentsByDay = new Map();
  for (const row of appointments || []) {
    const list = appointmentsByDay.get(row.day_id) || [];
    list.push({
      start: row.start_time || '',
      end: row.end_time || '',
      title: row.title || '',
      person: row.person || '',
      room: row.room || '',
      location: row.location || '',
      note: row.note || '',
      highlighted: Boolean(row.highlighted),
      custom: Boolean(row.custom),
    });
    appointmentsByDay.set(row.day_id, list);
  }

  return {
    days: (days || []).map((day) => ({
      date: day.date,
      weekday: day.weekday || '',
      custom: Boolean(day.custom),
      appointments: appointmentsByDay.get(day.id) || [],
    })),
  };
}

export async function upsertDays(days) {
  const payload = {
    days: (days || []).map(serializeDay).filter(Boolean),
  };
  await supabaseRpc('upsert_days', { payload });
}

export async function deleteRemoteDay(date) {
  const iso = String(date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error('Invalid date');
  await supabaseRest(`/days?date=eq.${encodeURIComponent(iso)}`, { method: 'DELETE' });
}
