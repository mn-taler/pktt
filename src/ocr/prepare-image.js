import { JPEG_QUALITY, MAX_IMAGE_BYTES, MAX_IMAGE_EDGE } from '../config.js';

const HEIC_BRANDS = new Set(['heic', 'heix', 'heif', 'mif1', 'msf1', 'heim', 'heis']);

function bytesFromBuffer(buffer) {
  return buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
}

export function sniffImageKind(buffer) {
  const bytes = bytesFromBuffer(buffer);
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png';
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) return 'webp';
  if (bytes.length >= 12) {
    const tag = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
    if (tag === 'ftyp' && HEIC_BRANDS.has(brand)) return 'heic';
  }
  return '';
}

export function isHeicFile(file, buffer) {
  const name = String(file?.name || '').toLowerCase();
  const type = String(file?.type || '').toLowerCase();
  if (type.includes('heic') || type.includes('heif') || name.endsWith('.heic') || name.endsWith('.heif')) {
    return true;
  }
  return buffer ? sniffImageKind(buffer) === 'heic' : false;
}

function canvasToJpegBlob(canvas) {
  return new Promise((resolve, reject) => {
    if (canvas.convertToBlob) {
      canvas.convertToBlob({ type: 'image/jpeg', quality: JPEG_QUALITY }).then(resolve, reject);
      return;
    }
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Das Foto konnte nicht umgewandelt werden'));
    }, 'image/jpeg', JPEG_QUALITY);
  });
}

async function decodeBitmap(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      /* fall through to Image element */
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('decode'));
      el.src = url;
    });
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawScaled(source) {
  const width = source.width || source.naturalWidth;
  const height = source.height || source.naturalHeight;
  if (!width || !height) throw new Error('Das Foto hat keine gültige Größe');
  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Das Foto konnte nicht vorbereitet werden');
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  if (typeof source.close === 'function') source.close();
  return canvas;
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Das Foto konnte nicht gelesen werden'));
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

export async function prepareImage(file) {
  if (!file) throw new Error('Kein Foto ausgewählt');
  if (file.size > MAX_IMAGE_BYTES) throw new Error('Das Foto ist zu groß');

  const buffer = await file.arrayBuffer();
  const kind = sniffImageKind(buffer);
  const heic = isHeicFile(file, buffer);
  if (!kind && !heic && !String(file.type || '').startsWith('image/')) {
    throw new Error('Bitte ein Foto im Format JPEG, PNG oder HEIC wählen');
  }

  let source;
  try {
    source = await decodeBitmap(file);
  } catch {
    if (heic) {
      throw new Error('HEIC-Fotos können in diesem Browser nicht gelesen werden. Bitte als JPEG speichern oder auf dem iPhone hochladen.');
    }
    throw new Error('Das Foto konnte nicht gelesen werden');
  }

  const canvas = drawScaled(source);
  const blob = await canvasToJpegBlob(canvas);
  const previewUrl = URL.createObjectURL(blob);
  const imageBase64 = await blobToBase64(blob);
  return {
    blob,
    previewUrl,
    imageBase64,
    mimeType: 'image/jpeg',
    width: canvas.width,
    height: canvas.height,
  };
}
