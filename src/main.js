import { initSession } from './auth/session.js';
import { resolveShowPastAppointments } from './data/preferences.js';
import { visibleDays } from './domain/days.js';
import { getDays, initStore, saveConfirmedDays } from './domain/store.js';
import { applyAuthView, initSignIn, needsSignIn } from './ui/sign-in.js';
import { initSettings } from './ui/settings.js';
import { restoreScheduleInfo, setStatus } from './ui/status.js';
import { closeComposeSheet, initComposeSection } from './ui/compose.js';
import { expandScheduleDay, initScheduleSection, renderSchedule } from './ui/schedule.js';
import { getReviewDays, hideReview, initReviewSection, showReview } from './ui/review.js';
import { clearUploadPreview, initUploadSection } from './ui/upload.js';

async function boot() {
  const dayList = document.getElementById('day-list');
  let appReady = false;

  const setReviewing = (reviewing) => {
    document.body.classList.toggle('is-reviewing', reviewing);
    if (reviewing) closeComposeSheet();
  };

  const refreshAll = () => {
    const days = getDays();
    renderSchedule(dayList, visibleDays(days, { showPast: resolveShowPastAppointments() }));
    restoreScheduleInfo(days);
  };

  const startApp = async () => {
    if (!appReady) {
      try {
        await initStore();
      } catch (error) {
        setStatus('settings', error.message || 'The timetable could not be loaded', 'error');
      }

      initScheduleSection({ onChange: refreshAll });
      initComposeSection({
        onChange: (date) => {
          expandScheduleDay(date);
          refreshAll();
        },
      });
      initUploadSection({
        setStatus,
        onExtracted: (days) => {
          showReview(days);
          setReviewing(!document.getElementById('review-section')?.hidden);
          document.getElementById('review-section')?.scrollIntoView({ block: 'nearest' });
        },
      });
      initReviewSection({
        onSave: async () => {
          const days = getReviewDays();
          if (days.length === 0) {
            setStatus('review', 'No valid days to save', 'error');
            return;
          }
          try {
            const result = await saveConfirmedDays(days);
            hideReview();
            setReviewing(false);
            clearUploadPreview();
            refreshAll();
            const replaced = result.replaced.length;
            const added = result.added.length;
            if (replaced && added) {
              setStatus('schedule', `${added} new, ${replaced} updated`, 'success');
            } else if (replaced) {
              setStatus('schedule', replaced === 1 ? '1 day updated' : `${replaced} days updated`, 'success');
            } else {
              setStatus('schedule', added === 1 ? '1 day saved' : `${added} days saved`, 'success');
            }
          } catch (error) {
            setStatus('review', error.message || 'Save failed', 'error');
          }
        },
        onDiscard: () => {
          hideReview();
          setReviewing(false);
          clearUploadPreview();
          setStatus('schedule', 'Recognition discarded', 'info');
        },
      });
      appReady = true;
    }
    refreshAll();
  };

  try {
    await initSession();
  } catch (error) {
    setStatus('settings', error.message || 'Sign-in failed', 'error');
  }

  initSignIn({ setStatus });
  initSettings({
    setStatus,
    onSignedOut: () => {
      hideReview();
      setReviewing(false);
      closeComposeSheet();
      applyAuthView();
    },
    onShowPastChange: () => {
      if (appReady) refreshAll();
    },
  });

  if (needsSignIn()) return;
  await startApp();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    boot();
  });
} else {
  boot();
}
