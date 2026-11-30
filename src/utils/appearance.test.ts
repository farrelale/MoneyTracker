import { describe, it, expect, beforeEach, vi } from 'vitest';
import { 
  loadTheme, 
  loadFont, 
  isValidTheme, 
  isValidFont,
  applyTheme,
  applyFont,
  saveTheme,
  saveFont
} from './appearance';

describe('Appearance Utilities', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
    document.documentElement.removeAttribute('data-theme');
  });

  describe('loadTheme', () => {
    it('should return default theme when nothing saved', () => {
      const theme = loadTheme();
      expect(theme).toBe('system');
    });

    it('should load saved theme from localStorage', () => {
      localStorage.setItem('theme', 'dark');
      const theme = loadTheme();
      expect(theme).toBe('dark');
    });

    it('should return default theme when invalid value is saved', () => {
      localStorage.setItem('theme', 'invalid-theme');
      const theme = loadTheme();
      expect(theme).toBe('system');
    });
  });

  describe('loadFont', () => {
    it('should return default font when nothing saved', () => {
      const font = loadFont();
      expect(font).toBe('inter');
    });

    it('should load saved font from localStorage', () => {
      localStorage.setItem('font', 'montserrat');
      const font = loadFont();
      expect(font).toBe('montserrat');
    });

    it('should return default font when invalid value is saved', () => {
      localStorage.setItem('font', 'comic-sans');
      const font = loadFont();
      expect(font).toBe('inter');
    });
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

  describe('applyTheme', () => {
    it('should apply light theme (no class)', () => {
      applyTheme('light');
      expect(document.documentElement.className).toBe('');
      expect(document.documentElement.getAttribute('data-theme')).toBeNull();
    });

    it('should apply dark theme', () => {
      applyTheme('dark');
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    });

    it('should apply emerald theme', () => {
      applyTheme('emerald');
      expect(document.documentElement.getAttribute('data-theme')).toBe('emerald');
    });

    it('should apply system theme based on preference', () => {
      // Mock matchMedia
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: vi.fn().mockImplementation(query => ({
          matches: query === '(prefers-color-scheme: dark)',
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        })),
      });

      applyTheme('system');
      expect(document.documentElement.classList.contains('theme-dark')).toBe(true);
    });
  });

  describe('applyFont', () => {
    it('should apply inter font', () => {
      applyFont('inter');
      const value = document.documentElement.style.getPropertyValue('--font-family');
      expect(value).toBe('Inter');
    });

    it('should apply plus-jakarta-sans font', () => {
      applyFont('plus-jakarta-sans');
      const value = document.documentElement.style.getPropertyValue('--font-family');
      expect(value).toBe('"Plus Jakarta Sans"');
    });

    it('should apply montserrat font', () => {
      applyFont('montserrat');
      const value = document.documentElement.style.getPropertyValue('--font-family');
      expect(value).toBe('Montserrat');
    });
  });

  describe('saveTheme', () => {
    it('should save theme to localStorage', () => {
      saveTheme('dark');
      expect(localStorage.getItem('theme')).toBe('dark');
    });
  });

  describe('saveFont', () => {
    it('should save font to localStorage', () => {
      saveFont('montserrat');
      expect(localStorage.getItem('font')).toBe('montserrat');
    });
  });
});
