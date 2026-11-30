import { db } from '../db/schema';
import { Period } from './period';

export interface PocketPeriodData {
  endBalance: number;
  income: number;
  expense: number;
  changeFromPrevious: number;
  changePercentage: number;
}

/**
 * Hitung saldo akhir pocket pada akhir periode tertentu
 * Hanya menghitung transaksi sampai akhir periode (tidak termasuk transaksi masa depan)
 */
export async function calculatePocketEndBalance(
  pocketId: number,
  periodEnd: string
): Promise<number> {
  const transactions = await db.transactions
    .filter(tx => 
      !tx.deletedAt && 
      tx.date <= periodEnd &&
      (tx.pocketId === pocketId || 
       tx.fromPocketId === pocketId || 
       tx.toPocketId === pocketId)
    )
    .toArray();
  
  // Ambil saldo awal pocket
  const pocket = await db.pockets.get(pocketId);
  if (!pocket) return 0;
  
  let balance = pocket.initialBalance;
  
  for (const tx of transactions) {
    if (tx.type === 'income' && tx.pocketId === pocketId) {
      balance += tx.amount;
    } else if (tx.type === 'expense' && tx.pocketId === pocketId) {
      balance -= tx.amount;
    } else if (tx.type === 'transfer') {
      if (tx.fromPocketId === pocketId) {
        balance -= tx.amount;
      }
      if (tx.toPocketId === pocketId) {
        balance += tx.amount;
      }
    }
  }
  
  return balance;
}

/**
 * Hitung total income dan expense (termasuk transfer) untuk pocket dalam periode tertentu
 */
export async function calculatePocketPeriodFlow(
  pocketId: number,
  period: Period
): Promise<{ income: number; expense: number }> {
  const transactions = await db.transactions
    .filter(tx => 
      !tx.deletedAt && 
      tx.date >= period.start && 
      tx.date <= period.end
    )
    .toArray();
  
  let income = 0;
  let expense = 0;
  
  for (const tx of transactions) {
    if (tx.type === 'income' && tx.pocketId === pocketId) {
      income += tx.amount;
    } else if (tx.type === 'expense' && tx.pocketId === pocketId) {
      expense += tx.amount;
    } else if (tx.type === 'transfer') {
      if (tx.fromPocketId === pocketId) {
        expense += tx.amount; // Transfer keluar dihitung sebagai expense
      }
      if (tx.toPocketId === pocketId) {
        income += tx.amount; // Transfer masuk dihitung sebagai income
      }
    }
  }
  
  return { income, expense };
}

/**
 * Hitung data pocket untuk periode tertentu
 */
export async function getPocketPeriodData(
  pocketId: number,
  period: Period
): Promise<PocketPeriodData> {
  const endBalance = await calculatePocketEndBalance(pocketId, period.end);
  const { income, expense } = await calculatePocketPeriodFlow(pocketId, period);
  
  // Hitung saldo awal periode (saldo akhir periode sebelumnya)
  const periodStartDate = new Date(period.start);
  periodStartDate.setDate(periodStartDate.getDate() - 1);
  const prevPeriodEnd = periodStartDate.toISOString().split('T')[0];
  
  const startBalance = await calculatePocketEndBalance(pocketId, prevPeriodEnd);
  
  const changeFromPrevious = endBalance - startBalance;
  const changePercentage = startBalance !== 0 
    ? (changeFromPrevious / Math.abs(startBalance)) * 100 
    : 0;
  
  return {
    endBalance,
    income,
    expense,
    changeFromPrevious,
    changePercentage
  };
}

/**
 * Generate 6 periode terakhir untuk grafik tren
 */
export function getLast6Periods(currentPeriod: Period, startDay: number): Period[] {
  const periods: Period[] = [currentPeriod];
  
  for (let i = 1; i < 6; i++) {
    const prevStart = new Date(currentPeriod.start);
    prevStart.setMonth(prevStart.getMonth() - i);
    
    // Adjust untuk hari yang tidak valid (misal 31 Feb)
    const targetMonth = prevStart.getMonth();
    const testDate = new Date(prevStart.getFullYear(), targetMonth, startDay);
    
    if (testDate.getMonth() !== targetMonth) {
      // Tanggal tidak valid, gunakan hari terakhir bulan
      prevStart.setDate(0);
    } else {
      prevStart.setDate(startDay);
    }
    
    const prevEnd = new Date(prevStart);
    prevEnd.setMonth(prevEnd.getMonth() + 1);
    prevEnd.setDate(prevEnd.getDate() - 1);
    
    periods.unshift({
      start: prevStart.toISOString().split('T')[0],
      end: prevEnd.toISOString().split('T')[0]
    });
  }
  
  return periods;
}

/**
 * Generate 6 periode minggu terakhir
 */
export function getLast6Weeks(currentWeek: Period): Period[] {
  const periods: Period[] = [currentWeek];
  
  for (let i = 1; i < 6; i++) {
    const prevStart = new Date(currentWeek.start);
    prevStart.setDate(prevStart.getDate() - (7 * i));
    
    const prevEnd = new Date(prevStart);
    prevEnd.setDate(prevStart.getDate() + 6);
    
    periods.unshift({
      start: prevStart.toISOString().split('T')[0],
      end: prevEnd.toISOString().split('T')[0]
    });
  }
  
  return periods;
}

/**
 * Generate 6 tahun terakhir
 */
export function getLast6Years(currentYear: number): Period[] {
  const periods: Period[] = [];
  
  for (let i = 5; i >= 0; i--) {
    const year = currentYear - i;
    periods.push({
      start: `${year}-01-01`,
      end: `${year}-12-31`
    });
  }
  
  return periods;
}

/**
 * Ambil transaksi pocket untuk periode tertentu (tidak termasuk masa depan dan soft-delete)
 */
export async function getPocketTransactions(
  pocketId: number,
  period: Period
): Promise<any[]> {
  const today = new Date().toISOString().split('T')[0];
  const endDate = period.end > today ? today : period.end;
  
  const transactions = await db.transactions
    .filter(tx => 
      !tx.deletedAt && 
      tx.date >= period.start && 
      tx.date <= endDate &&
      (tx.pocketId === pocketId || 
       tx.fromPocketId === pocketId || 
       tx.toPocketId === pocketId)
    )
    .toArray();
  
  return transactions;
}
