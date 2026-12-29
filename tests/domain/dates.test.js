import { describe, expect, it } from 'vitest';
import { formatDayLabel, isPastDate, normalizeWeekday, parseDate, shiftIsoDate, todayIsoDate, weekdayFromDate } from '../../src/domain/dates.js';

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
  it('should derive the English weekday from an ISO date', () => {
    expect(weekdayFromDate('2026-12-23')).toBe('Wednesday');
    expect(weekdayFromDate('2026-12-27')).toBe('Sunday');
  });

  it('should normalize German and English weekday names and fall back to the date', () => {
    expect(normalizeWeekday('donnerstag', '2026-12-24')).toBe('Thursday');
    expect(normalizeWeekday('wednesday', '2026-12-23')).toBe('Wednesday');
    expect(normalizeWeekday('', '2026-12-25')).toBe('Friday');
  });

  it('should format the printed day label', () => {
    expect(formatDayLabel({ date: '2026-12-23', weekday: 'Mittwoch' }))
      .toBe('23. Dec 2026 - Wednesday');
    expect(formatDayLabel({ date: '2026-01-03', weekday: 'Saturday' }))
      .toBe('3. Jan 2026 - Saturday');
  });

  it('should treat dates before today as past', () => {
    expect(todayIsoDate(new Date(2026, 11, 29))).toBe('2026-12-29');
    expect(isPastDate('2026-12-28', '2026-12-29')).toBe(true);
    expect(isPastDate('2026-12-29', '2026-12-29')).toBe(false);
    expect(isPastDate('2026-12-30', '2026-12-29')).toBe(false);
    expect(shiftIsoDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftIsoDate('2026-12-29', -1)).toBe('2026-12-28');
  });
});
