import { extractScheduleFromImage } from '../data/extract.js';
import { prepareImage } from '../ocr/prepare-image.js';
import { openComposeSheet, setComposeBusy } from './compose.js';

let previewUrl = '';

function showPreview(url) {
  const preview = document.getElementById('upload-preview');
  if (!preview) return;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = url || '';
  if (!previewUrl) {
    preview.hidden = true;
    preview.removeAttribute('src');
    return;
  }
  preview.src = previewUrl;
  preview.hidden = false;
}

export function clearUploadPreview() {
  showPreview('');
}

async function handleFile(file, { setStatus, onExtracted }) {
  if (!file) return;
  openComposeSheet();
  setComposeBusy(true);
  setStatus('upload', 'Preparing photo …', 'info');
  try {
    const prepared = await prepareImage(file);
    showPreview(prepared.previewUrl);
    setStatus('upload', 'Reading timetable …', 'info');
    const days = await extractScheduleFromImage(prepared);
    setStatus('upload', 'Please review the recognized appointments.', 'success');
    onExtracted?.(days);
  } catch (error) {
    setStatus('upload', error.message || 'The photo could not be processed', 'error');
  } finally {
    setComposeBusy(false);
  }
}

export function initUploadSection({ setStatus, onExtracted }) {
  const photoFile = document.getElementById('photo-file');
  const cameraFile = document.getElementById('camera-file');

  document.getElementById('pick-photo-button')?.addEventListener('click', () => photoFile?.click());
  document.getElementById('take-photo-button')?.addEventListener('click', () => cameraFile?.click());

  const onChange = (input) => {
    const file = input.files?.[0];
    input.value = '';
    handleFile(file, { setStatus, onExtracted });
  };

  photoFile?.addEventListener('change', () => onChange(photoFile));
  cameraFile?.addEventListener('change', () => onChange(cameraFile));
}
