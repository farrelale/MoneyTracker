import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../db/schema';
import 'fake-indexeddb/auto';

describe('TransactionList query', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    
    // Setup data
    await db.categories.add({
      name: 'Makanan',
      emoji: '🍔',
      type: 'expense',
      isDefault: false,
      createdAt: Date.now()
    });
    
    await db.pockets.add({
      name: 'Cash',
      purpose: 'daily',
      description: '',
      emoji: '💵',
      initialBalance: 0,
      createdAt: Date.now()
    });
  });

  it('should filter out deleted transactions', async () => {
    const categoryId = 1;
    const pocketId = 1;
    
    // Tambah transaksi aktif
    await db.transactions.add({
      type: 'expense',
      amount: 50000,
      date: '2026-11-30',
      categoryId,
      pocketId,
      note: 'Aktif',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    
    // Tambah transaksi yang dihapus (soft delete)
    await db.transactions.add({
      type: 'expense',
      amount: 30000,
      date: '2026-11-29',
      categoryId,
      pocketId,
      note: 'Dihapus',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      deletedAt: Date.now()
    });
    
    // Query seperti di TransactionList (perbaikan)
    const allTransactions = await db.transactions.toArray();
    const activeTransactions = allTransactions.filter(tx => !tx.deletedAt);
    
    expect(activeTransactions.length).toBe(1);
    expect(activeTransactions[0].note).toBe('Aktif');
  });

  it('should handle empty transactions', async () => {
    const allTransactions = await db.transactions.toArray();
    const activeTransactions = allTransactions.filter(tx => !tx.deletedAt);
    
    expect(activeTransactions.length).toBe(0);
  });

  it('should sort transactions by date descending', async () => {
    const categoryId = 1;
    const pocketId = 1;
    
    await db.transactions.add({
      type: 'expense',
      amount: 10000,
      date: '2026-11-28',
      categoryId,
      pocketId,
      note: 'Lama',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    
    await db.transactions.add({
      type: 'expense',
      amount: 20000,
      date: '2026-11-30',
      categoryId,
      pocketId,
      note: 'Baru',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    
    const allTransactions = await db.transactions.toArray();
    const transactions = allTransactions
      .filter(tx => !tx.deletedAt)
      .sort((a, b) => b.date.localeCompare(a.date));
    
    expect(transactions.length).toBe(2);
    expect(transactions[0].note).toBe('Baru');
    expect(transactions[1].note).toBe('Lama');
  });
});
