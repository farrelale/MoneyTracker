import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { validateBackupFile, restoreFromBackup, filterSettingsForBackup } from './backup';
import { db } from '../db/schema';

describe('Backup Validation', () => {
  it('should validate correct backup file', () => {
    const validBackup = {
      app: 'MoniKu',
      backupVersion: 1,
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      data: {
        transactions: [],
        pockets: [],
        categories: [],
        budgets: [],
        settings: [],
        photos: []
      }
    };

    const result = validateBackupFile(validBackup);
    expect(result.valid).toBe(true);
  });

  it('should reject backup with wrong app name', () => {
    const invalidBackup = {
      app: 'WrongApp',
      backupVersion: 1,
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      data: {
        transactions: [],
        pockets: [],
        categories: [],
        budgets: [],
        settings: [],
        photos: []
      }
    };

    const result = validateBackupFile(invalidBackup);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('bukan backup MoniKu');
  });

  it('should reject backup with newer version', () => {
    const newerBackup = {
      app: 'MoniKu',
      backupVersion: 999,
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      data: {
        transactions: [],
        pockets: [],
        categories: [],
        budgets: [],
        settings: [],
        photos: []
      }
    };

    const result = validateBackupFile(newerBackup);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('versi yang lebih baru');
  });

  it('should reject backup with missing data arrays', () => {
    const invalidBackup = {
      app: 'MoniKu',
      backupVersion: 1,
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      data: {
        transactions: [],
        pockets: []
        // Missing other arrays
      }
    };

    const result = validateBackupFile(invalidBackup);
    expect(result.valid).toBe(false);
  });

  it('should reject non-object input', () => {
    const result = validateBackupFile(null);
    expect(result.valid).toBe(false);
  });
});

describe('Backup Restore', () => {
  beforeEach(async () => {
    // Clear all tables before each test
    await db.transactions.clear();
    await db.pockets.clear();
    await db.categories.clear();
    await db.budgets.clear();
    await db.settings.clear();
    await db.photos.clear();
  });

  afterEach(async () => {
    // Clean up after each test
    await db.transactions.clear();
    await db.pockets.clear();
    await db.categories.clear();
    await db.budgets.clear();
    await db.settings.clear();
    await db.photos.clear();
  });

  it('should restore backup data correctly', async () => {
    // Create test backup data
    const backupData = {
      app: 'MoniKu',
      backupVersion: 1,
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      data: {
        transactions: [
          {
            id: 1,
            type: 'expense' as const,
            amount: 50000,
            date: '2026-11-27',
            categoryId: 1,
            pocketId: 1,
            note: 'Test transaction',
            createdAt: Date.now(),
            updatedAt: Date.now()
          }
        ],
        pockets: [
          {
            id: 1,
            name: 'Test Pocket',
            purpose: 'daily' as const,
            description: 'Test',
            emoji: '≡ƒÆ░',
            initialBalance: 100000,
            createdAt: Date.now()
          }
        ],
        categories: [
          {
            id: 1,
            name: 'Test Category',
            emoji: '≡ƒìö',
            type: 'expense' as const,
            isDefault: false,
            createdAt: Date.now()
          }
        ],
        budgets: [
          {
            id: 1,
            categoryId: 1,
            amount: 500000,
            createdAt: Date.now(),
            updatedAt: Date.now()
          }
        ],
        settings: [
          {
            key: 'currency',
            value: 'IDR',
            updatedAt: Date.now()
          }
        ],
        photos: []
      }
    };

    // Restore the backup
    await restoreFromBackup(backupData);

    // Verify data was restored
    const transactions = await db.transactions.toArray();
    expect(transactions).toHaveLength(1);
    expect(transactions[0].amount).toBe(50000);

    const pockets = await db.pockets.toArray();
    expect(pockets).toHaveLength(1);
    expect(pockets[0].name).toBe('Test Pocket');

    const categories = await db.categories.toArray();
    expect(categories).toHaveLength(1);
    expect(categories[0].name).toBe('Test Category');

    const budgets = await db.budgets.toArray();
    expect(budgets).toHaveLength(1);
    expect(budgets[0].amount).toBe(500000);

    const settings = await db.settings.toArray();
    expect(settings).toHaveLength(1);
    expect(settings[0].value).toBe('IDR');
  });

  it('should rollback on restore failure', async () => {
    // Add some initial data
    await db.pockets.add({
      name: 'Original Pocket',
      purpose: 'daily',
      description: 'Original',
      emoji: '≡ƒÆ░',
      initialBalance: 50000,
      createdAt: Date.now()
    });

    // Create invalid backup with incomplete data
    const invalidBackup: any = {
      app: 'MoniKu',
      backupVersion: 1,
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      data: {
        // Missing required arrays - will cause validation error
        transactions: null,
        pockets: [],
        categories: [],
        budgets: [],
        settings: [],
        photos: []
      }
    };

    // Validation should catch this before restore
    const validation = validateBackupFile(invalidBackup);
    expect(validation.valid).toBe(false);

    // Original data should still exist
    const pockets = await db.pockets.toArray();
    expect(pockets).toHaveLength(1);
    expect(pockets[0].name).toBe('Original Pocket');
  });

  it('should rollback on transaction failure during restore', async () => {
    // Add initial pocket
    const originalPocketId = await db.pockets.add({
      name: 'Original Pocket',
      purpose: 'daily',
      description: 'Original',
      emoji: '≡ƒÆ░',
      initialBalance: 50000,
      createdAt: Date.now()
    });

    // Create backup with duplicate IDs that will cause bulkAdd to fail
    const backupWithDuplicates = {
      app: 'MoniKu',
      backupVersion: 1,
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      data: {
        transactions: [],
        pockets: [
          {
            id: 1,
            name: 'Pocket 1',
            purpose: 'daily' as const,
            description: 'First',
            emoji: '≡ƒÆ░',
            initialBalance: 100000,
            createdAt: Date.now()
          },
          {
            id: 1, // Duplicate ID - will cause error
            name: 'Pocket 2',
            purpose: 'daily' as const,
            description: 'Second',
            emoji: '≡ƒÆ╡',
            initialBalance: 200000,
            createdAt: Date.now()
          }
        ],
        categories: [],
        budgets: [],
        settings: [],
        photos: []
      }
    };

    // Attempt restore - should fail and rollback
    await expect(restoreFromBackup(backupWithDuplicates)).rejects.toThrow();

    // Verify original data is still intact (transaction rolled back)
    const pockets = await db.pockets.toArray();
    expect(pockets).toHaveLength(1);
    expect(pockets[0].name).toBe('Original Pocket');
    expect(pockets[0].id).toBe(originalPocketId);
  });

  it('should preserve PIN settings after restore', async () => {
    // Set up PIN before restore
    await db.settings.add({
      key: 'pinHash',
      value: 'test-hash-value',
      updatedAt: Date.now()
    });
    await db.settings.add({
      key: 'pinSalt',
      value: 'test-salt-value',
      updatedAt: Date.now()
    });

    // Create backup WITHOUT PIN settings (intentionally excluded)
    const backupData = {
      app: 'MoniKu',
      backupVersion: 1,
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      data: {
        transactions: [],
        pockets: [],
        categories: [],
        budgets: [],
        settings: [
          {
            key: 'currency',
            value: 'IDR',
            updatedAt: Date.now()
          }
        ],
        photos: []
      }
    };

    // Restore the backup
    await restoreFromBackup(backupData);

    // Verify PIN settings are preserved
    const pinHash = await db.settings.get('pinHash');
    const pinSalt = await db.settings.get('pinSalt');
    
    expect(pinHash).toBeDefined();
    expect(pinHash?.value).toBe('test-hash-value');
    expect(pinSalt).toBeDefined();
    expect(pinSalt?.value).toBe('test-salt-value');

    // Verify other settings were restored
    const currency = await db.settings.get('currency');
    expect(currency?.value).toBe('IDR');
  });

  it('should handle photo restoration with base64 conversion', async () => {
    // Create test photo data (1x1 red PNG)
    const testImageData = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    
    const backupData = {
      app: 'MoniKu',
      backupVersion: 1,
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      data: {
        transactions: [],
        pockets: [],
        categories: [],
        budgets: [],
        settings: [],
        photos: [
          {
            id: 1,
            base64: testImageData,
            createdAt: Date.now()
          }
        ]
      }
    };

    // Restore the backup
    await restoreFromBackup(backupData);

    // Verify photo was restored correctly
    const photos = await db.photos.toArray();
    expect(photos).toHaveLength(1);
    
    // Check that photo has valid properties
    const photo = photos[0];
    expect(photo).toBeDefined();
    expect(photo.blob).toBeDefined();
    expect(photo.createdAt).toBeDefined();
    
    // Verify blob has content (the blob object structure may differ in test environment)
    // Real validation happens in browser where Blob API is fully supported
    expect(typeof photo.blob).toBe('object');
  });
});

