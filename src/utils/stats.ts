import { db } from '../db/schema';
import { Period } from './period';

export interface CategorySpending {
  categoryId: number;
  categoryName: string;
  emoji: string;
  amount: number;
  percentage: number;
}

export interface DailyTotal {
  date: string; // 'YYYY-MM-DD'
  income: number;
  expense: number;
}

export interface BucketedTotal {
  label: string; // Label untuk tampilan (Sen, Sel, ..., Jan, Feb, dst)
  income: number;
  expense: number;
  barIndex?: number; // Index untuk mapping klik batang ke bulan (hanya untuk year)
}

export interface TrendPoint {
  periodLabel: string; // 'Nov 2026'
  endDate: string; // '2026-11-27'
  income: number;
  expense: number;
  balance: number;
}

export type PeriodType = 'day' | 'week' | 'month' | 'year';

/**
 * Agregasi pengeluaran per kategori untuk donut chart
 * Maks 7 kategori + "Lainnya"
 */
export async function getCategoryBreakdown(
  period: Period,
  type: 'income' | 'expense' = 'expense'
): Promise<CategorySpending[]> {
  const today = new Date().toISOString().split('T')[0];
  
  const transactions = await db.transactions
    .where('date')
    .between(period.start, period.end, true, true)
    .and(tx => 
      tx.type === type && 
      tx.deletedAt === undefined &&
      tx.date <= today
    )
    .toArray();
  
  if (transactions.length === 0) return [];
  
  // Group by category
  const categoryMap = new Map<number, number>();
  transactions.forEach(tx => {
    const current = categoryMap.get(tx.categoryId) || 0;
    categoryMap.set(tx.categoryId, current + tx.amount);
  });
  
  // Get category details
  const categories = await db.categories.toArray();
  const categoryDetails = new Map(categories.map(c => [c.id!, c]));
  
  // Calculate total
  const total = Array.from(categoryMap.values()).reduce((sum, val) => sum + val, 0);
  
  // Create breakdown
  const breakdown: CategorySpending[] = Array.from(categoryMap.entries())
    .map(([categoryId, amount]) => {
      const category = categoryDetails.get(categoryId);
      return {
        categoryId,
        categoryName: category?.name || 'Unknown',
        emoji: category?.emoji || '📦',
        amount,
        percentage: total === 0 ? 0 : (amount / total) * 100
      };
    })
    .sort((a, b) => b.amount - a.amount);
  
  // Keep top 7, combine rest into "Lainnya"
  if (breakdown.length > 7) {
    const top7 = breakdown.slice(0, 7);
    const others = breakdown.slice(7);
    const othersTotal = others.reduce((sum, item) => sum + item.amount, 0);
    
    if (othersTotal > 0) {
      top7.push({
        categoryId: -1, // special ID for "Lainnya"
        categoryName: 'Lainnya',
        emoji: '📦',
        amount: othersTotal,
        percentage: total === 0 ? 0 : (othersTotal / total) * 100
      });
    }
    
    return top7;
  }
  
  return breakdown;
}

/**
 * Agregasi total masuk/keluar per hari untuk bar chart
 */
export async function getDailyTotals(period: Period): Promise<DailyTotal[]> {
  const today = new Date().toISOString().split('T')[0];
  
  const transactions = await db.transactions
    .where('date')
    .between(period.start, period.end, true, true)
    .and(tx => 
      tx.deletedAt === undefined &&
      tx.date <= today &&
      tx.type !== 'transfer' // exclude transfer
    )
    .toArray();
  
  // Group by date
  const dateMap = new Map<string, { income: number; expense: number }>();
  
  transactions.forEach(tx => {
    const current = dateMap.get(tx.date) || { income: 0, expense: 0 };
    if (tx.type === 'income') {
      current.income += tx.amount;
    } else if (tx.type === 'expense') {
      current.expense += tx.amount;
    }
    dateMap.set(tx.date, current);
  });
  
  // Create array of all dates in period
  const start = new Date(period.start);
  const end = new Date(period.end);
  const result: DailyTotal[] = [];
  
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dateStr = d.toISOString().split('T')[0];
    const data = dateMap.get(dateStr) || { income: 0, expense: 0 };
    result.push({
      date: dateStr,
      income: data.income,
      expense: data.expense
    });
  }
  
  return result;
}

/**
 * Agregasi total masuk/keluar per bucket sesuai jenis periode
 * - Hari: 1 kelompok (total hari)
 * - Minggu: 7 batang per hari (Sen-Min)
 * - Bulan: per hari (~30 batang)
 * - Tahun: 12 batang per bulan MoniKu (mengikuti periodStartDay)
 */
