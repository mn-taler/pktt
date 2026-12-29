import { describe, expect, it } from 'vitest';
import { appointmentMeta, normalizeAppointment } from '../../src/domain/appointments.js';

describe('normalizeAppointment', () => {
  it('should normalize times and trim text fields', () => {
    expect(normalizeAppointment({
      start: '7:20',
      end: '8:00',
      title: '  Essenszeit ',
      person: 'Guten Appetit!',
      highlighted: 'true',
    })).toMatchObject({
      start: '07:20',
      end: '08:00',
      title: 'Essenszeit',
      highlighted: true,
      custom: false,
    });
  });

  it('should parse a combined time range', () => {
    expect(normalizeAppointment({ time: '13:00–14:00', title: 'Aufnahme' })).toMatchObject({
      start: '13:00',
      end: '14:00',
    });
  });

  it('should drop empty rows', () => {
    expect(normalizeAppointment({ title: '  ', start: '' })).toBeNull();
  });
});

describe('appointmentMeta', () => {
  it('should join person, room and location', () => {
    expect(appointmentMeta({
      person: 'Hr. Yashar',
      room: '085',
      location: 'Arztzimmer EG',
    })).toBe('Hr. Yashar · 085 · Arztzimmer EG');
  });
});
