/**
 * Utilitas untuk kompresi dan manajemen foto transaksi
 */

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const MAX_DIMENSION = 1280; // pixels
const TARGET_SIZE = 200 * 1024; // ~200 KB
const INITIAL_QUALITY = 0.8;
const MIN_QUALITY = 0.5;
const QUALITY_STEP = 0.05;

export interface CompressionResult {
  blob: Blob;
  originalSize: number;
  compressedSize: number;
  compressionRatio: number;
}

/**
 * Validasi apakah file adalah gambar yang valid
 */
export function isValidImageFile(file: File): boolean {
  // Cek tipe MIME
  if (!file.type.startsWith('image/')) {
    return false;
  }
  
  // Cek ukuran file
  if (file.size > MAX_FILE_SIZE) {
    return false;
  }
  
  return true;
}

/**
 * Hitung dimensi baru dengan mempertahankan aspect ratio
 */
export function calculateNewDimensions(
  width: number,
  height: number,
  maxDimension: number
): { width: number; height: number } {
  if (width <= maxDimension && height <= maxDimension) {
    return { width, height };
  }
  
  if (width > height) {
    return {
      width: maxDimension,
      height: Math.round((height / width) * maxDimension)
    };
  } else {
    return {
      width: Math.round((width / height) * maxDimension),
      height: maxDimension
    };
  }
}

/**
 * Kompresi gambar dengan Canvas API
 * @param file File gambar asli
 * @returns CompressionResult dengan Blob hasil kompresi
 */
export async function compressImage(file: File): Promise<CompressionResult> {
  // Validasi file
  if (!isValidImageFile(file)) {
    if (file.size > MAX_FILE_SIZE) {
      throw new Error(`File terlalu besar. Maksimal ${MAX_FILE_SIZE / (1024 * 1024)} MB`);
    }
    throw new Error('File bukan gambar yang valid');
  }
  
  const originalSize = file.size;
  
  // Buat ImageBitmap dari file
  const imageBitmap = await createImageBitmap(file);
  const { width: originalWidth, height: originalHeight } = imageBitmap;
  
  // Hitung dimensi baru
  const { width, height } = calculateNewDimensions(
    originalWidth,
    originalHeight,
    MAX_DIMENSION
  );
  
  // Buat canvas dan resize
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tidak bisa membuat canvas context');
  }
  
  // Gambar dengan smoothing untuk kualitas lebih baik
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(imageBitmap, 0, 0, width, height);
  
  // Tutup imageBitmap untuk free memory
  imageBitmap.close();
  
  // Kompresi bertahap sampai ukuran <= TARGET_SIZE
  let quality = INITIAL_QUALITY;
  let blob = await canvasToBlob(canvas, quality);
  
  // Jika sudah cukup kecil, langsung return
  if (blob.size <= TARGET_SIZE) {
    return {
      blob,
      originalSize,
      compressedSize: blob.size,
      compressionRatio: (1 - blob.size / originalSize) * 100
    };
  }
  
  // Turunkan kualitas bertahap sampai ukuran sesuai
  while (blob.size > TARGET_SIZE && quality > MIN_QUALITY) {
    quality -= QUALITY_STEP;
    blob = await canvasToBlob(canvas, quality);
  }
  
  return {
    blob,
    originalSize,
    compressedSize: blob.size,
    compressionRatio: (1 - blob.size / originalSize) * 100
  };
}

/**
 * Konversi canvas ke Blob dengan kualitas tertentu
 */
function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Gagal mengkonversi canvas ke blob'));
        }
      },
      'image/jpeg',
      quality
    );
  });
}

/**
 * Buat URL preview dari Blob
 */
export function createPreviewURL(blob: Blob): string {
  return URL.createObjectURL(blob);
}

/**
 * Revoke URL preview untuk free memory
 */
export function revokePreviewURL(url: string): void {
  URL.revokeObjectURL(url);
}

/**
 * Format ukuran file ke string yang mudah dibaca
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  } else if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  } else {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}

/**
 * Cek quota penyimpanan dan return warning jika > 80%
 */
export async function checkStorageQuota(): Promise<{
  usage: number;
  quota: number;
  percentage: number;
  shouldWarn: boolean;
}> {
  if (!navigator.storage || !navigator.storage.estimate) {
    return {
      usage: 0,
      quota: 0,
      percentage: 0,
      shouldWarn: false
    };
  }
  
  const estimate = await navigator.storage.estimate();
  const usage = estimate.usage || 0;
  const quota = estimate.quota || 0;
  const percentage = quota > 0 ? (usage / quota) * 100 : 0;
  
  return {
    usage,
    quota,
    percentage,
    shouldWarn: percentage > 80
  };
}

/**
 * Alias untuk checkStorageQuota (backward compatibility)
 */
export const getStorageInfo = checkStorageQuota;
