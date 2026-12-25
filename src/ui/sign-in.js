import { startGoogleSignIn } from '../auth/google.js';
import { getSession } from '../auth/session.js';
import { isSupabaseConfigured } from '../data/supabase/config.js';

export function needsSignIn() {
  return !isSupabaseConfigured() || !getSession();
}

export function applyAuthView() {
  const gate = needsSignIn();
  document.body.classList.toggle('is-signed-out', gate);
  const signInPage = document.getElementById('sign-in-page');
  const appShell = document.getElementById('app-shell');
  if (signInPage) signInPage.hidden = !gate;
  if (appShell) appShell.hidden = gate;
  document.body.classList.remove('is-booting');

  const hint = document.getElementById('sign-in-hint');
  const button = document.getElementById('google-sign-in-button');
  if (!isSupabaseConfigured()) {
    if (hint) hint.textContent = 'Supabase is not configured yet. Add the URL and anon key in src/config.public.js.';
    if (button) button.disabled = true;
  } else {
    if (hint) hint.textContent = 'Sign in with Google to keep your timetables in your account and see them again on any device.';
    if (button) button.disabled = false;
  }
}

export function initSignIn({ setStatus }) {
  applyAuthView();
  const googleButton = document.getElementById('google-sign-in-button');
  googleButton?.addEventListener('click', async () => {
    try {
      await startGoogleSignIn();
    } catch (error) {
      setStatus('settings', error.message || 'Sign-in could not be started', 'error');
    }
  });
}
