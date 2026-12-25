import { extractScheduleFromImage } from '../data/extract.js';
import { prepareImage } from '../ocr/prepare-image.js';
import { bindDisclosure, createTreeArrow } from './dom.js';

let previewUrl = '';

function setBusy(busy) {
  const pick = document.getElementById('pick-photo-button');
  const camera = document.getElementById('take-photo-button');
  if (pick) pick.disabled = busy;
  if (camera) camera.disabled = busy;
}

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
  setBusy(true);
  setStatus('upload', 'Foto wird vorbereitet …', 'info');
  try {
    const prepared = await prepareImage(file);
    showPreview(prepared.previewUrl);
    setStatus('upload', 'Tagesplan wird erkannt …', 'info');
    const days = await extractScheduleFromImage(prepared);
    setStatus('upload', 'Bitte die erkannten Termine prüfen.', 'success');
    onExtracted?.(days);
  } catch (error) {
    setStatus('upload', error.message || 'Das Foto konnte nicht ausgewertet werden', 'error');
  } finally {
    setBusy(false);
  }
}

export function initUploadSection({ setStatus, onExtracted }) {
  const toggle = document.getElementById('upload-toggle');
  const panel = document.getElementById('upload-panel');
  if (toggle && panel) {
    if (!toggle.querySelector('.tree-arrow')) toggle.appendChild(createTreeArrow());
    bindDisclosure(toggle, panel);
  }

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