export async function getBucketedTotals(
  period: Period,
  periodType: PeriodType,
  startDay: number
): Promise<BucketedTotal[]> {
  const today = new Date().toISOString().split('T')[0];
  
  const transactions = await db.transactions
    .where('date')
    .between(period.start, period.end, true, true)
    .and(tx => 
      tx.deletedAt === undefined &&
      tx.date <= today &&
      tx.type !== 'transfer' // exclude transfer
    )
    .toArray();
  
  if (periodType === 'day') {
    // 1 kelompok: total hari ini
    let income = 0;
    let expense = 0;
    
    transactions.forEach(tx => {
      if (tx.type === 'income') income += tx.amount;
      else if (tx.type === 'expense') expense += tx.amount;
    });
    
    return [{
      label: 'Hari Ini',
      income,
      expense
    }];
  }
  
  if (periodType === 'week') {
    // 7 batang: Sen-Min
    const dayLabels = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const dayMap = new Map<number, { income: number; expense: number }>();
    
    transactions.forEach(tx => {
      const txDate = new Date(tx.date);
      const dayOfWeek = txDate.getDay();
      const current = dayMap.get(dayOfWeek) || { income: 0, expense: 0 };
      
      if (tx.type === 'income') current.income += tx.amount;
      else if (tx.type === 'expense') current.expense += tx.amount;
      
      dayMap.set(dayOfWeek, current);
    });
    
    // Buat 7 batang: Senin (1) sampai Minggu (0)
    const result: BucketedTotal[] = [];
    for (let i = 1; i <= 7; i++) {
      const dayIndex = i % 7;
      const data = dayMap.get(dayIndex) || { income: 0, expense: 0 };
      result.push({
        label: dayLabels[dayIndex],
        income: data.income,
        expense: data.expense
      });
    }
    
    return result;
  }
  
  if (periodType === 'month') {
    // Per hari (~30 batang)
    // Gunakan getDailyTotals yang sudah ada
    const dailyTotals = await getDailyTotals(period);
    
    // Konversi ke BucketedTotal dengan label tanggal
    return dailyTotals.map(dt => {
      const date = new Date(dt.date);
      const day = date.getDate();
      
      return {
        label: day.toString(),
        income: dt.income,
        expense: dt.expense
      };
    });
  }
  
  if (periodType === 'year') {
    // 12 batang: per bulan MoniKu (ikut startDay)
    const yearStart = new Date(period.start).getFullYear();
    const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    
    // Hitung 12 periode bulan MoniKu
    const monthPeriods: Period[] = [];
    
    // Tentukan bulan mulai periode tahun (dari startDay tahun ini)
    let currentDate = new Date(yearStart, 0, startDay);
    if (currentDate.getDate() !== startDay) {
      // Handle tanggal invalid
      currentDate = new Date(yearStart, 1, 0);
    }
    
    for (let i = 0; i < 12; i++) {
      const periodStart = new Date(currentDate);
      
      const periodEnd = new Date(periodStart);
      periodEnd.setMonth(periodEnd.getMonth() + 1);
      periodEnd.setDate(periodEnd.getDate() - 1);
      
      monthPeriods.push({
        start: periodStart.toISOString().split('T')[0],
        end: periodEnd.toISOString().split('T')[0]
      });
      
      currentDate.setMonth(currentDate.getMonth() + 1);
    }
    
    // Hitung total per bulan
    const result: BucketedTotal[] = [];
    
    for (let i = 0; i < 12; i++) {
      const monthPeriod = monthPeriods[i];
      const monthTransactions = transactions.filter(tx => 
        tx.date >= monthPeriod.start && tx.date <= monthPeriod.end
      );
      
      let income = 0;
      let expense = 0;
      
      monthTransactions.forEach(tx => {
        if (tx.type === 'income') income += tx.amount;
        else if (tx.type === 'expense') expense += tx.amount;
      });
      
      // Ambil bulan dari periodStart untuk label
      const monthIndex = new Date(monthPeriod.start).getMonth();
      
      result.push({
        label: monthLabels[monthIndex],
        income,
        expense,
        barIndex: i // Untuk mapping klik batang ke offset bulan
      });
    }
    
    return result;
  }
  
  return [];
}

/**
 * Hitung tren 6 periode bulanan terakhir untuk line chart
 */
