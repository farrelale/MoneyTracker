import { describe, it, expect, beforeEach } from 'vitest';
import { db, Transaction } from '../db/schema';
import { getBucketedTotals } from './stats';

describe('getBucketedTotals', () => {
  beforeEach(async () => {
    // Clear database
    await db.transactions.clear();
  });

  it('should return 1 bucket for day period', async () => {
    // Add transactions for today
    const today = new Date().toISOString().split('T')[0];
    
    await db.transactions.bulkAdd([
      {
        type: 'income',
        amount: 100000,
        date: today,
        categoryId: 1,
        pocketId: 1,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      },
      {
        type: 'expense',
        amount: 50000,
        date: today,
        categoryId: 2,
        pocketId: 1,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      }
    ]);
    
    const result = await getBucketedTotals(
      { start: today, end: today },
      'day',
      25
    );
    
    expect(result.length).toBe(1);
    expect(result[0].label).toBe('Hari Ini');
    expect(result[0].income).toBe(100000);
    expect(result[0].expense).toBe(50000);
  });

  it('should return 7 buckets for week period (Mon-Sun)', async () => {
    // Create a week period
    const result = await getBucketedTotals(
      { start: '2026-11-23', end: '2026-11-29' }, // Mon-Sun
      'week',
      25
    );
    
    expect(result.length).toBe(7);
    expect(result[0].label).toBe('Sen');
    expect(result[1].label).toBe('Sel');
    expect(result[6].label).toBe('Min');
  });

  it('should return ~30 buckets for month period', async () => {
    // November 2026: 25 Nov - 24 Dec
    const result = await getBucketedTotals(
      { start: '2026-11-25', end: '2026-12-24' },
      'month',
      25
    );
    
    expect(result.length).toBe(30); // 25-30 Nov (6) + 1-24 Dec (24) = 30
    expect(result[0].label).toBe('25');
    expect(result[29].label).toBe('24');
  });

  it('should return 12 buckets for year period (following startDay)', async () => {
    // Year 2026 with startDay 25
    const result = await getBucketedTotals(
      { start: '2026-01-01', end: '2026-12-31' },
      'year',
      25
    );
    
    expect(result.length).toBe(12);
    expect(result[0].label).toBe('Jan');
    expect(result[11].label).toBe('Des');
    
    // Check barIndex
    expect(result[0].barIndex).toBe(0);
    expect(result[11].barIndex).toBe(11);
  });

  it('should handle month period crossing February (non-leap year)', async () => {
    // Feb 25 - Mar 24, 2026 (non-leap)
    const result = await getBucketedTotals(
      { start: '2026-02-25', end: '2026-03-24' },
      'month',
      25
    );
    
    // Feb 25-28 (4 days) + Mar 1-24 (24 days) = 28 days
    expect(result.length).toBe(28);
  });

  it('should exclude future transactions', async () => {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    
    await db.transactions.add({
      type: 'income',
      amount: 999999,
      date: tomorrowStr,
      categoryId: 1,
      pocketId: 1,
      note: 'Future transaction',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    
    const result = await getBucketedTotals(
      { start: tomorrowStr, end: tomorrowStr },
      'day',
      25
    );
    
    // Should not include future transaction
    expect(result[0].income).toBe(0);
  });

  it('should exclude soft-deleted transactions', async () => {
    const today = new Date().toISOString().split('T')[0];
    
    await db.transactions.add({
      type: 'income',
      amount: 100000,
      date: today,
      categoryId: 1,
      pocketId: 1,
      note: 'Deleted',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      deletedAt: Date.now()
    });
    
    const result = await getBucketedTotals(
      { start: today, end: today },
      'day',
      25
    );
    
    expect(result[0].income).toBe(0);
  });

  it('should exclude transfer transactions', async () => {
    const today = new Date().toISOString().split('T')[0];
    
    await db.transactions.add({
      type: 'transfer',
      amount: 50000,
      date: today,
      categoryId: 1,
      fromPocketId: 1,
      toPocketId: 2,
      note: 'Transfer',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    
    const result = await getBucketedTotals(
      { start: today, end: today },
      'day',
      25
    );
    
    expect(result[0].income).toBe(0);
    expect(result[0].expense).toBe(0);
  });
});
