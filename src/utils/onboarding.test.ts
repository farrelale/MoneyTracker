import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../db/schema';
import { isNewUser, shouldShowOnboarding } from './onboarding';

describe('isNewUser', () => {
  it('hanya pocket Cash otomatis dan tanpa transaksi = pengguna baru', () => {
    expect(isNewUser([{ name: 'Cash', purpose: 'daily' }], 0)).toBe(true);
  });

  it('tanpa pocket sama sekali = pengguna baru', () => {
    expect(isNewUser([], 0)).toBe(true);
  });

  it('ada transaksi = pengguna lama', () => {
    expect(isNewUser([{ name: 'Cash', purpose: 'daily' }], 1)).toBe(false);
  });

  it('ada pocket buatan sendiri = pengguna lama', () => {
    expect(isNewUser([{ name: 'Cash', purpose: 'daily' }, { name: 'BCA', purpose: 'daily' }], 0)).toBe(false);
  });

  it('Cash yang tujuannya diubah dianggap buatan pengguna', () => {
    expect(isNewUser([{ name: 'Cash', purpose: 'investment' }], 0)).toBe(false);
  });
});

describe('shouldShowOnboarding', () => {
  beforeEach(async () => {
    await db.settings.clear();
    await db.pockets.clear();
    await db.transactions.clear();
  });

  it('pengguna baru (hanya Cash otomatis) melihat onboarding', async () => {
    await db.pockets.add({ name: 'Cash', purpose: 'daily', createdAt: Date.now() } as any);
    expect(await shouldShowOnboarding()).toBe(true);
  });

  it('pengguna lama dengan transaksi tidak dipaksa, dan ditandai selesai', async () => {
    const pocketId = await db.pockets.add({ name: 'Cash', purpose: 'daily', createdAt: Date.now() } as any);
    await db.transactions.add({
      type: 'expense', amount: 1000, date: '2026-11-30', pocketId, categoryId: 1,
      createdAt: Date.now(), updatedAt: Date.now()
    } as any);
    expect(await shouldShowOnboarding()).toBe(false);
    expect((await db.settings.get('onboardingDone'))?.value).toBe('true');
  });

  it('transaksi yang sudah dihapus tidak dihitung', async () => {
    const pocketId = await db.pockets.add({ name: 'Cash', purpose: 'daily', createdAt: Date.now() } as any);
    await db.transactions.add({
      type: 'expense', amount: 1000, date: '2026-11-30', pocketId, categoryId: 1,
      deletedAt: Date.now(), createdAt: Date.now(), updatedAt: Date.now()
    } as any);
    expect(await shouldShowOnboarding()).toBe(true);
  });

  it('sudah selesai onboarding tidak tampil lagi', async () => {
    await db.settings.put({ key: 'onboardingDone', value: 'true', updatedAt: Date.now() } as any);
    expect(await shouldShowOnboarding()).toBe(false);
  });
});
