import { toLocalDateString } from './date';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../db/schema';
import { 
  getCategoryBreakdown, 
  getDailyTotals, 
  getBalanceTrend,
  getPeriodSummary,
  getPeriodByType
} from './stats';
import { Period } from './period';

describe('Stats Utils', () => {
  beforeEach(async () => {
    // Clear database
    await db.transactions.clear();
    await db.categories.clear();
    await db.pockets.clear();
    await db.settings.clear();
    
    // Setup test data
    await db.settings.put({
      key: 'periodStartDay',
      value: '25',
      updatedAt: Date.now()
    });
    
    // Create categories
    await db.categories.bulkAdd([
      { id: 1, name: 'Makanan', emoji: '🍔', type: 'expense', isDefault: true, createdAt: Date.now() },
      { id: 2, name: 'Transportasi', emoji: '🚗', type: 'expense', isDefault: true, createdAt: Date.now() },
      { id: 3, name: 'Belanja', emoji: '🛒', type: 'expense', isDefault: true, createdAt: Date.now() },
      { id: 4, name: 'Gaji', emoji: '💼', type: 'income', isDefault: true, createdAt: Date.now() }
    ]);
    
    // Create pocket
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

  describe('getCategoryBreakdown', () => {
    it('should aggregate expenses by category', async () => {
      const period: Period = { start: '2026-11-01', end: '2026-11-30' };
      
      await db.transactions.bulkAdd([
        {
          type: 'expense',
          amount: 100000,
          date: '2026-11-10',
          categoryId: 1,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        },
        {
          type: 'expense',
          amount: 50000,
          date: '2026-11-15',
          categoryId: 1,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        },
        {
          type: 'expense',
          amount: 75000,
          date: '2026-11-20',
          categoryId: 2,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        }
      ]);
      
      const breakdown = await getCategoryBreakdown(period, 'expense');
      
      expect(breakdown).toHaveLength(2);
      expect(breakdown[0].categoryName).toBe('Makanan');
      expect(breakdown[0].amount).toBe(150000);
      expect(breakdown[0].percentage).toBeCloseTo(66.67, 1);
      expect(breakdown[1].categoryName).toBe('Transportasi');
      expect(breakdown[1].amount).toBe(75000);
    });

    it('should limit to 7 categories + Lainnya', async () => {
      const period: Period = { start: '2026-11-01', end: '2026-11-30' };
      
      // Create 10 categories
      for (let i = 5; i <= 14; i++) {
        await db.categories.add({
          id: i,
          name: `Category ${i}`,
          emoji: '📦',
          type: 'expense',
          isDefault: false,
          createdAt: Date.now()
        });
        
        await db.transactions.add({
          type: 'expense',
          amount: 10000 * i,
          date: '2026-11-15',
          categoryId: i,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
      }
      
      const breakdown = await getCategoryBreakdown(period, 'expense');
      
      expect(breakdown.length).toBeLessThanOrEqual(8); // 7 + Lainnya
      
      const lainnya = breakdown.find(b => b.categoryName === 'Lainnya');
      expect(lainnya).toBeDefined();
      if (lainnya) {
        expect(lainnya.amount).toBeGreaterThan(0);
      }
    });

    it('should exclude soft-deleted transactions', async () => {
      const period: Period = { start: '2026-11-01', end: '2026-11-30' };
      
      await db.transactions.bulkAdd([
        {
          type: 'expense',
          amount: 100000,
          date: '2026-11-10',
          categoryId: 1,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        },
        {
          type: 'expense',
          amount: 50000,
          date: '2026-11-15',
          categoryId: 1,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          deletedAt: Date.now()
        }
      ]);
      
      const breakdown = await getCategoryBreakdown(period, 'expense');
      
      expect(breakdown[0].amount).toBe(100000); // Only non-deleted
    });

    it('should exclude future transactions', async () => {
      const period: Period = { start: '2026-11-01', end: '2026-11-30' };
      const today = toLocalDateString(new Date());
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 10);
      const futureDateStr = toLocalDateString(futureDate);
      
      await db.transactions.bulkAdd([
        {
          type: 'expense',
          amount: 100000,
          date: today < '2026-11-10' ? '2026-11-10' : today,
          categoryId: 1,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        },
        {
          type: 'expense',
          amount: 50000,
          date: futureDateStr,
          categoryId: 1,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        }
      ]);
      
      const breakdown = await getCategoryBreakdown(period, 'expense');
      
      // Should only count transactions up to today
      expect(breakdown[0].amount).toBeLessThanOrEqual(100000);
    });
  });

  describe('getDailyTotals', () => {
    it('should aggregate income and expense per day', async () => {
      const period: Period = { start: '2026-11-01', end: '2026-11-03' };
      
      await db.transactions.bulkAdd([
        {
          type: 'income',
          amount: 100000,
          date: '2026-11-01',
          categoryId: 4,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        },
        {
          type: 'expense',
          amount: 50000,
          date: '2026-11-01',
          categoryId: 1,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        },
        {
          type: 'expense',
          amount: 75000,
          date: '2026-11-02',
          categoryId: 2,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        }
      ]);
      
      const dailyTotals = await getDailyTotals(period);
      
      expect(dailyTotals).toHaveLength(3);
      expect(dailyTotals[0].date).toBe('2026-11-01');
      expect(dailyTotals[0].income).toBe(100000);
      expect(dailyTotals[0].expense).toBe(50000);
      expect(dailyTotals[1].expense).toBe(75000);
      expect(dailyTotals[2].income).toBe(0);
      expect(dailyTotals[2].expense).toBe(0);
    });

    it('should exclude transfers', async () => {
      const period: Period = { start: '2026-11-01', end: '2026-11-02' };
      
      await db.pockets.add({
        id: 2,
        name: 'Bank',
        purpose: 'daily',
        description: '',
        emoji: '🏦',
        initialBalance: 0,
        createdAt: Date.now()
      });
      
      await db.transactions.bulkAdd([
        {
          type: 'income',
          amount: 100000,
          date: '2026-11-01',
          categoryId: 4,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        },
        {
          type: 'transfer',
          amount: 50000,
          date: '2026-11-01',
          categoryId: 1,
          fromPocketId: 1,
          toPocketId: 2,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        }
      ]);
      
      const dailyTotals = await getDailyTotals(period);
      
      expect(dailyTotals[0].income).toBe(100000);
      expect(dailyTotals[0].expense).toBe(0); // Transfer not counted
    });
  });

  describe('getPeriodSummary', () => {
    it('should calculate total income and expense', async () => {
      const period: Period = { start: '2026-11-01', end: '2026-11-30' };
      
      await db.transactions.bulkAdd([
        {
          type: 'income',
          amount: 5000000,
          date: '2026-11-01',
          categoryId: 4,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        },
        {
          type: 'expense',
          amount: 100000,
          date: '2026-11-10',
          categoryId: 1,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        },
        {
          type: 'expense',
          amount: 50000,
          date: '2026-11-15',
          categoryId: 2,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        }
      ]);
      
      const summary = await getPeriodSummary(period);
      
      expect(summary.income).toBe(5000000);
      expect(summary.expense).toBe(150000);
      expect(summary.net).toBe(4850000);
    });
  });

  describe('getPeriodByType', () => {
    it('should generate day period', () => {
      const period = getPeriodByType('day', 0);
      const today = toLocalDateString(new Date());
      
      expect(period.start).toBe(today);
      expect(period.end).toBe(today);
    });

    it('should generate week period (Monday-Sunday)', () => {
      const period = getPeriodByType('week', 0);
      
      const start = new Date(period.start);
      const end = new Date(period.end);
      
      expect(start.getDay()).toBe(1); // Monday
      expect(end.getDay()).toBe(0); // Sunday
      
      const diffDays = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
      expect(diffDays).toBe(6);
    });

    it('should generate month period with custom start day', () => {
      const period = getPeriodByType('month', 0, 25);
      
      const start = new Date(period.start);
      const startDay = start.getDate();
      
      // Start day should be 25 or last day of month if month doesn't have day 25
      expect(startDay).toBeGreaterThanOrEqual(24);
      expect(startDay).toBeLessThanOrEqual(25);
      
      const end = new Date(period.end);
      const nextMonth = new Date(start);
      nextMonth.setMonth(nextMonth.getMonth() + 1);
      nextMonth.setDate(24);
      
      // Period should be approximately 1 month
      const diffDays = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
      expect(diffDays).toBeGreaterThan(27);
      expect(diffDays).toBeLessThan(32);
    });

    it('should generate year period', () => {
      const period = getPeriodByType('year', 0);
      const year = new Date().getFullYear();
      
      expect(period.start).toBe(`${year}-01-01`);
      expect(period.end).toBe(`${year}-12-31`);
    });

    it('should handle period offset', () => {
      const currentPeriod = getPeriodByType('day', 0);
      const yesterday = getPeriodByType('day', -1);
      const tomorrow = getPeriodByType('day', 1);
      
      expect(yesterday.start).not.toBe(currentPeriod.start);
      expect(tomorrow.start).not.toBe(currentPeriod.start);
    });
  });

  describe('getBalanceTrend', () => {
    it('should calculate trend for 6 periods', async () => {
      // Add transactions for multiple months
      const months = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
      
      for (const month of months) {
        await db.transactions.add({
          type: 'income',
          amount: 1000000,
          date: `${month}-15`,
          categoryId: 4,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
        
        await db.transactions.add({
          type: 'expense',
          amount: 500000,
          date: `${month}-20`,
          categoryId: 1,
          pocketId: 1,
          note: '',
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
      }
      
      const trend = await getBalanceTrend(6, 25);
      
      expect(trend).toHaveLength(6);
      trend.forEach(point => {
        expect(point.income).toBeGreaterThan(0);
        expect(point.expense).toBeGreaterThan(0);
        expect(point.balance).toBe(point.income - point.expense);
        expect(point.periodLabel).toBeTruthy();
      });
    });
  });
});
