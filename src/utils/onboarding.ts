import { db } from '../db/schema';

interface PocketLike {
  name: string;
  purpose?: string;
  archivedAt?: number;
}

/**
 * Pocket "Cash" (tujuan daily) dibuat otomatis oleh seed. Itu BUKAN tanda
 * pengguna lama. Pengguna lama = ada transaksi, atau ada pocket lain.
 */
export function isNewUser(pockets: PocketLike[], activeTransactionCount: number): boolean {
  if (activeTransactionCount > 0) return false;
  const userPockets = pockets.filter(p => !(p.name === 'Cash' && (p.purpose ?? 'daily') === 'daily'));
  return userPockets.length === 0;
}

/** True bila layar onboarding harus tampil. Pengguna lama ditandai selesai. */
export async function shouldShowOnboarding(): Promise<boolean> {
  const done = await db.settings.get('onboardingDone');
  if (done?.value === 'true') return false;

  const pockets = await db.pockets.toArray();
  const txCount = await db.transactions.filter(tx => !tx.deletedAt).count();

  if (!isNewUser(pockets as PocketLike[], txCount)) {
    await db.settings.put({ key: 'onboardingDone', value: 'true', updatedAt: Date.now() } as any);
    return false;
  }
  return true;
}
