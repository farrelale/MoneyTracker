import { db, Transaction, Pocket, Category, Budget, Setting } from '../db/schema';

interface BackupData {
  app: string;
  backupVersion: number;
  schemaVersion: number;
  createdAt: string;
  data: {
    transactions: Transaction[];
    pockets: Pocket[];
    categories: Category[];
    budgets: Budget[];
    settings: Setting[];
    photos: Array<{
      id: number;
      base64: string;
      createdAt: number;
    }>;
  };
}

interface ValidationResult {
  valid: boolean;
  error?: string;
}

const CURRENT_BACKUP_VERSION = 1;
const CURRENT_SCHEMA_VERSION = 1;
const MAX_BACKUP_SIZE = 100 * 1024 * 1024; // 100 MB

/**
 * Create a backup of all data
 */
/** Setting yang tidak boleh ikut backup dan tidak boleh ditimpa saat restore. */
export const SECRET_SETTING_KEYS = ['pinHash', 'pinSalt', 'aiGeminiApiKey', 'aiCustomApiKey'];

/** Buang setting rahasia (PIN, kunci AI) dari daftar setting. */
export function filterSettingsForBackup<T extends { key: string }>(settings: T[]): T[] {
  return settings.filter(s => !SECRET_SETTING_KEYS.includes(s.key));
}

export async function createBackup(): Promise<void> {
  try {
    // Collect all data
    const transactions = await db.transactions.toArray();
    const pockets = await db.pockets.toArray();
    const categories = await db.categories.toArray();
    const budgets = await db.budgets.toArray();
    
    // Get settings but exclude PIN hash/salt and AI keys for security
    const allSettings = await db.settings.toArray();
    const settings = filterSettingsForBackup(allSettings);
    
    // Convert photos to base64
    const photos = await db.photos.toArray();
    const photosData = await Promise.all(
      photos.map(async (photo) => ({
        id: photo.id!,
        base64: await blobToBase64(photo.blob),
        createdAt: photo.createdAt
      }))
    );

    const backup: BackupData = {
      app: 'MoniKu',
      backupVersion: CURRENT_BACKUP_VERSION,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: new Date().toISOString(),
      data: {
        transactions,
        pockets,
        categories,
        budgets,
        settings,
        photos: photosData
      }
    };

    // Convert to JSON
    const json = JSON.stringify(backup, null, 2);
    const blob = new Blob([json], { type: 'application/json' });

    // Download file
    const filename = `MoniKu_backup_${formatDateForFilename(new Date())}.json`;
    downloadBlob(blob, filename);
  } catch (error) {
    console.error('Backup creation failed:', error);
    throw error;
  }
}

/**
 * Validate backup file structure
 */
export function validateBackupFile(data: any): ValidationResult {
  // Check if it's a valid JSON object
  if (!data || typeof data !== 'object') {
    return { valid: false, error: 'File backup tidak valid' };
  }

  // Check app identifier
  if (data.app !== 'MoniKu') {
    return { valid: false, error: 'File bukan backup MoniKu' };
  }

  // Check backup version
  if (data.backupVersion > CURRENT_BACKUP_VERSION) {
    return { 
      valid: false, 
      error: 'File backup dari versi yang lebih baru. Update aplikasi terlebih dahulu.' 
    };
  }

  // Check schema version
  if (data.schemaVersion > CURRENT_SCHEMA_VERSION) {
    return { 
      valid: false, 
      error: 'File backup dari versi yang lebih baru. Update aplikasi terlebih dahulu.' 
    };
  }

  // Check data structure
  if (!data.data || typeof data.data !== 'object') {
    return { valid: false, error: 'Struktur data backup tidak valid' };
  }

  // Check required arrays
  const requiredArrays = ['transactions', 'pockets', 'categories', 'budgets', 'settings', 'photos'];
  for (const arr of requiredArrays) {
    if (!Array.isArray(data.data[arr])) {
      return { valid: false, error: `Data ${arr} tidak valid` };
    }
  }

  // Check reasonable size (not corrupted)
  const jsonSize = JSON.stringify(data).length;
  if (jsonSize > MAX_BACKUP_SIZE) {
    return { valid: false, error: 'File backup terlalu besar (mungkin rusak)' };
  }

  return { valid: true };
}

/**
 * Restore data from backup file
 */
export async function restoreFromBackup(backup: BackupData): Promise<void> {
  try {
    // Perform restore by clearing and adding in sequence
    // Using a single transaction for all tables to ensure atomicity
    await db.transaction('rw', [db.transactions, db.pockets, db.categories, db.budgets, db.settings, db.photos], async () => {
      // Simpan setting rahasia (PIN, kunci AI) sebelum dihapus
      const secretSettings = (await db.settings.bulkGet(SECRET_SETTING_KEYS))
        .filter((s): s is NonNullable<typeof s> => !!s);
      
      // Clear existing data
      await Promise.all([
        db.transactions.clear(),
        db.pockets.clear(),
        db.categories.clear(),
        db.budgets.clear(),
        db.settings.clear(),
        db.photos.clear()
      ]);

      // Restore data
      await Promise.all([
        db.transactions.bulkAdd(backup.data.transactions),
        db.pockets.bulkAdd(backup.data.pockets),
        db.categories.bulkAdd(backup.data.categories),
        db.budgets.bulkAdd(backup.data.budgets),
        // Setting rahasia dari file backup diabaikan
        db.settings.bulkAdd(filterSettingsForBackup(backup.data.settings))
      ]);

      // Kembalikan setting rahasia yang ada sebelum restore
      if (secretSettings.length > 0) {
        await db.settings.bulkPut(secretSettings);
      }

      // Restore photos (convert base64 back to Blob)
      for (const photoData of backup.data.photos) {
        const blob = await base64ToBlob(photoData.base64);
        await db.photos.add({
          id: photoData.id,
          blob,
          createdAt: photoData.createdAt
        });
      }
    });
  } catch (error) {
    console.error('Restore failed:', error);
    throw error;
  }
}

/**
 * Convert Blob to base64 data URL
 */
async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Convert base64 data URL to Blob
 */
async function base64ToBlob(base64: string): Promise<Blob> {
  // Parse data URL: data:mime/type;base64,<data>
  const [header, data] = base64.split(',');
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  
  // Decode base64 to binary
  const binaryString = atob(data);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  
  return new Blob([bytes], { type: mime });
}

/**
 * Format date for filename: YYYY-MM-DD
 */
function formatDateForFilename(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Download blob as file
 */
function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  setTimeout(() => URL.revokeObjectURL(url), 100);
}
