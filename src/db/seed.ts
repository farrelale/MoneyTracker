import { db } from './schema';

export async function seedDatabase() {
  const now = Date.now();

  // Seed kategori bawaan - Pengeluaran & Pemasukan
  // Cek apakah sudah ada (termasuk yang dihapus/hidden)
  const expenseCategories = [
    { name: 'Makanan', emoji: '🍔', type: 'expense' as const },
    { name: 'Transportasi', emoji: '🚗', type: 'expense' as const },
    { name: 'Belanja', emoji: '🛒', type: 'expense' as const },
    { name: 'Tagihan', emoji: '💳', type: 'expense' as const },
    { name: 'Kesehatan', emoji: '🏥', type: 'expense' as const },
    { name: 'Hiburan', emoji: '🎬', type: 'expense' as const },
    { name: 'Lainnya', emoji: '📦', type: 'expense' as const }
  ];

  const incomeCategories = [
    { name: 'Gaji', emoji: '💼', type: 'income' as const },
    { name: 'Lainnya', emoji: '💰', type: 'income' as const }
  ];

  const allDefaultCategories = [...expenseCategories, ...incomeCategories];

  for (const cat of allDefaultCategories) {
    // Cek apakah kategori bawaan dengan nama ini sudah ada (termasuk yang hidden)
    const allCategories = await db.categories.toArray();
    const existing = allCategories.find(
      c => c.isDefault && c.type === cat.type && c.name === cat.name
    );

    if (!existing) {
      // Belum ada, buat baru
      await db.categories.add({
        name: cat.name,
        emoji: cat.emoji,
        type: cat.type,
        isDefault: true,
        createdAt: now
      });
    }
  }

  // Seed pocket "Cash" default (tujuan Daily, saldo 0)
  const existingPockets = await db.pockets.count();
  if (existingPockets === 0) {
    await db.pockets.add({
      name: 'Cash',
      emoji: '💵',
      purpose: 'daily',
      description: 'Uang tunai',
      initialBalance: 0,
      createdAt: now
    });
  }

  // Seed settings default (hanya jika belum ada)
  const currencySetting = await db.settings.get('currency');
  if (!currencySetting) {
    await db.settings.add({ key: 'currency', value: JSON.stringify('IDR'), updatedAt: now });
  }

  const periodSetting = await db.settings.get('periodStartDay');
  if (!periodSetting) {
    await db.settings.add({ key: 'periodStartDay', value: JSON.stringify(25), updatedAt: now });
  }

  const themeSetting = await db.settings.get('theme');
  if (!themeSetting) {
    await db.settings.add({ key: 'theme', value: JSON.stringify('system'), updatedAt: now });
  }
}
