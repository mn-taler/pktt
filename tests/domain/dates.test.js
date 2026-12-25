import { describe, expect, it } from 'vitest';
import { formatDayLabel, normalizeWeekday, parseDate, weekdayFromDate } from '../../src/domain/dates.js';

describe('parseDate', () => {
  it('should accept ISO and German dates', () => {
    expect(parseDate('2026-12-23')).toBe('2026-12-23');
    expect(parseDate('23.12.2026')).toBe('2026-12-23');
    expect(parseDate('3.1.2026')).toBe('2026-01-03');
  });

  it('should read the date from a day header', () => {
    expect(parseDate('Mittwoch, den 23.12.2026')).toBe('2026-12-23');
  });

  it('should reject invalid dates', () => {
    expect(parseDate('32.12.2026')).toBe('');
    expect(parseDate('')).toBe('');
  });
});

describe('weekday helpers', () => {
  it('should derive the German weekday from an ISO date', () => {
    expect(weekdayFromDate('2026-12-23')).toBe('Mittwoch');
    expect(weekdayFromDate('2026-12-27')).toBe('Sonntag');
  });

  it('should normalize weekday names and fall back to the date', () => {
    expect(normalizeWeekday('donnerstag', '2026-12-24')).toBe('Donnerstag');
    expect(normalizeWeekday('', '2026-12-25')).toBe('Freitag');
  });

  it('should format the printed day label', () => {
    expect(formatDayLabel({ date: '2026-12-23', weekday: 'Mittwoch' }))
      .toBe('23.12.2026 - Mittwoch');
  });
});
