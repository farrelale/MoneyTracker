import { describe, it, expect } from 'vitest';
import { toLocalDateString } from './date';
import { getCurrentPeriod } from './period';

describe('toLocalDateString', () => {
  it('memakai tanggal lokal, bukan UTC', () => {
    // Tengah malam lokal tanggal 25. Di WIB, toISOString() memberi tanggal 24.
    expect(toLocalDateString(new Date(2026, 10, 25))).toBe('2026-11-25');
  });

  it('menambah nol di depan bulan dan hari', () => {
    expect(toLocalDateString(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('akhir tahun tetap benar', () => {
    expect(toLocalDateString(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });
});

describe('getCurrentPeriod dengan tanggal mulai 25', () => {
  it('periode dimulai tanggal 25 dan berakhir tanggal 24', () => {
    const p = getCurrentPeriod(25);
    expect(p.start.endsWith('-25')).toBe(true);
    expect(p.end.endsWith('-24')).toBe(true);
  });

  it('periode dimulai tanggal 1 dan berakhir di akhir bulan', () => {
    const p = getCurrentPeriod(1);
    expect(p.start.endsWith('-01')).toBe(true);
    const [y, m, d] = p.end.split('-').map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    expect(d).toBe(lastDay);
  });
});
