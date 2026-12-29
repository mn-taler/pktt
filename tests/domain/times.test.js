import { describe, expect, it } from 'vitest';
import { formatTimeRange, parseTime, parseTimeRange, timeToMinutes } from '../../src/domain/times.js';

describe('parseTime', () => {
  it('should pad hours and accept dotted times', () => {
    expect(parseTime('7:20')).toBe('07:20');
    expect(parseTime('07.05')).toBe('07:05');
  });

  it('should reject invalid times', () => {
    expect(parseTime('24:00')).toBe('');
    expect(parseTime('abc')).toBe('');
  });
});

describe('parseTimeRange', () => {
  it('should split printed ranges', () => {
    expect(parseTimeRange('7:20– 8:00')).toEqual({ start: '07:20', end: '08:00' });
    expect(parseTimeRange('16:00-16:30')).toEqual({ start: '16:00', end: '16:30' });
  });
});

describe('formatTimeRange', () => {
  it('should join start and end', () => {
    expect(formatTimeRange('7:20', '8:00')).toBe('07:20–08:00');
  });
});

describe('timeToMinutes', () => {
  it('should convert clock times to minutes from midnight', () => {
    expect(timeToMinutes('07:20')).toBe(440);
    expect(timeToMinutes('')).toBeNull();
  });
});
