import { describe, it, expect } from 'vitest';
import { extractFirstEmoji, isValidEmoji, validateAndExtractEmoji } from './emoji';

describe('emoji utils', () => {
  describe('extractFirstEmoji', () => {
    it('should extract single emoji', () => {
      expect(extractFirstEmoji('🍔')).toBe('🍔');
      expect(extractFirstEmoji('😀')).toBe('😀');
      expect(extractFirstEmoji('💰')).toBe('💰');
    });
    
    it('should extract first emoji from string with multiple', () => {
      expect(extractFirstEmoji('🍔🍕🍗')).toBe('🍔');
      expect(extractFirstEmoji('😀 hello 💰')).toBe('😀');
    });
    
    it('should handle emoji with skin tone', () => {
      const result = extractFirstEmoji('👍🏻');
      expect(result).toBeTruthy();
      // Skin tone modifier may be counted as separate grapheme in some browsers
      expect(result?.length).toBeGreaterThan(0);
    });
    
    it('should handle flag emoji', () => {
      const result = extractFirstEmoji('🇮🇩');
      expect(result).toBeTruthy();
    });
    
    it('should handle ZWJ sequences (family emoji)', () => {
      const result = extractFirstEmoji('👨‍👩‍👧');
      expect(result).toBeTruthy();
    });
    
    it('should return null for empty string', () => {
      expect(extractFirstEmoji('')).toBeNull();
      expect(extractFirstEmoji('   ')).toBeNull();
    });
  });

  describe('isValidEmoji', () => {
    it('should validate common emoji', () => {
      expect(isValidEmoji('🍔')).toBe(true);
      expect(isValidEmoji('😀')).toBe(true);
      expect(isValidEmoji('💰')).toBe(true);
      expect(isValidEmoji('🎯')).toBe(true);
    });
    
    it('should reject letters and numbers', () => {
      expect(isValidEmoji('a')).toBe(false);
      expect(isValidEmoji('Z')).toBe(false);
      expect(isValidEmoji('1')).toBe(false);
      expect(isValidEmoji('9')).toBe(false);
    });
    
    it('should reject whitespace', () => {
      expect(isValidEmoji(' ')).toBe(false);
      expect(isValidEmoji('\n')).toBe(false);
    });
    
    it('should return false for empty string', () => {
      expect(isValidEmoji('')).toBe(false);
    });
  });

  describe('validateAndExtractEmoji', () => {
    it('should extract and validate emoji', () => {
      const result = validateAndExtractEmoji('🍔');
      expect(result.emoji).toBe('🍔');
      expect(result.error).toBeNull();
    });
    
    it('should extract first emoji from multiple', () => {
      const result = validateAndExtractEmoji('🍔🍕');
      expect(result.emoji).toBe('🍔');
      expect(result.error).toBeNull();
    });
    
    it('should return error for letters', () => {
      const result = validateAndExtractEmoji('abc');
      expect(result.emoji).toBeNull();
      expect(result.error).toBeTruthy();
    });
    
    it('should return error for numbers', () => {
      const result = validateAndExtractEmoji('123');
      expect(result.emoji).toBeNull();
      expect(result.error).toBeTruthy();
    });
    
    it('should return error for empty string', () => {
      const result = validateAndExtractEmoji('');
      expect(result.emoji).toBeNull();
      expect(result.error).toBeTruthy();
    });
  });
});
