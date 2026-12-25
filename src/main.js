import { initSession } from './auth/session.js';
import { getDays, initStore, saveConfirmedDays } from './domain/store.js';
import { applyAuthView, initSignIn, needsSignIn } from './ui/sign-in.js';
import { initSettings } from './ui/settings.js';
import { restoreScheduleInfo, setStatus } from './ui/status.js';
import { initScheduleSection, renderSchedule } from './ui/schedule.js';
import { getReviewDays, hideReview, initReviewSection, showReview } from './ui/review.js';
import { clearUploadPreview, initUploadSection } from './ui/upload.js';

async function boot() {
  const dayList = document.getElementById('day-list');
  let appReady = false;

  const refreshAll = () => {
    const days = getDays();
    renderSchedule(dayList, days);
    restoreScheduleInfo(days);
  };

  const startApp = async () => {
    if (!appReady) {
      try {
        await initStore();
      } catch (error) {
        setStatus('settings', error.message || 'Tagesplan konnte nicht geladen werden', 'error');
      }

      initScheduleSection({ onChange: refreshAll });
      initUploadSection({
        setStatus,
        onExtracted: (days) => {
          showReview(days);
          document.getElementById('review-section')?.scrollIntoView({ block: 'nearest' });
        },
      });
      initReviewSection({
        onSave: async () => {
          const days = getReviewDays();
          if (days.length === 0) {
            setStatus('review', 'Keine gültigen Tage zum Speichern', 'error');
            return;
          }
          try {
            const result = await saveConfirmedDays(days);
            hideReview();
            clearUploadPreview();
            refreshAll();
            const replaced = result.replaced.length;
            const added = result.added.length;
            if (replaced && added) {
              setStatus('schedule', `${added} neu, ${replaced} aktualisiert`, 'success');
            } else if (replaced) {
              setStatus('schedule', replaced === 1 ? '1 Tag aktualisiert' : `${replaced} Tage aktualisiert`, 'success');
            } else {
              setStatus('schedule', added === 1 ? '1 Tag gespeichert' : `${added} Tage gespeichert`, 'success');
            }
          } catch (error) {
            setStatus('review', error.message || 'Speichern fehlgeschlagen', 'error');
          }
        },
        onDiscard: () => {
          hideReview();
          clearUploadPreview();
          setStatus('upload', 'Erkennung verworfen', 'info');
        },
      });
      appReady = true;
    }
    refreshAll();
  };

  try {
    await initSession();
  } catch (error) {
    setStatus('settings', error.message || 'Anmeldung fehlgeschlagen', 'error');
  }

  initSignIn({ setStatus });
  initSettings({
    setStatus,
    onSignedOut: () => {
      hideReview();
      applyAuthView();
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
