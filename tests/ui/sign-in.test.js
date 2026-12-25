import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sessionState = { session: null };
const configState = { configured: true };

vi.mock('../../src/data/supabase/config.js', () => ({
  isSupabaseConfigured: () => configState.configured,
  getSupabaseUrl: () => 'https://proj.supabase.co',
  getSupabaseAnonKey: () => 'anon',
}));

vi.mock('../../src/auth/session.js', () => ({
  getSession: () => sessionState.session,
}));

vi.mock('../../src/auth/google.js', () => ({
  startGoogleSignIn: vi.fn(),
}));

import { applyAuthView, needsSignIn } from '../../src/ui/sign-in.js';

function mount() {
  document.body.className = 'is-booting';
  document.body.innerHTML = `
    <section id="sign-in-page" hidden>
      <p id="sign-in-hint"></p>
      <button id="google-sign-in-button"></button>
    </section>
    <div id="app-shell"></div>
  `;
}

describe('sign-in gate', () => {
  beforeEach(() => {
    sessionState.session = null;
    configState.configured = true;
    mount();
  });

  afterEach(() => {
    document.body.innerHTML = '';
    document.body.className = '';
  });

  it('should show the sign-in panel when configured and signed out', () => {
    expect(needsSignIn()).toBe(true);
    applyAuthView();
    expect(document.body.classList.contains('is-signed-out')).toBe(true);
    expect(document.body.classList.contains('is-booting')).toBe(false);
    expect(document.getElementById('sign-in-page').hidden).toBe(false);
    expect(document.getElementById('app-shell').hidden).toBe(true);
  });

  it('should show the app when a session exists', () => {
    sessionState.session = { access_token: 'token' };
    expect(needsSignIn()).toBe(false);
    applyAuthView();
    expect(document.body.classList.contains('is-signed-out')).toBe(false);
    expect(document.getElementById('sign-in-page').hidden).toBe(true);
    expect(document.getElementById('app-shell').hidden).toBe(false);
  });

  it('should keep the gate closed when Supabase is missing', () => {
    configState.configured = false;
    expect(needsSignIn()).toBe(true);
    applyAuthView();
    expect(document.getElementById('google-sign-in-button').disabled).toBe(true);
  });
});
