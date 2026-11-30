import { toLocalDateString } from './date';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../db/schema';
import { 
  calculatePocketEndBalance, 
  calculatePocketPeriodFlow, 
  getLast6Periods
} from './pocket-detail';

describe('pocket-detail utils', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    
    // Setup data test
    await db.pockets.add({
      id: 1,
      name: 'Cash',
      purpose: 'daily',
      description: 'Daily spending',
      emoji: '💵',
      initialBalance: 1000000,
      createdAt: Date.now()
    });
    
    await db.categories.add({
      id: 1,
      name: 'Food',
      emoji: '🍔',
      type: 'expense',
      isDefault: true,
      createdAt: Date.now()
    });
    
    await db.categories.add({
      id: 2,
      name: 'Salary',
      emoji: '💰',
      type: 'income',
      isDefault: true,
      createdAt: Date.now()
    });
  });

  describe('calculatePocketEndBalance', () => {
    it('should calculate balance correctly with income and expense', async () => {
      // Tambah transaksi
      await db.transactions.add({
        type: 'income',
        amount: 500000,
        date: '2026-11-20',
        categoryId: 2,
        pocketId: 1,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      await db.transactions.add({
        type: 'expense',
        amount: 200000,
        date: '2026-11-21',
        categoryId: 1,
        pocketId: 1,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      const balance = await calculatePocketEndBalance(1, '2026-11-30');
      expect(balance).toBe(1300000); // 1000000 + 500000 - 200000
    });
    
    it('should not include future transactions', async () => {
      await db.transactions.add({
        type: 'income',
        amount: 500000,
        date: '2026-12-01', // masa depan
        categoryId: 2,
        pocketId: 1,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      const balance = await calculatePocketEndBalance(1, '2026-11-30');
      expect(balance).toBe(1000000); // hanya initial balance
    });
    
    it('should not include deleted transactions', async () => {
      await db.transactions.add({
        type: 'expense',
        amount: 200000,
        date: '2026-11-20',
        categoryId: 1,
        pocketId: 1,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        deletedAt: Date.now()
      });
      
      const balance = await calculatePocketEndBalance(1, '2026-11-30');
      expect(balance).toBe(1000000); // ignore deleted
    });
  });

  describe('calculatePocketPeriodFlow', () => {
    it('should calculate income and expense including transfers', async () => {
      // Income biasa
      await db.transactions.add({
        type: 'income',
        amount: 300000,
        date: '2026-11-26',
        categoryId: 2,
        pocketId: 1,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      // Expense biasa
      await db.transactions.add({
        type: 'expense',
        amount: 100000,
        date: '2026-11-27',
        categoryId: 1,
        pocketId: 1,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      // Transfer masuk (income)
      await db.pockets.add({
        id: 2,
        name: 'Bank',
        purpose: 'investment',
        description: 'Savings',
        emoji: '🏦',
        initialBalance: 500000,
        createdAt: Date.now()
      });
      
      await db.transactions.add({
        type: 'transfer',
        amount: 50000,
        date: '2026-11-28',
        categoryId: 1,
        fromPocketId: 2,
        toPocketId: 1,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      const flow = await calculatePocketPeriodFlow(1, {
        start: '2026-11-25',
        end: '2026-12-24'
      });
      
      expect(flow.income).toBe(350000); // 300000 + 50000
      expect(flow.expense).toBe(100000);
    });
  });

  describe('getLast6Periods', () => {
    it('should generate 6 periods correctly', () => {
      const currentPeriod = {
        start: '2026-11-25',
        end: '2026-12-24'
      };
      
      const periods = getLast6Periods(currentPeriod, 25);
      
      expect(periods.length).toBe(6);
      expect(periods[5]).toEqual(currentPeriod);
      expect(periods[0].start).toBe('2026-06-25');
      expect(periods[0].end).toBe('2026-07-24');
    });
  });

  describe('getPocketTransactions', () => {
    it('should not include future transactions', async () => {
      const today = toLocalDateString(new Date());
      
      await db.transactions.add({
        type: 'income',
        amount: 100000,
        date: today,
        categoryId: 2,
        pocketId: 1,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      // Transaksi masa depan
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 10);
      const futureDateStr = toLocalDateString(futureDate);
      
      await db.transactions.add({
        type: 'income',
        amount: 200000,
        date: futureDateStr,
        categoryId: 2,
        pocketId: 1,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      const { getPocketTransactions } = await import('./pocket-detail');
      const txs = await getPocketTransactions(1, {
        start: '2026-01-01',
        end: '2026-12-31'
      });
      
      // Hanya transaksi hari ini yang diambil
      expect(txs.length).toBe(1);
      expect(txs[0].amount).toBe(100000);
    });
  });
});
