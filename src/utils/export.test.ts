import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { db } from '../db/schema';

describe('Export Data Filtering', () => {
  beforeEach(async () => {
    // Clear database
    await db.transactions.clear();
    await db.pockets.clear();
    await db.categories.clear();

    // Add test data
    await db.pockets.add({
      name: 'Test Pocket',
      purpose: 'daily',
      description: '',
      emoji: '💰',
      initialBalance: 0,
      createdAt: Date.now()
    });

    await db.categories.add({
      name: 'Food',
      emoji: '🍔',
      type: 'expense',
      isDefault: true,
      createdAt: Date.now()
    });

    await db.categories.add({
      name: 'Salary',
      emoji: '💼',
      type: 'income',
      isDefault: true,
      createdAt: Date.now()
    });
  });

  afterEach(async () => {
    await db.transactions.clear();
    await db.pockets.clear();
    await db.categories.clear();
  });

  it('should filter transactions by type', async () => {
    // Add test transactions
    await db.transactions.add({
      type: 'expense',
      amount: 50000,
      date: '2026-11-27',
      categoryId: 1,
      pocketId: 1,
      note: 'Expense',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    await db.transactions.add({
      type: 'income',
      amount: 100000,
      date: '2026-11-27',
      categoryId: 2,
      pocketId: 1,
      note: 'Income',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    await db.transactions.add({
      type: 'transfer',
      amount: 25000,
      date: '2026-11-27',
      categoryId: 1,
      fromPocketId: 1,
      toPocketId: 1,
      note: 'Transfer',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    // Filter by expense
    const expenses = await db.transactions
      .filter(tx => tx.type === 'expense' && !tx.deletedAt)
      .toArray();
    expect(expenses).toHaveLength(1);
    expect(expenses[0].note).toBe('Expense');

    // Filter by income
    const income = await db.transactions
      .filter(tx => tx.type === 'income' && !tx.deletedAt)
      .toArray();
    expect(income).toHaveLength(1);
    expect(income[0].note).toBe('Income');

    // Filter by transfer
    const transfers = await db.transactions
      .filter(tx => tx.type === 'transfer' && !tx.deletedAt)
      .toArray();
    expect(transfers).toHaveLength(1);
    expect(transfers[0].note).toBe('Transfer');
  });

  it('should filter transactions by date range', async () => {
    await db.transactions.add({
      type: 'expense',
      amount: 50000,
      date: '2026-11-01',
      categoryId: 1,
      pocketId: 1,
      note: 'Early Nov',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    await db.transactions.add({
      type: 'expense',
      amount: 50000,
      date: '2026-11-15',
      categoryId: 1,
      pocketId: 1,
      note: 'Mid Nov',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    await db.transactions.add({
      type: 'expense',
      amount: 50000,
      date: '2026-11-30',
      categoryId: 1,
      pocketId: 1,
      note: 'Late Nov',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    // Filter by date range
    const midMonth = await db.transactions
      .where('date')
      .between('2026-11-10', '2026-11-20', true, true)
      .and(tx => !tx.deletedAt)
      .toArray();

    expect(midMonth).toHaveLength(1);
    expect(midMonth[0].note).toBe('Mid Nov');
  });

  it('should exclude soft-deleted transactions', async () => {
    await db.transactions.add({
      type: 'expense',
      amount: 50000,
      date: '2026-11-27',
      categoryId: 1,
      pocketId: 1,
      note: 'Active',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    await db.transactions.add({
      type: 'expense',
      amount: 50000,
      date: '2026-11-27',
      categoryId: 1,
      pocketId: 1,
      note: 'Deleted',
      deletedAt: Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    const activeTransactions = await db.transactions
      .filter(tx => !tx.deletedAt)
      .toArray();

    expect(activeTransactions).toHaveLength(1);
    expect(activeTransactions[0].note).toBe('Active');
  });

  it('should handle transactions with archived/hidden categories and pockets', async () => {
    // Add archived pocket
    const archivedPocketId = await db.pockets.add({
      name: 'Archived Pocket',
      purpose: 'daily',
      description: '',
      emoji: '📦',
      initialBalance: 0,
      createdAt: Date.now(),
      archivedAt: Date.now()
    });

    // Add hidden category
    const hiddenCategoryId = await db.categories.add({
      name: 'Hidden Category',
      emoji: '❌',
      type: 'expense',
      isDefault: false,
      hiddenAt: Date.now(),
      createdAt: Date.now()
    });

    // Add transaction with archived/hidden entities
    await db.transactions.add({
      type: 'expense',
      amount: 50000,
      date: '2026-11-27',
      categoryId: Number(hiddenCategoryId), // Hidden category
      pocketId: Number(archivedPocketId), // Archived pocket
      note: 'Old transaction',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    const transactions = await db.transactions
      .filter(tx => !tx.deletedAt)
      .toArray();

    expect(transactions).toHaveLength(1);

    // Categories and pockets should still be fetchable for display
    const categories = await db.categories.toArray();
    const pockets = await db.pockets.toArray();

    const categoryMap = new Map(categories.map(c => [c.id!, c]));
    const pocketMap = new Map(pockets.map(p => [p.id!, p]));

    const category = categoryMap.get(transactions[0].categoryId);
    const pocket = pocketMap.get(transactions[0].pocketId!);

    expect(category?.name).toBe('Hidden Category');
    expect(pocket?.name).toBe('Archived Pocket');
  });
});
