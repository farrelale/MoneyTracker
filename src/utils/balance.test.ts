import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../db/schema';
import { calculatePocketBalance, calculateTotalBalance } from './balance';

describe('balance calculation', () => {
  beforeEach(async () => {
    // Reset database
    await db.transactions.clear();
    await db.pockets.clear();
    await db.categories.clear();
  });

  describe('calculatePocketBalance', () => {
    it('should return 0 for initial balance with no transactions', async () => {
      const pocketId = await db.pockets.add({
        name: 'Test Pocket',
        purpose: 'daily',
        description: '',
        emoji: '💰',
        initialBalance: 0,
        createdAt: Date.now()
      }) as number;

      const balance = await calculatePocketBalance(pocketId);
      expect(balance).toBe(0);
    });

    it('should include initial balance in calculation', async () => {
      const pocketId = await db.pockets.add({
        name: 'Test Pocket',
        purpose: 'daily',
        description: '',
        emoji: '💰',
        initialBalance: 1000,
        createdAt: Date.now()
      }) as number;

      const balance = await calculatePocketBalance(pocketId);
      expect(balance).toBe(1000);
    });

    it('should add income to balance', async () => {
      const pocketId = await db.pockets.add({
        name: 'Test Pocket',
        purpose: 'daily',
        description: '',
        emoji: '💰',
        initialBalance: 0,
        createdAt: Date.now()
      }) as number;

      const categoryId = await db.categories.add({
        name: 'Salary',
        emoji: '💵',
        type: 'income',
        isDefault: true,
        createdAt: Date.now()
      }) as number;

      await db.transactions.add({
        type: 'income',
        amount: 5000,
        date: '2024-01-01',
        categoryId,
        pocketId,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });

      const balance = await calculatePocketBalance(pocketId);
      expect(balance).toBe(5000);
    });

    it('should subtract expense from balance', async () => {
      const pocketId = await db.pockets.add({
        name: 'Test Pocket',
        purpose: 'daily',
        description: '',
        emoji: '💰',
        initialBalance: 10000,
        createdAt: Date.now()
      }) as number;

      const categoryId = await db.categories.add({
        name: 'Food',
        emoji: '🍔',
        type: 'expense',
        isDefault: true,
        createdAt: Date.now()
      }) as number;

      await db.transactions.add({
        type: 'expense',
        amount: 3000,
        date: '2024-01-01',
        categoryId,
        pocketId,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });

      const balance = await calculatePocketBalance(pocketId);
      expect(balance).toBe(7000);
    });

    it('should handle transfer - subtract from source pocket', async () => {
      const fromPocketId = await db.pockets.add({
        name: 'From Pocket',
        purpose: 'daily',
        description: '',
        emoji: '💰',
        initialBalance: 10000,
        createdAt: Date.now()
      }) as number;

      const toPocketId = await db.pockets.add({
        name: 'To Pocket',
        purpose: 'investment',
        description: '',
        emoji: '📈',
        initialBalance: 0,
        createdAt: Date.now()
      }) as number;

      const categoryId = await db.categories.add({
        name: 'Transfer',
        emoji: '↔️',
        type: 'expense',
        isDefault: true,
        createdAt: Date.now()
      }) as number;

      await db.transactions.add({
        type: 'transfer',
        amount: 2000,
        date: '2024-01-01',
        categoryId,
        fromPocketId,
        toPocketId,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });

      const fromBalance = await calculatePocketBalance(fromPocketId);
      expect(fromBalance).toBe(8000);
    });

    it('should handle transfer - add to destination pocket', async () => {
      const fromPocketId = await db.pockets.add({
        name: 'From Pocket',
        purpose: 'daily',
        description: '',
        emoji: '💰',
        initialBalance: 10000,
        createdAt: Date.now()
      }) as number;

      const toPocketId = await db.pockets.add({
        name: 'To Pocket',
        purpose: 'investment',
        description: '',
        emoji: '📈',
        initialBalance: 0,
        createdAt: Date.now()
      }) as number;

      const categoryId = await db.categories.add({
        name: 'Transfer',
        emoji: '↔️',
        type: 'expense',
        isDefault: true,
        createdAt: Date.now()
      }) as number;

      await db.transactions.add({
        type: 'transfer',
        amount: 2000,
        date: '2024-01-01',
        categoryId,
        fromPocketId,
        toPocketId,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });

      const toBalance = await calculatePocketBalance(toPocketId);
      expect(toBalance).toBe(2000);
    });

    it('should keep total balance constant after transfer', async () => {
      const fromPocketId = await db.pockets.add({
        name: 'From Pocket',
        purpose: 'daily',
        description: '',
        emoji: '💰',
        initialBalance: 10000,
        createdAt: Date.now()
      }) as number;

      const toPocketId = await db.pockets.add({
        name: 'To Pocket',
        purpose: 'investment',
        description: '',
        emoji: '📈',
        initialBalance: 5000,
        createdAt: Date.now()
      }) as number;

      const categoryId = await db.categories.add({
        name: 'Transfer',
        emoji: '↔️',
        type: 'expense',
        isDefault: true,
        createdAt: Date.now()
      }) as number;

      const totalBefore = await calculateTotalBalance();
      expect(totalBefore).toBe(15000);

      await db.transactions.add({
        type: 'transfer',
        amount: 3000,
        date: '2024-01-01',
        categoryId,
        fromPocketId,
        toPocketId,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });

      const totalAfter = await calculateTotalBalance();
      expect(totalAfter).toBe(15000);
    });

    it('should reflect changes when transaction amount is edited', async () => {
      const pocketId = await db.pockets.add({
        name: 'Test Pocket',
        purpose: 'daily',
        description: '',
        emoji: '💰',
        initialBalance: 10000,
        createdAt: Date.now()
      }) as number;

      const categoryId = await db.categories.add({
        name: 'Food',
        emoji: '🍔',
        type: 'expense',
        isDefault: true,
        createdAt: Date.now()
      }) as number;

      const txId = await db.transactions.add({
        type: 'expense',
        amount: 2000,
        date: '2024-01-01',
        categoryId,
        pocketId,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      }) as number;

      let balance = await calculatePocketBalance(pocketId);
      expect(balance).toBe(8000);

      // Edit transaction amount
      await db.transactions.update(txId, { amount: 3000, updatedAt: Date.now() });

      balance = await calculatePocketBalance(pocketId);
      expect(balance).toBe(7000);
    });

    it('should restore balance when transaction is deleted', async () => {
      const pocketId = await db.pockets.add({
        name: 'Test Pocket',
        purpose: 'daily',
        description: '',
        emoji: '💰',
        initialBalance: 10000,
        createdAt: Date.now()
      }) as number;

      const categoryId = await db.categories.add({
        name: 'Food',
        emoji: '🍔',
        type: 'expense',
        isDefault: true,
        createdAt: Date.now()
      }) as number;

      const txId = await db.transactions.add({
        type: 'expense',
        amount: 2000,
        date: '2024-01-01',
        categoryId,
        pocketId,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      }) as number;

      let balance = await calculatePocketBalance(pocketId);
      expect(balance).toBe(8000);

      // Soft delete transaction
      await db.transactions.update(txId, { deletedAt: Date.now() });

      balance = await calculatePocketBalance(pocketId);
      expect(balance).toBe(10000);
    });

    it('should allow negative balance', async () => {
      const pocketId = await db.pockets.add({
        name: 'Test Pocket',
        purpose: 'daily',
        description: '',
        emoji: '💰',
        initialBalance: 1000,
        createdAt: Date.now()
      }) as number;

      const categoryId = await db.categories.add({
        name: 'Food',
        emoji: '🍔',
        type: 'expense',
        isDefault: true,
        createdAt: Date.now()
      }) as number;

      await db.transactions.add({
        type: 'expense',
        amount: 5000,
        date: '2024-01-01',
        categoryId,
        pocketId,
        note: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });

      const balance = await calculatePocketBalance(pocketId);
      expect(balance).toBe(-4000);
    });
  });

  describe('calculateTotalBalance', () => {
    it('should sum all active pockets', async () => {
      await db.pockets.add({
        name: 'Pocket 1',
        purpose: 'daily',
        description: '',
        emoji: '💰',
        initialBalance: 5000,
        createdAt: Date.now()
      });

      await db.pockets.add({
        name: 'Pocket 2',
        purpose: 'investment',
        description: '',
        emoji: '📈',
        initialBalance: 10000,
        createdAt: Date.now()
      });

      const total = await calculateTotalBalance();
      expect(total).toBe(15000);
    });

    it('should exclude archived pockets', async () => {
      await db.pockets.add({
        name: 'Active Pocket',
        purpose: 'daily',
        description: '',
        emoji: '💰',
        initialBalance: 5000,
        createdAt: Date.now()
      });

      await db.pockets.add({
        name: 'Archived Pocket',
        purpose: 'investment',
        description: '',
        emoji: '📈',
        initialBalance: 10000,
        createdAt: Date.now(),
        archivedAt: Date.now()
      });

      const total = await calculateTotalBalance();
      expect(total).toBe(5000);
    });
  });
});