export async function getBalanceTrend(
  periods: number = 6,
  startDay: number
): Promise<TrendPoint[]> {
  const trends: TrendPoint[] = [];
  const today = new Date();
  
  for (let i = periods - 1; i >= 0; i--) {
    const periodStart = new Date(today.getFullYear(), today.getMonth() - i, startDay);
    
    // Handle invalid dates (e.g., Feb 31 -> last day of Feb)
    if (periodStart.getDate() !== startDay) {
      periodStart.setDate(0); // Set to last day of previous month
      periodStart.setDate(periodStart.getDate() + 1); // Move to first day of target month
      periodStart.setMonth(periodStart.getMonth(), 0); // Set to last day
    }
    
    let periodEnd = new Date(periodStart);
    periodEnd.setMonth(periodEnd.getMonth() + 1);
    periodEnd.setDate(periodEnd.getDate() - 1);
    
    // If period hasn't ended, use today as end date
    if (periodEnd > today) periodEnd = new Date(today);
    
    const endDateStr = periodEnd.toISOString().split('T')[0];
    
    // Calculate total income and expense up to end date
    const transactions = await db.transactions
      .where('date')
      .belowOrEqual(endDateStr)
      .and(tx => 
        tx.deletedAt === undefined &&
        tx.type !== 'transfer'
      )
      .toArray();
    
    let totalIncome = 0;
    let totalExpense = 0;
    
    transactions.forEach(tx => {
      if (tx.type === 'income') totalIncome += tx.amount;
      if (tx.type === 'expense') totalExpense += tx.amount;
    });
    
    const balance = totalIncome - totalExpense;
    
    trends.push({
      periodLabel: periodStart.toLocaleDateString('id-ID', { 
        month: 'short', 
        year: 'numeric' 
      }),
      endDate: endDateStr,
      income: totalIncome,
      expense: totalExpense,
      balance
    });
  }
  
  return trends;
}

/**
 * Hitung total income dan expense untuk periode
 */
export async function getPeriodSummary(period: Period): Promise<{
  income: number;
  expense: number;
  net: number;
}> {
  const today = new Date().toISOString().split('T')[0];
  
  const transactions = await db.transactions
    .where('date')
    .between(period.start, period.end, true, true)
    .and(tx => 
      tx.deletedAt === undefined &&
      tx.date <= today &&
      tx.type !== 'transfer'
    )
    .toArray();
  
  let income = 0;
  let expense = 0;
  
  transactions.forEach(tx => {
    if (tx.type === 'income') income += tx.amount;
    if (tx.type === 'expense') expense += tx.amount;
  });
  
  return { income, expense, net: income - expense };
}

/**
 * Generate periode berdasarkan tipe dan offset
 * offset: 0 = periode ini, -1 = periode lalu, 1 = periode depan
 */
export function getPeriodByType(
  type: PeriodType,
  offset: number = 0,
  startDay: number = 1
): Period {
  const today = new Date();
  
  switch (type) {
    case 'day': {
      const target = new Date(today);
      target.setDate(target.getDate() + offset);
      const dateStr = target.toISOString().split('T')[0];
      return { start: dateStr, end: dateStr };
    }
    
    case 'week': {
      const target = new Date(today);
      target.setDate(target.getDate() + (offset * 7));
      
      const dayOfWeek = target.getDay();
      const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      
      const monday = new Date(target);
      monday.setDate(target.getDate() + diff);
      
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      
      return {
        start: monday.toISOString().split('T')[0],
        end: sunday.toISOString().split('T')[0]
      };
    }
    
    case 'month': {
      const targetMonth = today.getMonth() + offset;
      const year = today.getFullYear() + Math.floor(targetMonth / 12);
      const month = ((targetMonth % 12) + 12) % 12;
      const day = today.getDate();
      
      let periodStart: Date;
      
      if (day >= startDay) {
        periodStart = new Date(year, month, startDay);
      } else {
        periodStart = new Date(year, month - 1, startDay);
      }
      
      // Handle invalid dates
      if (periodStart.getDate() !== startDay) {
        periodStart = new Date(periodStart.getFullYear(), periodStart.getMonth() + 1, 0);
      }
      
      const periodEnd = new Date(periodStart);
      periodEnd.setMonth(periodEnd.getMonth() + 1);
      periodEnd.setDate(periodEnd.getDate() - 1);
      
      return {
        start: periodStart.toISOString().split('T')[0],
        end: periodEnd.toISOString().split('T')[0]
      };
    }
    
    case 'year': {
      const year = today.getFullYear() + offset;
      return {
        start: `${year}-01-01`,
        end: `${year}-12-31`
      };
    }
  }
}
