import { describe, expect, it, vi } from 'vitest';
import { applyDarkMode, resolveDarkMode, resolveShowPastAppointments, saveShowPastAppointments } from '../../src/data/preferences.js';

describe('dark mode', () => {
  it('should use the stored value before the system preference', () => {
    localStorage.setItem('pktt.darkMode', 'false');
    expect(resolveDarkMode()).toBe(false);
    localStorage.setItem('pktt.darkMode', 'true');
    expect(resolveDarkMode()).toBe(true);
  });

  it('should fall back to the system preference', () => {
    vi.stubGlobal('matchMedia', (query) => ({
      matches: query.includes('light'),
      addEventListener() {},
    }));
    expect(resolveDarkMode()).toBe(false);
    vi.unstubAllGlobals();
  });

  it('should toggle the document class and theme-color', () => {
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    document.head.appendChild(meta);
    applyDarkMode(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(meta.content).toBe('#1a2c22');
    applyDarkMode(false);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(meta.content).toBe('#e4f6e9');
  });
});

describe('show past appointments', () => {
  it('should default to hidden and persist the toggle', () => {
    expect(resolveShowPastAppointments()).toBe(false);
    saveShowPastAppointments(true);
    expect(resolveShowPastAppointments()).toBe(true);
    saveShowPastAppointments(false);
    expect(resolveShowPastAppointments()).toBe(false);
  });
});
