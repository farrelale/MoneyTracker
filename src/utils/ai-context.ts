import { db } from '../db/schema';
import { toLocalDateString } from './date';
import { Period } from './period';
import { getCategoryBreakdown, getPeriodSummary, getBalanceTrend } from './stats';

/**
 * Data konteks AI yang aman untuk dikirim
 * HANYA berisi angka ringkasan - TIDAK ADA catatan, foto, ID transaksi, atau tanggal spesifik
 */
export interface AiContext {
  currency: 'IDR' | 'USD';
  periodType: 'day' | 'week' | 'month' | 'year';
  periodLabel: string;
  summary: {
    totalIncome: number;
    totalExpense: number;
    netBalance: number;
    transactionCount: number;
  };
  categoryBreakdown: {
    categoryName: string;
    emoji: string;
    amount: number;
    percentage: number;
  }[];
  pocketBalances: {
    pocketName: string;
    balance: number;
  }[];
  trendData?: {
    periodLabel: string;
    income: number;
    expense: number;
    balance: number;
  }[];
}

/**
 * Build safe AI context dari data transaksi
 * WAJIB: tidak boleh mengandung catatan, foto, ID, atau tanggal spesifik transaksi
 */
export async function buildAiContext(
  period: Period,
  periodType: 'day' | 'week' | 'month' | 'year',
  periodLabel: string,
  includeTrend: boolean = false
): Promise<AiContext> {
  // Load currency setting
  const currencySetting = await db.settings.get('currency');
  const currency = (currencySetting?.value || 'IDR') as 'IDR' | 'USD';

  // Load period summary
  const summary = await getPeriodSummary(period);

  // Count transactions in period (excluding future dates and deleted)
  const today = toLocalDateString(new Date());
  const transactionCount = await db.transactions
    .where('date')
    .between(period.start, period.end, true, true)
    .and(tx => 
      tx.deletedAt === undefined &&
      tx.date <= today &&
      tx.type !== 'transfer'
    )
    .count();

  // Load category breakdown
  const categoryData = await getCategoryBreakdown(period, 'expense');

  // Load pocket balances
  const pockets = await db.pockets
    .filter(p => p.archivedAt === undefined)
    .toArray();

  // Calculate balance for each pocket
  const pocketBalances = await Promise.all(
    pockets.map(async (pocket) => {
      // Calculate from transactions
      const transactions = await db.transactions
        .filter(tx => 
          tx.deletedAt === undefined &&
          tx.date <= today
        )
        .toArray();

      let balance = pocket.initialBalance;

      transactions.forEach(tx => {
        if (tx.type === 'income' && tx.pocketId === pocket.id) {
          balance += tx.amount;
        } else if (tx.type === 'expense' && tx.pocketId === pocket.id) {
          balance -= tx.amount;
        } else if (tx.type === 'transfer') {
          if (tx.fromPocketId === pocket.id) balance -= tx.amount;
          if (tx.toPocketId === pocket.id) balance += tx.amount;
        }
      });

      return {
        pocketName: pocket.name,
        balance
      };
    })
  );

  // Load trend data if requested
  let trendData: AiContext['trendData'];
  if (includeTrend) {
    const periodStartSetting = await db.settings.get('periodStartDay');
    const startDay = periodStartSetting ? parseInt(periodStartSetting.value) : 25;
    
    const trends = await getBalanceTrend(6, startDay);
    trendData = trends.map(t => ({
      periodLabel: t.periodLabel,
      income: t.income,
      expense: t.expense,
      balance: t.balance
    }));
  }

  return {
    currency,
    periodType,
    periodLabel,
    summary: {
      totalIncome: summary.income,
      totalExpense: summary.expense,
      netBalance: summary.net,
      transactionCount
    },
    categoryBreakdown: categoryData.map(c => ({
      categoryName: c.categoryName,
      emoji: c.emoji,
      amount: c.amount,
      percentage: c.percentage
    })),
    pocketBalances,
    trendData
  };
}
