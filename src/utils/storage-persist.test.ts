import { describe, it, expect, beforeEach, vi } from 'vitest';
import { 
  requestPersistentStorage, 
  isStoragePersisted,
  getStorageEstimate,
  formatBytes
} from './storage-persist';

describe('storage-persist', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('formatBytes', () => {
    it('should format 0 bytes', () => {
      expect(formatBytes(0)).toBe('0 B');
    });

    it('should format bytes', () => {
      expect(formatBytes(500)).toBe('500.0 B');
    });

    it('should format kilobytes', () => {
      expect(formatBytes(1024)).toBe('1.0 KB');
      expect(formatBytes(2048)).toBe('2.0 KB');
    });

    it('should format megabytes', () => {
      expect(formatBytes(1024 * 1024)).toBe('1.0 MB');
      expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
    });

    it('should format gigabytes', () => {
      expect(formatBytes(1024 * 1024 * 1024)).toBe('1.0 GB');
    });
  });

  describe('requestPersistentStorage', () => {
    it('should return false if navigator.storage not available', async () => {
      const mockNavigator = {} as any;
      vi.stubGlobal('navigator', mockNavigator);

      const result = await requestPersistentStorage();
      expect(result).toBe(false);
    });

    it('should return true if already persisted', async () => {
      const mockNavigator = {
        storage: {
          persisted: vi.fn().mockResolvedValue(true),
          persist: vi.fn()
        }
      } as any;
      vi.stubGlobal('navigator', mockNavigator);

      const result = await requestPersistentStorage();
      expect(result).toBe(true);
      expect(mockNavigator.storage.persist).not.toHaveBeenCalled();
    });

    it('should request persistence if not persisted', async () => {
      const mockNavigator = {
        storage: {
          persisted: vi.fn().mockResolvedValue(false),
          persist: vi.fn().mockResolvedValue(true)
        }
      } as any;
      vi.stubGlobal('navigator', mockNavigator);

      const result = await requestPersistentStorage();
      expect(result).toBe(true);
      expect(mockNavigator.storage.persist).toHaveBeenCalled();
    });

    it('should handle errors gracefully', async () => {
      const mockNavigator = {
        storage: {
          persisted: vi.fn().mockRejectedValue(new Error('Storage error')),
          persist: vi.fn()
        }
      } as any;
      vi.stubGlobal('navigator', mockNavigator);

      const result = await requestPersistentStorage();
      expect(result).toBe(false);
    });
  });

  describe('isStoragePersisted', () => {
    it('should return false if navigator.storage not available', async () => {
      const mockNavigator = {} as any;
      vi.stubGlobal('navigator', mockNavigator);

      const result = await isStoragePersisted();
      expect(result).toBe(false);
    });

    it('should return persistence status', async () => {
      const mockNavigator = {
        storage: {
          persisted: vi.fn().mockResolvedValue(true)
        }
      } as any;
      vi.stubGlobal('navigator', mockNavigator);

      const result = await isStoragePersisted();
      expect(result).toBe(true);
    });
  });

  describe('getStorageEstimate', () => {
    it('should return null if navigator.storage not available', async () => {
      const mockNavigator = {} as any;
      vi.stubGlobal('navigator', mockNavigator);

      const result = await getStorageEstimate();
      expect(result).toBeNull();
    });

    it('should return storage estimate', async () => {
      const mockNavigator = {
        storage: {
          estimate: vi.fn().mockResolvedValue({
            usage: 1024 * 1024 * 50, // 50 MB
            quota: 1024 * 1024 * 1024 // 1 GB
          })
        }
      } as any;
      vi.stubGlobal('navigator', mockNavigator);

      const result = await getStorageEstimate();
      expect(result).toEqual({
        usage: 1024 * 1024 * 50,
        quota: 1024 * 1024 * 1024,
        percentage: expect.closeTo(4.88, 0.1)
      });
    });

    it('should handle zero quota', async () => {
      const mockNavigator = {
        storage: {
          estimate: vi.fn().mockResolvedValue({
            usage: 0,
            quota: 0
          })
        }
      } as any;
      vi.stubGlobal('navigator', mockNavigator);

      const result = await getStorageEstimate();
      expect(result).toEqual({
        usage: 0,
        quota: 0,
        percentage: 0
      });
    });
  });
});
