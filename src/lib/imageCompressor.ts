export interface CompressedReceipt {
  dataUrl: string;
  fileName: string;
  sizeBytes: number;
  width: number;
  height: number;
}

export async function compressReceiptImage(
  file: File,
  maxDimension = 1280,
  quality = 0.72
): Promise<CompressedReceipt> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  let targetW = img.naturalWidth || img.width;
  let targetH = img.naturalHeight || img.height;

  if (targetW > maxDimension || targetH > maxDimension) {
    const ratio = Math.min(maxDimension / targetW, maxDimension / targetH);
    targetW = Math.max(1, Math.round(targetW * ratio));
    targetH = Math.max(1, Math.round(targetH * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Peramban tidak mendukung kompresi gambar kanvas.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const compressedUrl = canvas.toDataURL('image/jpeg', quality);
  const base64Body = compressedUrl.split(',')[1] || '';
  const sizeBytes = Math.round((base64Body.length * 3) / 4);
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'bukti_transfer';

  return {
    dataUrl: compressedUrl,
    fileName: `${baseName}.jpg`,
    sizeBytes,
    width: targetW,
    height: targetH
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar bukti transfer.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Format gambar tidak valid atau rusak.'));
    img.src = src;
  });
}