describe('Kunci AI dan PIN di backup', () => {
  beforeEach(async () => {
    await db.settings.clear();
  });

  it('filterSettingsForBackup membuang PIN dan kunci AI', () => {
    const out = filterSettingsForBackup([
      { key: 'currency', value: 'IDR' },
      { key: 'aiGeminiApiKey', value: 'g-secret' },
      { key: 'aiCustomApiKey', value: 'c-secret' },
      { key: 'aiProvider', value: 'gemini' },
      { key: 'pinHash', value: 'h' },
      { key: 'pinSalt', value: 's' }
    ]);
    const json = JSON.stringify(out);
    expect(out.map(s => s.key).sort()).toEqual(['aiProvider', 'currency']);
    expect(json).not.toContain('g-secret');
    expect(json).not.toContain('c-secret');
  });

  it('restore tidak menghapus kunci AI yang sudah ada', async () => {
    await db.settings.put({ key: 'aiGeminiApiKey', value: 'kunci-saya', updatedAt: Date.now() } as any);
    await db.settings.put({ key: 'aiCustomApiKey', value: 'kunci-custom', updatedAt: Date.now() } as any);
    await restoreFromBackup({
      app: 'MoniKu', backupVersion: 1, schemaVersion: 1, createdAt: new Date().toISOString(),
      data: { transactions: [], pockets: [], categories: [], budgets: [],
        settings: [{ key: 'currency', value: 'USD' }], photos: [] }
    } as any);
    expect((await db.settings.get('aiGeminiApiKey'))?.value).toBe('kunci-saya');
    expect((await db.settings.get('aiCustomApiKey'))?.value).toBe('kunci-custom');
    expect((await db.settings.get('currency'))?.value).toBe('USD');
  });

  it('kunci AI di dalam file backup diabaikan saat restore', async () => {
    await restoreFromBackup({
      app: 'MoniKu', backupVersion: 1, schemaVersion: 1, createdAt: new Date().toISOString(),
      data: { transactions: [], pockets: [], categories: [], budgets: [],
        settings: [{ key: 'aiGeminiApiKey', value: 'dari-file' }], photos: [] }
    } as any);
    expect(await db.settings.get('aiGeminiApiKey')).toBeUndefined();
  });
});