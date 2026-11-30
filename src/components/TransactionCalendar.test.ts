import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../db/schema';

describe('Transaction Calendar Data', () => {
  beforeEach(async () => {
    await db.transactions.clear();
    await db.categories.clear();
    await db.pockets.clear();
    
    // Setup test data
    const categoryId = await db.categories.add({
      name: 'Food',
      emoji: '🍔',
      type: 'expense',
      isDefault: true,
      createdAt: Date.now()
    });
    
    const pocketId = await db.pockets.add({
      name: 'Cash',
      purpose: 'daily',
      description: 'Daily pocket',
      emoji: '💰',
      initialBalance: 0,
      createdAt: Date.now()
    });
    
    // Add sample transactions
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    
    await db.transactions.add({
      type: 'expense',
      amount: 50000,
      date: todayStr,
      categoryId: categoryId as number,
      pocketId: pocketId as number,
      note: 'Lunch',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    
    await db.transactions.add({
      type: 'income',
      amount: 100000,
      date: todayStr,
      categoryId: categoryId as number,
      pocketId: pocketId as number,
      note: 'Salary',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
  });

  it('should aggregate transaction totals per day', async () => {
    const today = new Date().toISOString().split('T')[0];
    
    const transactions = await db.transactions
      .filter(tx => !tx.deletedAt && tx.date === today)
      .toArray();
    
    let totalIncome = 0;
    let totalExpense = 0;
    
    for (const tx of transactions) {
      if (tx.type === 'income') {
        totalIncome += tx.amount;
      } else if (tx.type === 'expense') {
        totalExpense += tx.amount;
      }
    }
    
    expect(totalIncome).toBe(100000);
    expect(totalExpense).toBe(50000);
  });

  it('should not count soft-deleted transactions', async () => {
    const today = new Date().toISOString().split('T')[0];
    
    // Soft-delete one transaction
    const transactions = await db.transactions.toArray();
    if (transactions.length > 0) {
      await db.transactions.update(transactions[0].id!, {
        deletedAt: Date.now()
      });
    }
    
    const activeTxs = await db.transactions
      .filter(tx => !tx.deletedAt && tx.date === today)
      .toArray();
    
    expect(activeTxs.length).toBe(1); // Only 1 active, 1 soft-deleted
  });

  it('should not count future transactions', async () => {
    const categories = await db.categories.toArray();
    const pockets = await db.pockets.toArray();
    const categoryId = categories[0].id!;
    const pocketId = pockets[0].id!;
    
    // Add future transaction
    const future = new Date();
    future.setDate(future.getDate() + 7);
    const futureStr = future.toISOString().split('T')[0];
    
    await db.transactions.add({
      type: 'expense',
      amount: 25000,
      date: futureStr,
      categoryId: categoryId as number,
      pocketId: pocketId as number,
      note: 'Future expense',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    
    const today = new Date().toISOString().split('T')[0];
    
    // Calendar should only count up to today
    const todayTxs = await db.transactions
      .filter(tx => !tx.deletedAt && tx.date <= today)
      .toArray();
    
    expect(todayTxs.length).toBe(2); // Should not include future
  });

  it('should handle month boundaries correctly', async () => {
    const categories = await db.categories.toArray();
    const pockets = await db.pockets.toArray();
    const categoryId = categories[0].id!;
    const pocketId = pockets[0].id!;
    
    // Clear and add fresh data
    await db.transactions.clear();
    
    // Add transaction in current month
    const now = new Date();
    const thisMonthStr = now.toISOString().split('T')[0];
    
    await db.transactions.add({
      type: 'expense',
      amount: 40000,
      date: thisMonthStr,
      categoryId: categoryId as number,
      pocketId: pocketId as number,
      note: 'This month',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    
    await db.transactions.add({
      type: 'income',
      amount: 50000,
      date: thisMonthStr,
      categoryId: categoryId as number,
      pocketId: pocketId as number,
      note: 'This month income',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    
    // Add transaction in previous month
    const prevMonth = new Date();
    prevMonth.setMonth(prevMonth.getMonth() - 1);
    const prevMonthStr = prevMonth.toISOString().split('T')[0];
    
    await db.transactions.add({
      type: 'expense',
      amount: 30000,
      date: prevMonthStr,
      categoryId: categoryId as number,
      pocketId: pocketId as number,
      note: 'Last month',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    
    // Get current month range
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    
    const startStr = firstDay.toISOString().split('T')[0];
    const endStr = lastDay.toISOString().split('T')[0];
    
    const currentMonthTxs = await db.transactions
      .filter(tx => !tx.deletedAt && tx.date >= startStr && tx.date <= endStr)
      .toArray();
    
    // Should only get current month transactions
    expect(currentMonthTxs.length).toBe(2);
  });
});
