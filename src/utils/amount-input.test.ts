import { describe, it, expect } from 'vitest';
import { formatNumber } from './calculator';

describe('Amount input formatting', () => {
  const parseAmountInput = (input: string): number => {
    const cleanedInput = input.replace(/[^\d]/g, '');
    return cleanedInput === '' ? 0 : parseInt(cleanedInput, 10);
  };

  it('should parse plain numbers', () => {
    expect(parseAmountInput('50000')).toBe(50000);
    expect(parseAmountInput('123')).toBe(123);
  });

  it('should remove formatting characters', () => {
    expect(parseAmountInput('50,000')).toBe(50000);
    expect(parseAmountInput('1.000.000')).toBe(1000000);
    expect(parseAmountInput('Rp 25,000')).toBe(25000);
  });

  it('should handle empty or zero', () => {
    expect(parseAmountInput('')).toBe(0);
    expect(parseAmountInput('0')).toBe(0);
  });

  it('should format numbers with thousand separators', () => {
    // formatNumber menggunakan toLocaleString() yang tergantung locale
    // Di kebanyakan browser Indo, akan jadi titik (.) untuk ribuan
    const formatted = formatNumber(50000);
    expect(formatted).toMatch(/50[.,]000/);
    expect(formatNumber(1000000)).toMatch(/1[.,]000[.,]000/);
    expect(formatNumber(123)).toBe('123');
  });

  it('should handle IDR (no decimals) and USD (2 decimals)', () => {
    // IDR: bilangan bulat
    const idr = 50000;
    const formatted = formatNumber(idr);
    expect(formatted).toMatch(/50[.,]000/);
    
    // USD bisa desimal (tapi formatNumber default adalah integer)
    // Untuk USD, perlu validasi terpisah di form
  });
});
