import { describe, it, expect } from 'vitest';
import { isValidImageFile, calculateNewDimensions, formatFileSize } from './photo';

describe('Photo utilities', () => {
  describe('isValidImageFile', () => {
    it('should accept valid image files', () => {
      const jpegFile = new File([''], 'test.jpg', { type: 'image/jpeg' });
      const pngFile = new File([''], 'test.png', { type: 'image/png' });
      const webpFile = new File([''], 'test.webp', { type: 'image/webp' });
      
      expect(isValidImageFile(jpegFile)).toBe(true);
      expect(isValidImageFile(pngFile)).toBe(true);
      expect(isValidImageFile(webpFile)).toBe(true);
    });
    
    it('should reject non-image files', () => {
      const pdfFile = new File([''], 'test.pdf', { type: 'application/pdf' });
      const txtFile = new File([''], 'test.txt', { type: 'text/plain' });
      
      expect(isValidImageFile(pdfFile)).toBe(false);
      expect(isValidImageFile(txtFile)).toBe(false);
    });
    
    it('should reject files larger than 10 MB', () => {
      // Buat file 11 MB (lebih dari limit)
      const largeContent = new Uint8Array(11 * 1024 * 1024);
      const largeFile = new File([largeContent], 'large.jpg', { type: 'image/jpeg' });
      
      expect(isValidImageFile(largeFile)).toBe(false);
    });
    
    it('should accept files smaller than 10 MB', () => {
      // Buat file 1 MB
      const smallContent = new Uint8Array(1 * 1024 * 1024);
      const smallFile = new File([smallContent], 'small.jpg', { type: 'image/jpeg' });
      
      expect(isValidImageFile(smallFile)).toBe(true);
    });
  });
  
  describe('calculateNewDimensions', () => {
    it('should not change dimensions if already small', () => {
      const result = calculateNewDimensions(800, 600, 1280);
      expect(result).toEqual({ width: 800, height: 600 });
    });
    
    it('should scale down wide image', () => {
      const result = calculateNewDimensions(1920, 1080, 1280);
      expect(result.width).toBe(1280);
      expect(result.height).toBe(720);
    });
    
    it('should scale down tall image', () => {
      const result = calculateNewDimensions(1080, 1920, 1280);
      expect(result.width).toBe(720);
      expect(result.height).toBe(1280);
    });
    
    it('should maintain aspect ratio for landscape', () => {
      const result = calculateNewDimensions(2000, 1000, 1280);
      expect(result.width).toBe(1280);
      expect(result.height).toBe(640);
      
      // Check aspect ratio
      const originalRatio = 2000 / 1000;
      const newRatio = result.width / result.height;
      expect(Math.abs(originalRatio - newRatio)).toBeLessThan(0.01);
    });
    
    it('should maintain aspect ratio for portrait', () => {
      const result = calculateNewDimensions(1000, 2000, 1280);
      expect(result.width).toBe(640);
      expect(result.height).toBe(1280);
      
      // Check aspect ratio
      const originalRatio = 1000 / 2000;
      const newRatio = result.width / result.height;
      expect(Math.abs(originalRatio - newRatio)).toBeLessThan(0.01);
    });
    
    it('should handle square images', () => {
      const result = calculateNewDimensions(2000, 2000, 1280);
      expect(result.width).toBe(1280);
      expect(result.height).toBe(1280);
    });
  });
  
  describe('formatFileSize', () => {
    it('should format bytes', () => {
      expect(formatFileSize(500)).toBe('500 B');
      expect(formatFileSize(1023)).toBe('1023 B');
    });
    
    it('should format kilobytes', () => {
      expect(formatFileSize(1024)).toBe('1.0 KB');
      expect(formatFileSize(5120)).toBe('5.0 KB');
      expect(formatFileSize(204800)).toBe('200.0 KB');
    });
    
    it('should format megabytes', () => {
      expect(formatFileSize(1024 * 1024)).toBe('1.0 MB');
      expect(formatFileSize(5 * 1024 * 1024)).toBe('5.0 MB');
      expect(formatFileSize(10.5 * 1024 * 1024)).toBe('10.5 MB');
    });
  });
});

// Note: compressImage() tidak dites karena memerlukan Canvas API dan createImageBitmap
// yang tidak tersedia di environment test Node.js/jsdom.
// Fungsi ini harus dites manual di browser atau dengan E2E test.
