import { toLocalDateString } from './date';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../db/schema';
import { getBudgetStatus } from './budget';
import { Period } from './period';

describe('Budget Utils', () => {
  beforeEach(async () => {
    // Clear database
    await db.transactions.clear();
    await db.categories.clear();
    await db.budgets.clear();
    await db.pockets.clear();
    await db.settings.clear();
    
    // Setup test data
    await db.settings.put({
      key: 'periodStartDay',
      value: '25',
      updatedAt: Date.now()
    });
    
    // Create test category
    await db.categories.add({
      id: 1,
      name: 'Makanan',
      emoji: '🍔',
      type: 'expense',
      isDefault: true,
      createdAt: Date.now()
    });
    
    // Create test pocket
    await db.pockets.add({
      id: 1,
      name: 'Cash',
      purpose: 'daily',
      description: '',
      emoji: '💵',
      initialBalance: 0,
      createdAt: Date.now()
    });
  });

  describe('getBudgetStatus', () => {
    it('should return null if budget does not exist', async () => {
      const period: Period = { start: '2026-11-01', end: '2026-11-30' };
      const status = await getBudgetStatus(999, period);
      
      expect(status).toBeNull();
    });

    it('should return green color for spending < 70%', async () => {
      const period: Period = { start: '2026-11-01', end: '2026-11-30' };
      
      // Create budget
      await db.budgets.add({
        categoryId: 1,
        amount: 1000000,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      // Add transaction 650000 (65%)
      await db.transactions.add({
        type: 'expense',
        amount: 650000,
        date: '2026-11-15',
        categoryId: 1,
        pocketId: 1,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      const status = await getBudgetStatus(1, period);
      
      expect(status).not.toBeNull();
      if (status) {
        expect(status.color).toBe('green');
        expect(status.percentage).toBeCloseTo(65, 1);
        expect(status.spending).toBe(650000);
        expect(status.budget).toBe(1000000);
      }
    });
    
    it('should return yellow color for spending 70-100%', async () => {
      const period: Period = { start: '2026-11-01', end: '2026-11-30' };
      
      await db.budgets.add({
        categoryId: 1,
        amount: 1000000,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      // Add transaction 850000 (85%)
      await db.transactions.add({
        type: 'expense',
        amount: 850000,
        date: '2026-11-15',
        categoryId: 1,
        pocketId: 1,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      const status = await getBudgetStatus(1, period);
      
      expect(status).not.toBeNull();
      if (status) {
        expect(status.color).toBe('yellow');
        expect(status.percentage).toBeCloseTo(85, 1);
      }
    });
    
    it('should return red color for spending > 100%', async () => {
      const period: Period = { start: '2026-11-01', end: '2026-11-30' };
      
      await db.budgets.add({
        categoryId: 1,
        amount: 1000000,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      // Add transaction 1200000 (120%)
      await db.transactions.add({
        type: 'expense',
        amount: 1200000,
        date: '2026-11-15',
        categoryId: 1,
        pocketId: 1,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      const status = await getBudgetStatus(1, period);
      
      expect(status).not.toBeNull();
      if (status) {
        expect(status.color).toBe('red');
        expect(status.percentage).toBeCloseTo(120, 1);
      }
    });

    it('should handle exact boundary at 70%', async () => {
      const period: Period = { start: '2026-11-01', end: '2026-11-30' };
      
      await db.budgets.add({
        categoryId: 1,
        amount: 1000000,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      await db.transactions.add({
        type: 'expense',
        amount: 700000,
        date: '2026-11-15',
        categoryId: 1,
        pocketId: 1,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      const status = await getBudgetStatus(1, period);
      
      expect(status).not.toBeNull();
      if (status) {
        expect(status.color).toBe('yellow');
        expect(status.percentage).toBe(70);
      }
    });

    it('should handle exact boundary at 100%', async () => {
      const period: Period = { start: '2026-11-01', end: '2026-11-30' };
      
      await db.budgets.add({
        categoryId: 1,
        amount: 1000000,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      await db.transactions.add({
        type: 'expense',
        amount: 1000000,
        date: '2026-11-15',
        categoryId: 1,
        pocketId: 1,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      const status = await getBudgetStatus(1, period);
      
      expect(status).not.toBeNull();
      if (status) {
        expect(status.color).toBe('yellow');
        expect(status.percentage).toBe(100);
      }
    });
    
    it('should exclude soft-deleted transactions', async () => {
      const period: Period = { start: '2026-11-01', end: '2026-11-30' };
      
      await db.budgets.add({
        categoryId: 1,
        amount: 1000000,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      await db.transactions.bulkAdd([
        {
          type: 'expense',
          amount: 500000,
          date: '2026-11-10',
          categoryId: 1,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        },
        {
          type: 'expense',
          amount: 300000,
          date: '2026-11-15',
          categoryId: 1,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          deletedAt: Date.now()
        }
      ]);
      
      const status = await getBudgetStatus(1, period);
      
      expect(status).not.toBeNull();
      if (status) {
        expect(status.spending).toBe(500000); // Only non-deleted
      }
    });

    it('should exclude future transactions', async () => {
      const period: Period = { start: '2026-11-01', end: '2026-11-30' };
      const today = toLocalDateString(new Date());
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 10);
      const futureDateStr = toLocalDateString(futureDate);
      
      await db.budgets.add({
        categoryId: 1,
        amount: 1000000,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      await db.transactions.bulkAdd([
        {
          type: 'expense',
          amount: 500000,
          date: today < '2026-11-10' ? '2026-11-10' : today,
          categoryId: 1,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        },
        {
          type: 'expense',
          amount: 300000,
          date: futureDateStr,
          categoryId: 1,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        }
      ]);
      
      const status = await getBudgetStatus(1, period);
      
      expect(status).not.toBeNull();
      if (status) {
        expect(status.spending).toBeLessThanOrEqual(500000); // Only up to today
      }
    });

    it('should not count transfer transactions', async () => {
      const period: Period = { start: '2026-11-01', end: '2026-11-30' };
      
      await db.pockets.add({
        id: 2,
        name: 'Bank',
        purpose: 'daily',
        description: '',
        emoji: '🏦',
        initialBalance: 0,
        createdAt: Date.now()
      });
      
      await db.budgets.add({
        categoryId: 1,
        amount: 1000000,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      await db.transactions.bulkAdd([
        {
          type: 'expense',
          amount: 500000,
          date: '2026-11-10',
          categoryId: 1,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        },
        {
          type: 'transfer',
          amount: 300000,
          date: '2026-11-15',
          categoryId: 1,
          fromPocketId: 1,
          toPocketId: 2,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        }
      ]);
      
      const status = await getBudgetStatus(1, period);
      
      expect(status).not.toBeNull();
      if (status) {
        expect(status.spending).toBe(500000); // Transfer not counted
      }
    });

    it('should handle zero budget gracefully', async () => {
      const period: Period = { start: '2026-11-01', end: '2026-11-30' };
      
      await db.budgets.add({
        categoryId: 1,
        amount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      await db.transactions.add({
        type: 'expense',
        amount: 100000,
        date: '2026-11-15',
        categoryId: 1,
        pocketId: 1,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      const status = await getBudgetStatus(1, period);
      
      expect(status).not.toBeNull();
      if (status) {
        expect(status.percentage).toBe(0);
        expect(status.color).toBe('green');
      }
    });
  });
});
