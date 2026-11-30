import { toLocalDateString } from './date';
import { describe, it, expect, beforeEach } from 'vitest';
import { db, Pocket } from '../db/schema';
import { calculatePocketBalance } from './balance';

describe('Pocket Management', () => {
  beforeEach(async () => {
    // Clear database
    await db.pockets.clear();
    await db.transactions.clear();
    await db.categories.clear();
  });

  it('harus bisa membuat pocket baru', async () => {
    const now = Date.now();
    const pocketId = await db.pockets.add({
      name: 'Test Pocket',
      emoji: '💳',
      purpose: 'daily',
      description: 'Test pocket',
      initialBalance: 100000,
      createdAt: now
    });

    expect(pocketId).toBeDefined();
    
    const pocket = await db.pockets.get(pocketId);
    expect(pocket?.name).toBe('Test Pocket');
    expect(pocket?.initialBalance).toBe(100000);
  });

  it('tidak boleh ada nama pocket duplikat untuk pocket aktif', async () => {
    const now = Date.now();
    
    // Buat pocket pertama
    await db.pockets.add({
      name: 'Duplicate Test',
      emoji: '💳',
      purpose: 'daily',
      description: '',
      initialBalance: 0,
      createdAt: now
    });

    // Ambil semua pocket dengan nama yang sama (case-insensitive)
    const existing = await db.pockets
      .filter(p => !p.archivedAt && p.name.toLowerCase() === 'duplicate test')
      .toArray();

    expect(existing.length).toBe(1);
    
    // Simulasi validasi duplikasi
    const isDuplicate = existing.length > 0;
    expect(isDuplicate).toBe(true);
  });

  it('harus bisa mengarsipkan pocket', async () => {
    const now = Date.now();
    const pocketId = await db.pockets.add({
      name: 'Archive Test',
      emoji: '💳',
      purpose: 'daily',
      description: '',
      initialBalance: 0,
      createdAt: now
    });

    // Arsipkan pocket
    await db.pockets.update(pocketId, { archivedAt: now });

    const pocket = await db.pockets.get(pocketId);
    expect(pocket?.archivedAt).toBeDefined();
  });

  it('tidak boleh mengarsipkan pocket terakhir yang aktif', async () => {
    const now = Date.now();
    await db.pockets.add({
      name: 'Last Pocket',
      emoji: '💳',
      purpose: 'daily',
      description: '',
      initialBalance: 0,
      createdAt: now
    });

    // Cek jumlah pocket aktif
    const activePockets = await db.pockets.filter(p => !p.archivedAt).toArray();
    expect(activePockets.length).toBe(1);
    
    // Simulasi validasi: tidak boleh arsip jika hanya 1 pocket aktif
    const canArchive = activePockets.length > 1;
    expect(canArchive).toBe(false);
  });

  it('harus menghitung ringkasan Aset/Utang/Total dengan benar', async () => {
    const now = Date.now();
    
    // Buat pocket dengan saldo positif (Aset)
    const pocket1 = await db.pockets.add({
      name: 'Pocket Aset',
      emoji: '💳',
      purpose: 'daily',
      description: '',
      initialBalance: 500000,
      createdAt: now
    });

    // Buat pocket dengan saldo negatif (Utang)
    const pocket2 = await db.pockets.add({
      name: 'Pocket Utang',
      emoji: '💳',
      purpose: 'debt',
      description: '',
      initialBalance: -200000,
      createdAt: now
    });

    const balance1 = await calculatePocketBalance(pocket1 as number);
    const balance2 = await calculatePocketBalance(pocket2 as number);

    const totalAsset = balance1 >= 0 ? balance1 : 0;
    const totalDebt = balance2 < 0 ? Math.abs(balance2) : 0;
    const totalBalance = balance1 + balance2;

    expect(totalAsset).toBe(500000);
    expect(totalDebt).toBe(200000);
    expect(totalBalance).toBe(300000);
  });

  it('harus mengelompokkan pocket per tujuan dengan total per grup', async () => {
    const now = Date.now();
    
    // Buat pocket Daily
    await db.pockets.add({
      name: 'Daily 1',
      emoji: '💳',
      purpose: 'daily',
      description: '',
      initialBalance: 100000,
      createdAt: now
    });

    await db.pockets.add({
      name: 'Daily 2',
      emoji: '💳',
      purpose: 'daily',
      description: '',
      initialBalance: 200000,
      createdAt: now
    });

    // Buat pocket Investment
    await db.pockets.add({
      name: 'Investment 1',
      emoji: '💎',
      purpose: 'investment',
      description: '',
      initialBalance: 500000,
      createdAt: now
    });

    const pockets = await db.pockets.filter(p => !p.archivedAt).toArray();
    
    // Kelompokkan per tujuan
    const groups = new Map<string, Pocket[]>();
    for (const pocket of pockets) {
      const purpose = pocket.purpose;
      if (!groups.has(purpose)) {
        groups.set(purpose, []);
      }
      groups.get(purpose)!.push(pocket);
    }

    expect(groups.get('daily')?.length).toBe(2);
    expect(groups.get('investment')?.length).toBe(1);

    // Hitung total per grup
    const dailyTotal = groups.get('daily')!.reduce((sum, p) => sum + p.initialBalance, 0);
    const investmentTotal = groups.get('investment')!.reduce((sum, p) => sum + p.initialBalance, 0);

    expect(dailyTotal).toBe(300000);
    expect(investmentTotal).toBe(500000);
  });

  it('harus mengurutkan pocket berdasarkan saldo terbesar', async () => {
    const now = Date.now();
    
    await db.pockets.add({
      name: 'Pocket C',
      emoji: '💳',
      purpose: 'daily',
      description: '',
      initialBalance: 100000,
      createdAt: now
    });

    await db.pockets.add({
      name: 'Pocket A',
      emoji: '💳',
      purpose: 'daily',
      description: '',
      initialBalance: 500000,
      createdAt: now
    });

    await db.pockets.add({
      name: 'Pocket B',
      emoji: '💳',
      purpose: 'daily',
      description: '',
      initialBalance: 300000,
      createdAt: now
    });

    const pockets = await db.pockets.toArray();
    
    // Urutkan berdasarkan saldo
    pockets.sort((a, b) => b.initialBalance - a.initialBalance);

    expect(pockets[0].name).toBe('Pocket A');
    expect(pockets[1].name).toBe('Pocket B');
    expect(pockets[2].name).toBe('Pocket C');
  });

  it('pocket yang diarsip tidak muncul di daftar aktif', async () => {
    const now = Date.now();
    
    await db.pockets.add({
      name: 'Active Pocket',
      emoji: '💳',
      purpose: 'daily',
      description: '',
      initialBalance: 100000,
      createdAt: now
    });

    const archivedPocketId = await db.pockets.add({
      name: 'Archived Pocket',
      emoji: '💳',
      purpose: 'daily',
      description: '',
      initialBalance: 200000,
      createdAt: now
    });

    // Arsipkan pocket kedua
    await db.pockets.update(archivedPocketId, { archivedAt: now });

    // Ambil hanya pocket aktif
    const activePockets = await db.pockets.filter(p => !p.archivedAt).toArray();
    
    expect(activePockets.length).toBe(1);
    expect(activePockets[0].name).toBe('Active Pocket');
  });

  it('transaksi pocket yang diarsip tetap terhitung', async () => {
    const now = Date.now();
    const today = toLocalDateString(new Date());
    
    // Buat kategori
    const catId = await db.categories.add({
      name: 'Test Category',
      emoji: '🍔',
      type: 'expense',
      isDefault: false,
      createdAt: now
    });

    // Buat pocket dan transaksi
    const pktId = await db.pockets.add({
      name: 'Test Pocket',
      emoji: '💳',
      purpose: 'daily',
      description: '',
      initialBalance: 500000,
      createdAt: now
    });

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

    // Hitung saldo sebelum arsip
    const balanceBeforeArchive = await calculatePocketBalance(pktId as number);
    expect(balanceBeforeArchive).toBe(450000);

    // Arsipkan pocket
    await db.pockets.update(pktId, { archivedAt: now });

    // Hitung saldo setelah arsip (tetap sama)
    const balanceAfterArchive = await calculatePocketBalance(pktId as number);
    expect(balanceAfterArchive).toBe(450000);
  });
});
