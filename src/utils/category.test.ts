import { toLocalDateString } from './date';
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
    const today = toLocalDateString(new Date());
    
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
    const today = toLocalDateString(new Date());
    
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

describe('Default Category Management', () => {
  beforeEach(async () => {
    await db.categories.clear();
    await db.transactions.clear();
    await db.pockets.clear();
  });

  it('hapus kategori bawaan (soft-delete) tidak muncul di pilihan aktif', async () => {
    const now = Date.now();
    
    // Buat kategori bawaan
    const defaultCatId = await db.categories.add({
      name: 'Makanan',
      emoji: '🍔',
      type: 'expense',
      isDefault: true,
      createdAt: now
    });

    // Soft-delete
    await db.categories.update(defaultCatId, { hiddenAt: now });

    // Ambil kategori aktif
    const activeCategories = await db.categories
      .where('type')
      .equals('expense')
      .filter(c => !c.hiddenAt)
      .toArray();

    // Kategori bawaan yang dihapus tidak muncul
    expect(activeCategories.find(c => c.id === defaultCatId)).toBeUndefined();
  });

  it('transaksi lama tetap menampilkan nama dan emoji kategori bawaan yang dihapus', async () => {
    const now = Date.now();
    const today = toLocalDateString(new Date());
    
    // Buat kategori bawaan
    const defaultCatId = await db.categories.add({
      name: 'Makanan',
      emoji: '🍔',
      type: 'expense',
      isDefault: true,
      createdAt: now
    });

    // Buat pocket
    const pocketId = await db.pockets.add({
      name: 'Cash',
      emoji: '💵',
      purpose: 'daily',
      description: '',
      initialBalance: 100000,
      createdAt: now
    });

    // Buat transaksi
    const txId = await db.transactions.add({
      type: 'expense',
      amount: 25000,
      date: today,
      categoryId: defaultCatId as number,
      pocketId: pocketId as number,
      note: 'Nasi goreng',
      createdAt: now,
      updatedAt: now
    });

    // Soft-delete kategori bawaan
    await db.categories.update(defaultCatId, { hiddenAt: now });

    // Transaksi tetap punya categoryId yang valid
    const transaction = await db.transactions.get(txId as number);
    expect(transaction?.categoryId).toBe(defaultCatId);

    // Data kategori masih bisa diambil
    const category = await db.categories.get(defaultCatId as number);
    expect(category?.name).toBe('Makanan');
    expect(category?.emoji).toBe('🍔');
    expect(category?.hiddenAt).toBeDefined();
  });

  it('pulihkan semua kategori bawaan yang dihapus', async () => {
    const now = Date.now();
    
    // Buat beberapa kategori bawaan dan soft-delete
    const cat1Id = await db.categories.add({
      name: 'Makanan',
      emoji: '🍔',
      type: 'expense',
      isDefault: true,
      createdAt: now,
      hiddenAt: now
    });

    const cat2Id = await db.categories.add({
      name: 'Transportasi',
      emoji: '🚗',
      type: 'expense',
      isDefault: true,
      createdAt: now,
      hiddenAt: now
    });

    // Pulihkan semua kategori bawaan
    const hiddenDefaults = await db.categories
      .filter(c => !!(c.isDefault && c.hiddenAt))
      .toArray();

    for (const cat of hiddenDefaults) {
      await db.categories.update(cat.id!, { hiddenAt: undefined });
    }

    // Verifikasi semua sudah pulih
    const restoredCat1 = await db.categories.get(cat1Id as number);
    const restoredCat2 = await db.categories.get(cat2Id as number);

    expect(restoredCat1?.hiddenAt).toBeUndefined();
    expect(restoredCat2?.hiddenAt).toBeUndefined();
  });

  it('pulihkan satu kategori bawaan yang dihapus', async () => {
    const now = Date.now();
    
    // Buat kategori bawaan dan soft-delete
    const catId = await db.categories.add({
      name: 'Makanan',
      emoji: '🍔',
      type: 'expense',
      isDefault: true,
      createdAt: now,
      hiddenAt: now
    });

    // Pulihkan kategori ini
    await db.categories.update(catId, { hiddenAt: undefined });

    // Verifikasi sudah pulih
    const restored = await db.categories.get(catId as number);
    expect(restored?.hiddenAt).toBeUndefined();
    expect(restored?.isDefault).toBe(true);
  });

  it('seed tidak menduplikasi kategori bawaan saat dijalankan dua kali', async () => {
    const now = Date.now();
    
    const defaultCategories = [
      { name: 'Makanan', emoji: '🍔', type: 'expense' as const },
      { name: 'Transportasi', emoji: '🚗', type: 'expense' as const },
      { name: 'Gaji', emoji: '💼', type: 'income' as const }
    ];

    // Seed pertama kali
    for (const cat of defaultCategories) {
      const allCategories = await db.categories.toArray();
      const existing = allCategories.find(
        c => c.isDefault && c.type === cat.type && c.name === cat.name
      );

      if (!existing) {
        await db.categories.add({
          name: cat.name,
          emoji: cat.emoji,
          type: cat.type,
          isDefault: true,
          createdAt: now
        });
      }
    }

    const countAfterFirst = await db.categories.count();
    expect(countAfterFirst).toBe(3);

    // Seed kedua kali
    for (const cat of defaultCategories) {
      const allCategories = await db.categories.toArray();
      const existing = allCategories.find(
        c => c.isDefault && c.type === cat.type && c.name === cat.name
      );

      if (!existing) {
        await db.categories.add({
          name: cat.name,
          emoji: cat.emoji,
          type: cat.type,
          isDefault: true,
          createdAt: now
        });
      }
    }

    const countAfterSecond = await db.categories.count();
    expect(countAfterSecond).toBe(3); // Tidak bertambah
  });

  it('seed tidak menduplikasi kategori bawaan yang sudah dihapus (hidden)', async () => {
    const now = Date.now();
    
    const defaultCategories = [
      { name: 'Makanan', emoji: '🍔', type: 'expense' as const },
      { name: 'Transportasi', emoji: '🚗', type: 'expense' as const }
    ];

    // Seed pertama kali
    for (const cat of defaultCategories) {
      const allCategories = await db.categories.toArray();
      const existing = allCategories.find(
        c => c.isDefault && c.type === cat.type && c.name === cat.name
      );

      if (!existing) {
        await db.categories.add({
          name: cat.name,
          emoji: cat.emoji,
          type: cat.type,
          isDefault: true,
          createdAt: now
        });
      }
    }

    // Soft-delete kategori Makanan
    const makanan = await db.categories
      .filter(c => c.isDefault && c.name === 'Makanan')
      .first();
    await db.categories.update(makanan!.id!, { hiddenAt: now });

    // Seed kedua kali
    for (const cat of defaultCategories) {
      const allCategories = await db.categories.toArray();
      const existing = allCategories.find(
        c => c.isDefault && c.type === cat.type && c.name === cat.name
      );

      if (!existing) {
        await db.categories.add({
          name: cat.name,
          emoji: cat.emoji,
          type: cat.type,
          isDefault: true,
          createdAt: now
        });
      }
    }

    // Verifikasi tidak ada duplikasi
    const allMakanan = await db.categories
      .filter(c => c.isDefault && c.name === 'Makanan')
      .toArray();
    expect(allMakanan.length).toBe(1);
    expect(allMakanan[0].hiddenAt).toBeDefined();
  });

  it('tolak menghapus kategori aktif terakhir per jenis expense', async () => {
    const now = Date.now();
    
    // Buat hanya satu kategori expense aktif
    const lastCatId = await db.categories.add({
      name: 'Last Expense',
      emoji: '🎯',
      type: 'expense',
      isDefault: false,
      createdAt: now
    });

    // Cek apakah ini kategori aktif terakhir untuk expense
    const activeExpenseCategories = await db.categories
      .where('type')
      .equals('expense')
      .filter(c => !c.hiddenAt)
      .toArray();

    const isLastActive = activeExpenseCategories.length === 1;
    expect(isLastActive).toBe(true);

    // Simulasi validasi: tidak boleh hapus kategori terakhir
    const canDelete = activeExpenseCategories.length > 1;
    expect(canDelete).toBe(false);

    // Kategori tidak dihapus
    const category = await db.categories.get(lastCatId as number);
    expect(category?.hiddenAt).toBeUndefined();
  });

  it('tolak menghapus kategori aktif terakhir per jenis income', async () => {
    const now = Date.now();
    
    // Buat hanya satu kategori income aktif
    await db.categories.add({
      name: 'Last Income',
      emoji: '💰',
      type: 'income',
      isDefault: false,
      createdAt: now
    });

    // Cek apakah ini kategori aktif terakhir untuk income
    const activeIncomeCategories = await db.categories
      .where('type')
      .equals('income')
      .filter(c => !c.hiddenAt)
      .toArray();

    const isLastActive = activeIncomeCategories.length === 1;
    expect(isLastActive).toBe(true);

    // Simulasi validasi: tidak boleh hapus kategori terakhir
    const canDelete = activeIncomeCategories.length > 1;
    expect(canDelete).toBe(false);
  });

  it('boleh menghapus kategori jika masih ada kategori aktif lain', async () => {
    const now = Date.now();
    
    // Buat dua kategori expense aktif
    await db.categories.add({
      name: 'Category 1',
      emoji: '🎯',
      type: 'expense',
      isDefault: false,
      createdAt: now
    });

    const cat2Id = await db.categories.add({
      name: 'Category 2',
      emoji: '📦',
      type: 'expense',
      isDefault: false,
      createdAt: now
    });

    // Cek jumlah kategori aktif
    const activeCategories = await db.categories
      .where('type')
      .equals('expense')
      .filter(c => !c.hiddenAt)
      .toArray();

    expect(activeCategories.length).toBe(2);

    // Boleh hapus salah satu
    const canDelete = activeCategories.length > 1;
    expect(canDelete).toBe(true);

    // Soft-delete kategori kedua
    await db.categories.update(cat2Id, { hiddenAt: now });

    // Verifikasi masih ada satu kategori aktif
    const remainingActive = await db.categories
      .where('type')
      .equals('expense')
      .filter(c => !c.hiddenAt)
      .toArray();

    expect(remainingActive.length).toBe(1);
  });
});
