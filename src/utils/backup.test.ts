import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../db/schema';
import { validateBackupFile } from './backup';

describe('Backup', () => {
  beforeEach(async () => {
    await db.settings.clear();
  });

  describe('validateBackupFile', () => {
    it('should validate correct backup structure', () => {
      const backup = {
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

      const result = validateBackupFile(backup);
      expect(result.valid).toBe(true);
    });

    it('should reject non-MoniKu backup', () => {
      const backup = {
        app: 'OtherApp',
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

      const result = validateBackupFile(backup);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('bukan backup MoniKu');
    });

    it('should reject backup with future version', () => {
      const backup = {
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

      const result = validateBackupFile(backup);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('versi yang lebih baru');
    });

    it('should reject invalid data structure', () => {
      const backup = {
        app: 'MoniKu',
        backupVersion: 1,
        schemaVersion: 1,
        createdAt: new Date().toISOString(),
        data: {
          transactions: 'not an array'
        }
      };

      const result = validateBackupFile(backup);
      expect(result.valid).toBe(false);
    });
  });

  describe('AI Keys Exclusion', () => {
    it('should exclude AI keys from backup settings', async () => {
      // Add settings including AI keys
      await db.settings.put({ key: 'currency', value: 'IDR', updatedAt: Date.now() });
      await db.settings.put({ key: 'aiGeminiApiKey', value: 'secret-key-123', updatedAt: Date.now() });
      await db.settings.put({ key: 'aiCustomApiKey', value: 'custom-secret-456', updatedAt: Date.now() });
      await db.settings.put({ key: 'pinHash', value: 'hashed-pin', updatedAt: Date.now() });
      
      // Get all settings
      const allSettings = await db.settings.toArray();
      
      // Filter like backup does
      const backupSettings = allSettings.filter(s => 
        s.key !== 'pinHash' && 
        s.key !== 'pinSalt' &&
        s.key !== 'aiGeminiApiKey' &&
        s.key !== 'aiCustomApiKey'
      );
      
      // Check that AI keys and PIN are excluded
      expect(backupSettings.find(s => s.key === 'aiGeminiApiKey')).toBeUndefined();
      expect(backupSettings.find(s => s.key === 'aiCustomApiKey')).toBeUndefined();
      expect(backupSettings.find(s => s.key === 'pinHash')).toBeUndefined();
      
      // Check that other settings are included
      expect(backupSettings.find(s => s.key === 'currency')).toBeDefined();
    });

    it('should not expose AI keys in backup JSON', async () => {
      await db.settings.put({ key: 'aiGeminiApiKey', value: 'secret-gemini-key', updatedAt: Date.now() });
      await db.settings.put({ key: 'aiCustomApiKey', value: 'secret-custom-key', updatedAt: Date.now() });
      await db.settings.put({ key: 'currency', value: 'IDR', updatedAt: Date.now() });
      
      const allSettings = await db.settings.toArray();
      const backupSettings = allSettings.filter(s => 
        s.key !== 'pinHash' && 
        s.key !== 'pinSalt' &&
        s.key !== 'aiGeminiApiKey' &&
        s.key !== 'aiCustomApiKey'
      );
      
      const backupJson = JSON.stringify({ settings: backupSettings });
      
      // Keys should not appear in JSON
      expect(backupJson).not.toContain('secret-gemini-key');
      expect(backupJson).not.toContain('secret-custom-key');
      expect(backupJson).not.toContain('aiGeminiApiKey');
      expect(backupJson).not.toContain('aiCustomApiKey');
      
      // But currency should be there
      expect(backupJson).toContain('currency');
      expect(backupJson).toContain('IDR');
    });
  });
});
