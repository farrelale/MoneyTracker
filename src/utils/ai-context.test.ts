import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../db/schema';
import { buildAiContext } from './ai-context';

describe('buildAiContext', () => {
  beforeEach(async () => {
    // Clear database
    await db.transactions.clear();
    await db.categories.clear();
    await db.pockets.clear();
    await db.settings.clear();
  });

  it('should not include transaction notes', async () => {
    // Setup test data
    await db.settings.put({ key: 'currency', value: 'IDR', updatedAt: Date.now() });
    
    const categoryId = (await db.categories.add({
      name: 'Makanan',
      emoji: '🍔',
      type: 'expense',
      isDefault: true,
      createdAt: Date.now()
    })) as number;
    
    const pocketId = (await db.pockets.add({
      name: 'Cash',
      purpose: 'daily',
      description: '',
      emoji: '💵',
      initialBalance: 0,
      createdAt: Date.now()
    })) as number;
    
    await db.transactions.add({
      type: 'expense',
      amount: 50000,
      date: '2026-11-30',
      categoryId,
      pocketId,
      note: 'Secret note with private info',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    
    const context = await buildAiContext(
      { start: '2026-11-01', end: '2026-11-30' },
      'month',
      'November 2026',
      false
    );
    
    // Check that the context doesn't contain the note
    const contextString = JSON.stringify(context);
    expect(contextString).not.toContain('Secret note');
    expect(contextString).not.toContain('private info');
  });

  it('should not include photo IDs', async () => {
    await db.settings.put({ key: 'currency', value: 'IDR', updatedAt: Date.now() });
    
    const categoryId = (await db.categories.add({
      name: 'Belanja',
      emoji: '🛒',
      type: 'expense',
      isDefault: true,
      createdAt: Date.now()
    })) as number;
    
    const pocketId = (await db.pockets.add({
      name: 'Cash',
      purpose: 'daily',
      description: '',
      emoji: '💵',
      initialBalance: 0,
      createdAt: Date.now()
    })) as number;
    
    const photoId = (await db.photos.add({
      blob: new Blob(['fake image data']),
      createdAt: Date.now()
    })) as number;
    
    await db.transactions.add({
      type: 'expense',
      amount: 100000,
      date: '2026-11-30',
      categoryId,
      pocketId,
      note: 'Shopping',
      photoId,
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    
    const context = await buildAiContext(
      { start: '2026-11-01', end: '2026-11-30' },
      'month',
      'November 2026',
      false
    );
    
    // Check that photoId is not in context
    expect(context).not.toHaveProperty('photoId');
    const contextString = JSON.stringify(context);
    expect(contextString).not.toMatch(/photo/i);
  });

  it('should include only aggregate numbers', async () => {
    await db.settings.put({ key: 'currency', value: 'IDR', updatedAt: Date.now() });
    await db.settings.put({ key: 'periodStartDay', value: '25', updatedAt: Date.now() });
    
    const categoryId = (await db.categories.add({
      name: 'Makanan',
      emoji: '🍔',
      type: 'expense',
      isDefault: true,
      createdAt: Date.now()
    })) as number;
    
    const pocketId = (await db.pockets.add({
      name: 'Cash',
      purpose: 'daily',
      description: '',
      emoji: '💵',
      initialBalance: 1000000,
      createdAt: Date.now()
    })) as number;
    
    await db.transactions.add({
      type: 'expense',
      amount: 50000,
      date: '2026-11-30',
      categoryId,
      pocketId,
      note: 'Lunch',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    
    await db.transactions.add({
      type: 'income',
      amount: 500000,
      date: '2026-11-25',
      categoryId,
      pocketId,
      note: 'Salary',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    
    const context = await buildAiContext(
      { start: '2026-11-25', end: '2026-11-30' },
      'month',
      'November 2026',
      false
    );
    
    // Check structure
    expect(context).toHaveProperty('summary');
    expect(context.summary).toHaveProperty('totalIncome');
    expect(context.summary).toHaveProperty('totalExpense');
    expect(context.summary).toHaveProperty('netBalance');
    expect(context.summary).toHaveProperty('transactionCount');
    
    // Check values
    expect(context.summary.totalIncome).toBe(500000);
    expect(context.summary.totalExpense).toBe(50000);
    expect(context.summary.netBalance).toBe(450000);
    expect(context.summary.transactionCount).toBe(2);
    
    // Check category breakdown
    expect(context.categoryBreakdown).toHaveLength(1);
    expect(context.categoryBreakdown[0].categoryName).toBe('Makanan');
    expect(context.categoryBreakdown[0].amount).toBe(50000);
    
    // Check pocket balances include pocket name
    expect(context.pocketBalances).toHaveLength(1);
    expect(context.pocketBalances[0].pocketName).toBe('Cash');
    expect(context.pocketBalances[0].balance).toBe(1450000); // 1000000 + 500000 - 50000
  });

  it('should handle period with no transactions', async () => {
    await db.settings.put({ key: 'currency', value: 'USD', updatedAt: Date.now() });
    
    const context = await buildAiContext(
      { start: '2026-12-01', end: '2026-12-31' },
      'month',
      'December 2026',
      false
    );
    
    expect(context.currency).toBe('USD');
    expect(context.summary.totalIncome).toBe(0);
    expect(context.summary.totalExpense).toBe(0);
    expect(context.summary.transactionCount).toBe(0);
    expect(context.categoryBreakdown).toHaveLength(0);
  });

  it('should not include individual transaction dates', async () => {
    await db.settings.put({ key: 'currency', value: 'IDR', updatedAt: Date.now() });
    
    const categoryId = (await db.categories.add({
      name: 'Transport',
      emoji: '🚗',
      type: 'expense',
      isDefault: true,
      createdAt: Date.now()
    })) as number;
    
    const pocketId = (await db.pockets.add({
      name: 'Cash',
      purpose: 'daily',
      description: '',
      emoji: '💵',
      initialBalance: 0,
      createdAt: Date.now()
    })) as number;
    
    await db.transactions.add({
      type: 'expense',
      amount: 25000,
      date: '2026-11-15',
      categoryId,
      pocketId,
      note: 'Taxi to office',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    
    const context = await buildAiContext(
      { start: '2026-11-01', end: '2026-11-30' },
      'month',
      'November 2026',
      false
    );
    
    // The context should only have period label, not individual dates
    const contextString = JSON.stringify(context);
    expect(contextString).not.toContain('2026-11-15');
    expect(context.periodLabel).toBe('November 2026');
  });

  it('should include trend data when requested', async () => {
    await db.settings.put({ key: 'currency', value: 'IDR', updatedAt: Date.now() });
    await db.settings.put({ key: 'periodStartDay', value: '25', updatedAt: Date.now() });
    
    const context = await buildAiContext(
      { start: '2026-11-25', end: '2026-12-24' },
      'month',
      'November 2026',
      true
    );
    
    expect(context.trendData).toBeDefined();
    expect(Array.isArray(context.trendData)).toBe(true);
  });

  it('should not include trend data when not requested', async () => {
    await db.settings.put({ key: 'currency', value: 'IDR', updatedAt: Date.now() });
    
    const context = await buildAiContext(
      { start: '2026-11-25', end: '2026-12-24' },
      'month',
      'November 2026',
      false
    );
    
    expect(context.trendData).toBeUndefined();
  });
});
