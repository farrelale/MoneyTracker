import { describe, it, expect, beforeEach } from 'vitest';
import { 
  isValidTheme, 
  isValidFont
} from './appearance';

describe('Appearance Utilities', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  describe('isValidTheme', () => {
    it('should validate known themes', () => {
      expect(isValidTheme('system')).toBe(true);
      expect(isValidTheme('light')).toBe(true);
      expect(isValidTheme('dark')).toBe(true);
      expect(isValidTheme('emerald')).toBe(true);
      expect(isValidTheme('rose-pine')).toBe(true);
      expect(isValidTheme('amoled')).toBe(true);
    });

    it('should reject unknown themes', () => {
      expect(isValidTheme('unknown')).toBe(false);
      expect(isValidTheme('')).toBe(false);
      expect(isValidTheme('Dark')).toBe(false); // Case sensitive
    });
  });

  describe('isValidFont', () => {
    it('should validate known fonts', () => {
      expect(isValidFont('inter')).toBe(true);
      expect(isValidFont('plus-jakarta-sans')).toBe(true);
      expect(isValidFont('montserrat')).toBe(true);
    });

    it('should reject unknown fonts', () => {
      expect(isValidFont('helvetica')).toBe(false);
      expect(isValidFont('')).toBe(false);
      expect(isValidFont('Inter')).toBe(false); // Case sensitive
    });
  });
});
