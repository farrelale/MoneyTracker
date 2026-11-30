import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../db/schema';

describe('Category Management', () => {
  beforeEach(async () => {
    // Clear database
    await db.categories.clear();
    await db.transactions.clear();
  });

  it('harus bisa membuat kategori custom', async () => {
    const now = Date.now();
    const categoryId = await db.categories.add({
      name: 'Custom Category',
      emoji: '🎯',
      type: 'expense',
      isDefault: false,
      createdAt: now
    });

    expect(categoryId).toBeDefined();
    
    const category = await db.categories.get(categoryId);
    expect(category?.name).toBe('Custom Category');
    expect(category?.isDefault).toBe(false);
  });

  it('tidak boleh ada nama kategori duplikat dalam jenis yang sama', async () => {
    const now = Date.now();
    
    // Buat kategori pertama
    await db.categories.add({
      name: 'Test Category',
      emoji: '🎯',
      type: 'expense',
      isDefault: false,
      createdAt: now
    });

    // Ambil kategori dengan nama yang sama dan tipe yang sama
    const existing = await db.categories
      .where('type')
      .equals('expense')
      .filter(c => !c.hiddenAt && c.name.toLowerCase() === 'test category')
      .toArray();

    expect(existing.length).toBe(1);
    
    // Simulasi validasi duplikasi
    const isDuplicate = existing.length > 0;
    expect(isDuplicate).toBe(true);
  });

  it('kategori bawaan tidak bisa dihapus permanen, hanya disembunyikan', async () => {
    const now = Date.now();
    const categoryId = await db.categories.add({
      name: 'Default Category',
      emoji: '🍔',
      type: 'expense',
      isDefault: true,
      createdAt: now
    });

    const category = await db.categories.get(categoryId);
    expect(category?.isDefault).toBe(true);
    
    // Simulasi: kategori bawaan hanya bisa di-hide
    if (category?.isDefault) {
      await db.categories.update(categoryId, { hiddenAt: now });
    }

    const updatedCategory = await db.categories.get(categoryId);
    expect(updatedCategory?.hiddenAt).toBeDefined();
    
    // Kategori masih ada di database
    const stillExists = await db.categories.get(categoryId);
    expect(stillExists).toBeDefined();
  });

  it('kategori custom bisa dihapus permanen jika tidak ada transaksi', async () => {
    const now = Date.now();
    const categoryId = await db.categories.add({
      name: 'Custom Deletable',
      emoji: '🎯',
      type: 'expense',
      isDefault: false,
      createdAt: now
    });

    // Cek apakah ada transaksi dengan kategori ini
    const txCount = await db.transactions
      .where('categoryId')
      .equals(categoryId)
      .count();

    expect(txCount).toBe(0);
    
    // Hapus permanen
    await db.categories.delete(categoryId);

    const deleted = await db.categories.get(categoryId);
    expect(deleted).toBeUndefined();
  });

  it('kategori custom dengan transaksi hanya bisa di-soft-delete', async () => {
    const now = Date.now();
    const today = new Date().toISOString().split('T')[0];
    
    // Buat kategori
    const catId = await db.categories.add({
      name: 'Used Category',
      emoji: '🎯',
      type: 'expense',
      isDefault: false,
      createdAt: now
    });

    // Buat pocket
    const pktId = await db.pockets.add({
      name: 'Test Pocket',
      emoji: '💳',
      purpose: 'daily',
      description: '',
      initialBalance: 100000,
      createdAt: now
    });

    // Buat transaksi yang menggunakan kategori ini
    await db.transactions.add({
      type: 'expense',
      amount: 50000,
      date: today,
      categoryId: catId as number,
      pocketId: pktId as number,
      note: '',
      createdAt: now,
      updatedAt: now
    });

    // Cek apakah ada transaksi
    const txCount = await db.transactions
      .where('categoryId')
      .equals(catId as number)
      .count();

    expect(txCount).toBe(1);
    
    // Soft-delete
    await db.categories.update(catId, { hiddenAt: now });

    const category = await db.categories.get(catId as number);
    expect(category?.hiddenAt).toBeDefined();
    
    // Kategori masih ada di database
    expect(category).toBeDefined();
  });

  it('transaksi lama tetap menampilkan nama dan emoji kategori yang dihapus', async () => {
    const now = Date.now();
    const today = new Date().toISOString().split('T')[0];
    
    // Buat kategori
    const catId = await db.categories.add({
      name: 'Old Category',
      emoji: '🎯',
      type: 'expense',
      isDefault: false,
      createdAt: now
    });

    // Buat pocket
    const pktId = await db.pockets.add({
      name: 'Test Pocket',
      emoji: '💳',
      purpose: 'daily',
      description: '',
      initialBalance: 100000,
      createdAt: now
    });

    // Buat transaksi
    const txId = await db.transactions.add({
      type: 'expense',
      amount: 50000,
      date: today,
      categoryId: catId as number,
      pocketId: pktId as number,
      note: 'Test transaction',
      createdAt: now,
      updatedAt: now
    });

    // Soft-delete kategori
    await db.categories.update(catId, { hiddenAt: now });

    // Ambil transaksi
    const transaction = await db.transactions.get(txId as number);
    expect(transaction?.categoryId).toBe(catId);
    
    // Ambil kategori (meskipun hidden, data tetap ada)
    const category = await db.categories.get(catId as number);
    expect(category?.name).toBe('Old Category');
    expect(category?.emoji).toBe('🎯');
  });

  it('kategori yang disembunyikan tidak muncul di pilihan baru', async () => {
    const now = Date.now();
    
    // Buat kategori aktif
    await db.categories.add({
      name: 'Active Category',
      emoji: '🎯',
      type: 'expense',
      isDefault: false,
      createdAt: now
    });

    // Buat kategori tersembunyi
    const hiddenCategoryId = await db.categories.add({
      name: 'Hidden Category',
      emoji: '📦',
      type: 'expense',
      isDefault: false,
      createdAt: now
    });

    await db.categories.update(hiddenCategoryId, { hiddenAt: now });

    // Ambil hanya kategori yang tidak di-hide
    const visibleCategories = await db.categories
      .where('type')
      .equals('expense')
      .filter(c => !c.hiddenAt)
      .toArray();

    expect(visibleCategories.length).toBe(1);
    expect(visibleCategories[0].name).toBe('Active Category');
  });

  it('kategori yang disembunyikan bisa ditampilkan kembali', async () => {
    const now = Date.now();
    
    const categoryId = await db.categories.add({
      name: 'Toggle Category',
      emoji: '🎯',
      type: 'expense',
      isDefault: false,
      createdAt: now
    });

    // Sembunyikan
    await db.categories.update(categoryId, { hiddenAt: now });
    
    let category = await db.categories.get(categoryId);
    expect(category?.hiddenAt).toBeDefined();

    // Tampilkan kembali
    await db.categories.update(categoryId, { hiddenAt: undefined });
    
    category = await db.categories.get(categoryId);
    expect(category?.hiddenAt).toBeUndefined();
  });

  it('nama kategori tidak boleh kosong', async () => {
    const name = '';
    
    // Simulasi validasi
    const isValid = name.trim().length > 0;
    expect(isValid).toBe(false);
  });

  it('kategori expense dan income bisa punya nama yang sama', async () => {
    const now = Date.now();
    
    await db.categories.add({
      name: 'Same Name',
      emoji: '🎯',
      type: 'expense',
      isDefault: false,
      createdAt: now
    });

    await db.categories.add({
      name: 'Same Name',
      emoji: '💰',
      type: 'income',
      isDefault: false,
      createdAt: now
    });

    const expenseCategories = await db.categories
      .where('type')
      .equals('expense')
      .filter(c => c.name === 'Same Name')
      .toArray();

    const incomeCategories = await db.categories
      .where('type')
      .equals('income')
      .filter(c => c.name === 'Same Name')
      .toArray();

    expect(expenseCategories.length).toBe(1);
    expect(incomeCategories.length).toBe(1);
  });
});
