import { describe, it, expect } from 'vitest';
import { generateSalt, hashPIN, verifyPIN, saltToHex, isValidPIN } from './pin';

describe('PIN utilities', () => {
  describe('generateSalt', () => {
    it('should generate 16-byte salt', () => {
      const salt = generateSalt();
      expect(salt.length).toBe(16);
    });
    
    it('should generate different salts each time', () => {
      const salt1 = generateSalt();
      const salt2 = generateSalt();
      expect(saltToHex(salt1)).not.toBe(saltToHex(salt2));
    });
  });
  
  describe('hashPIN', () => {
    it('should hash PIN correctly', async () => {
      const pin = '123456';
      const salt = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
      
      const hash = await hashPIN(pin, salt);
      
      expect(hash).toBeTruthy();
      expect(hash.length).toBe(64); // 32 bytes = 64 hex chars
      expect(typeof hash).toBe('string');
    });
    
    it('should produce same hash for same PIN and salt', async () => {
      const pin = '123456';
      const salt = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
      
      const hash1 = await hashPIN(pin, salt);
      const hash2 = await hashPIN(pin, salt);
      
      expect(hash1).toBe(hash2);
    });
    
    it('should produce different hash for different PIN', async () => {
      const salt = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
      
      const hash1 = await hashPIN('123456', salt);
      const hash2 = await hashPIN('654321', salt);
      
      expect(hash1).not.toBe(hash2);
    });
    
    it('should produce different hash for different salt', async () => {
      const pin = '123456';
      const salt1 = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
      const salt2 = new Uint8Array([16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
      
      const hash1 = await hashPIN(pin, salt1);
      const hash2 = await hashPIN(pin, salt2);
      
      expect(hash1).not.toBe(hash2);
    });
  });
  
  describe('verifyPIN', () => {
    it('should verify correct PIN', async () => {
      const pin = '123456';
      const salt = generateSalt();
      const hash = await hashPIN(pin, salt);
      const saltHex = saltToHex(salt);
      
      const result = await verifyPIN(pin, hash, saltHex);
      
      expect(result).toBe(true);
    });
    
    it('should reject incorrect PIN', async () => {
      const correctPin = '123456';
      const wrongPin = '654321';
      const salt = generateSalt();
      const hash = await hashPIN(correctPin, salt);
      const saltHex = saltToHex(salt);
      
      const result = await verifyPIN(wrongPin, hash, saltHex);
      
      expect(result).toBe(false);
    });
    
    it('should handle multiple consecutive verifications', async () => {
      const pin = '123456';
      const salt = generateSalt();
      const hash = await hashPIN(pin, salt);
      const saltHex = saltToHex(salt);
      
      // Verifikasi 3 kali salah
      const wrong1 = await verifyPIN('111111', hash, saltHex);
      const wrong2 = await verifyPIN('222222', hash, saltHex);
      const wrong3 = await verifyPIN('333333', hash, saltHex);
      
      // Kemudian benar
      const correct = await verifyPIN(pin, hash, saltHex);
      
      expect(wrong1).toBe(false);
      expect(wrong2).toBe(false);
      expect(wrong3).toBe(false);
      expect(correct).toBe(true);
    });
  });
  
  describe('isValidPIN', () => {
    it('should accept valid 6-digit PIN', () => {
      expect(isValidPIN('123456')).toBe(true);
      expect(isValidPIN('000000')).toBe(true);
      expect(isValidPIN('999999')).toBe(true);
    });
    
    it('should reject invalid PIN format', () => {
      expect(isValidPIN('12345')).toBe(false); // too short
      expect(isValidPIN('1234567')).toBe(false); // too long
      expect(isValidPIN('12345a')).toBe(false); // contains letter
      expect(isValidPIN('12 456')).toBe(false); // contains space
      expect(isValidPIN('')).toBe(false); // empty
    });
  });
  
  describe('saltToHex', () => {
    it('should convert salt to hex string', () => {
      const salt = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
      const hex = saltToHex(salt);
      
      expect(hex).toBe('0102030405060708090a0b0c0d0e0f10');
      expect(hex.length).toBe(32); // 16 bytes = 32 hex chars
    });
  });
});
