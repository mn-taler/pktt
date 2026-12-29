import { DARK_MODE_KEY } from '../config.js';
import { startGoogleSignIn } from '../auth/google.js';
import { getSession, signOut } from '../auth/session.js';
import { isSupabaseConfigured } from '../data/supabase/config.js';
import { applyDarkMode, resolveDarkMode, resolveShowPastAppointments, saveDarkMode, saveShowPastAppointments } from '../data/preferences.js';
import { readStoredValue } from '../data/storage.js';
import { clearLocalStore } from '../domain/store.js';

function refreshAuthItems() {
  const signIn = document.getElementById('sign-in-google');
  const signOutButton = document.getElementById('sign-out');
  const session = isSupabaseConfigured() ? getSession() : null;
  if (signIn) signIn.hidden = !isSupabaseConfigured() || Boolean(session);
  if (!signOutButton) return;
  signOutButton.hidden = !session;
  const email = session?.user?.email;
  signOutButton.textContent = email ? `Sign out (${email})` : 'Sign out';
}

export function initSettings({ setStatus, onSignedOut, onShowPastChange } = {}) {
  const darkModeCheckbox = document.getElementById('dark-mode');
  const showPastCheckbox = document.getElementById('show-past-appointments');
  const settingsButton = document.getElementById('settings-button');
  const settingsMenu = document.getElementById('settings-menu');
  const darkModeToggle = darkModeCheckbox.closest('.settings-toggle');
  const showPastToggle = showPastCheckbox?.closest('.settings-toggle');
  const signIn = document.getElementById('sign-in-google');
  const signOutButton = document.getElementById('sign-out');

  const setSettingsMenuOpen = (open) => {
    settingsMenu.hidden = !open;
    settingsButton.setAttribute('aria-expanded', String(open));
  };

  const applyResolvedDarkMode = () => {
    const enabled = resolveDarkMode();
    applyDarkMode(enabled);
    darkModeCheckbox.checked = enabled;
    if (darkModeToggle) darkModeToggle.setAttribute('aria-checked', String(enabled));
  };

  applyResolvedDarkMode();
  if (showPastCheckbox) {
    const enabled = resolveShowPastAppointments();
    showPastCheckbox.checked = enabled;
    if (showPastToggle) showPastToggle.setAttribute('aria-checked', String(enabled));
  }
  refreshAuthItems();

  signIn?.addEventListener('click', async (e) => {
    e.preventDefault();
    setSettingsMenuOpen(false);
    try {
      await startGoogleSignIn();
    } catch (error) {
      setStatus('settings', error.message || 'Sign-in could not be started', 'error');
    }
  });

  signOutButton?.addEventListener('click', async (e) => {
    e.preventDefault();
    setSettingsMenuOpen(false);
    await signOut();
    clearLocalStore();
    refreshAuthItems();
    onSignedOut?.();
  });

  darkModeCheckbox.addEventListener('change', () => {
    const enabled = darkModeCheckbox.checked;
    saveDarkMode(enabled);
    applyDarkMode(enabled);
    if (darkModeToggle) darkModeToggle.setAttribute('aria-checked', String(enabled));
  });

  showPastCheckbox?.addEventListener('change', () => {
    const enabled = showPastCheckbox.checked;
    saveShowPastAppointments(enabled);
    if (showPastToggle) showPastToggle.setAttribute('aria-checked', String(enabled));
    onShowPastChange?.(enabled);
  });

  settingsButton.addEventListener('click', (e) => {
    e.stopPropagation();
    setSettingsMenuOpen(settingsMenu.hidden);
  });

  document.addEventListener('click', (e) => {
    if (settingsMenu.hidden) return;
    if (settingsMenu.contains(e.target) || settingsButton.contains(e.target)) return;
    setSettingsMenuOpen(false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !settingsMenu.hidden) {
      setSettingsMenuOpen(false);
      settingsButton.focus();
    }
  });

  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (readStoredValue(DARK_MODE_KEY) == null) {
        applyResolvedDarkMode();
      }
    });
  }
}
