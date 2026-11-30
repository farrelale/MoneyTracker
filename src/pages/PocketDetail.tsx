import { useState, useEffect, useRef } from 'preact/hooks';
import { route } from 'preact-router';
import { db, Pocket, Transaction } from '../db/schema';
import { formatNumber } from '../utils/calculator';
import { getSetting } from '../db/settings';
import { 
  getPocketPeriodData, 
  calculatePocketEndBalance,
  getPocketTransactions 
} from '../utils/pocket-detail';
import { 
  getCurrentPeriod, 
  getCurrentWeek, 
  getCurrentYear,
  getNextPeriod,
  getPrevPeriod,
  formatPeriodLabel,
  Period 
} from '../utils/period';

interface RouteProps {
  path?: string;
  id?: string;
}

type PeriodType = 'week' | 'month' | 'year';
type TransactionFilter = 'all' | 'income' | 'expense' | 'transfer';

interface TransactionGroup {
  date: string;
  label: string;
  transactions: TransactionWithDetails[];
  total: number;
}

interface TransactionWithDetails extends Transaction {
  categoryName?: string;
  categoryEmoji?: string;
  fromPocketName?: string;
  toPocketName?: string;
}

export function PocketDetail(props: RouteProps) {
  const pocketId = props.id ? parseInt(props.id) : 0;
  
  // Data pocket
  const [pocket, setPocket] = useState<Pocket | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Filter periode
  const [periodType, setPeriodType] = useState<PeriodType>('month');
  const [currentPeriod, setCurrentPeriod] = useState<Period>({ start: '', end: '' });
  const [periodStartDay, setPeriodStartDay] = useState(25);
  
  // Data periode
  const [endBalance, setEndBalance] = useState(0);
  const [changeFromPrevious, setChangeFromPrevious] = useState(0);
  const [income, setIncome] = useState(0);
  const [expense, setExpense] = useState(0);
  
  // Grafik
  const [chartData, setChartData] = useState<{ period: string; balance: number }[]>([]);
  const [isChartLoading, setIsChartLoading] = useState(false);
  const chartRef = useRef<HTMLCanvasElement>(null);
  const chartInstanceRef = useRef<any>(null);
  
  // Transaksi
  const [transactions, setTransactions] = useState<TransactionWithDetails[]>([]);
  const [transactionFilter, setTransactionFilter] = useState<TransactionFilter>('all');
  const [groupedTransactions, setGroupedTransactions] = useState<TransactionGroup[]>([]);

  useEffect(() => {
    loadInitialData();
  }, [pocketId]);

  useEffect(() => {
    if (pocket) {
      loadPeriodData();
    }
  }, [currentPeriod, pocket]);

  useEffect(() => {
    filterAndGroupTransactions();
  }, [transactions, transactionFilter]);

  useEffect(() => {
    if (!loading && chartData.length > 0 && chartRef.current) {
      renderChart();
    }
    
    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [loading, chartData]);

  const loadInitialData = async () => {
    setLoading(true);
    
    // Load pocket
    const pocketData = await db.pockets.get(pocketId);
    if (!pocketData) {
      route('/pockets');
      return;
    }
    setPocket(pocketData);
    
    // Load setting
    const startDay = await getSetting('periodStartDay', 25);
    setPeriodStartDay(startDay);
    
    // Set periode awal (bulan)
    const initialPeriod = getCurrentPeriod(startDay);
    setCurrentPeriod(initialPeriod);
  };

  const loadPeriodData = async () => {
    if (!pocket) return;
    
    // Hitung data periode
    const periodData = await getPocketPeriodData(pocketId, currentPeriod);
    setEndBalance(periodData.endBalance);
    setChangeFromPrevious(periodData.changeFromPrevious);
    setIncome(periodData.income);
    setExpense(periodData.expense);
    
    // Load transaksi
    const txs = await getPocketTransactions(pocketId, currentPeriod);
    
    // Load detail transaksi
    const categories = await db.categories.toArray();
    const pockets = await db.pockets.toArray();
    const categoryMap = new Map(categories.map(c => [c.id!, c]));
    const pocketMap = new Map(pockets.map(p => [p.id!, p]));
    
    const txsWithDetails: TransactionWithDetails[] = txs.map(tx => {
      const category = categoryMap.get(tx.categoryId);
      const fromPocket = tx.fromPocketId ? pocketMap.get(tx.fromPocketId) : null;
      const toPocket = tx.toPocketId ? pocketMap.get(tx.toPocketId) : null;
      
      return {
        ...tx,
        categoryName: category?.name,
        categoryEmoji: category?.emoji,
        fromPocketName: fromPocket?.name,
        toPocketName: toPocket?.name
      };
    });
    
    setTransactions(txsWithDetails);
    
    // Load data chart (6 periode terakhir)
    await loadChartData();
    
    setLoading(false);
  };

  const loadChartData = async () => {
    setIsChartLoading(true);
    
    const periods: Period[] = [];
    
    // Generate 6 periode terakhir
    for (let i = 5; i >= 0; i--) {
      let period: Period;
      
      if (periodType === 'week') {
        period = { ...currentPeriod };
        const startDate = new Date(currentPeriod.start);
        startDate.setDate(startDate.getDate() - (7 * i));
        const endDate = new Date(startDate);
        endDate.setDate(startDate.getDate() + 6);
        period = {
          start: startDate.toISOString().split('T')[0],
          end: endDate.toISOString().split('T')[0]
        };
      } else if (periodType === 'month') {
        period = { ...currentPeriod };
        const startDate = new Date(currentPeriod.start);
        startDate.setMonth(startDate.getMonth() - i);
        const endDate = new Date(startDate);
        endDate.setMonth(endDate.getMonth() + 1);
        endDate.setDate(endDate.getDate() - 1);
        period = {
          start: startDate.toISOString().split('T')[0],
          end: endDate.toISOString().split('T')[0]
        };
      } else {
        // year
        const year = parseInt(currentPeriod.start.split('-')[0]) - i;
        period = {
          start: `${year}-01-01`,
          end: `${year}-12-31`
        };
      }
      
      periods.push(period);
    }
    
    // Hitung saldo akhir untuk setiap periode
    const data: { period: string; balance: number }[] = [];
    
    for (const period of periods) {
      const balance = await calculatePocketEndBalance(pocketId, period.end);
      let label = '';
      
      if (periodType === 'week') {
        const start = new Date(period.start);
        label = `${start.getDate()}/${start.getMonth() + 1}`;
      } else if (periodType === 'month') {
        const start = new Date(period.start);
        label = start.toLocaleDateString('id-ID', { month: 'short' });
      } else {
        label = period.start.split('-')[0];
      }
      
      data.push({ period: label, balance });
    }
    
    setChartData(data);
    setIsChartLoading(false);
  };

  const renderChart = async () => {
    if (!chartRef.current) return;
    
    // Destroy chart lama
    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
      chartInstanceRef.current = null;
    }
    
    try {
      // Dynamic import Chart.js
      const { Chart, registerables } = await import('chart.js');
      Chart.register(...registerables);
      
      const ctx = chartRef.current.getContext('2d');
      if (!ctx) return;
      
      // Get CSS variables untuk warna
      const styles = getComputedStyle(document.documentElement);
      const primaryColor = styles.getPropertyValue('--color-primary') || '#6366f1';
      
      chartInstanceRef.current = new Chart(ctx, {
        type: 'line',
        data: {
          labels: chartData.map(d => d.period),
          datasets: [{
            label: 'Saldo',
            data: chartData.map(d => d.balance),
            borderColor: primaryColor,
            backgroundColor: primaryColor + '20',
            borderWidth: 2,
            tension: 0.3,
            fill: true,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointHitRadius: 48
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (context: any) => {
                  const value = context.parsed?.y ?? 0;
                  return 'Rp ' + formatNumber(value);
                }
              }
            }
          },
          scales: {
            y: {
              ticks: {
                callback: (value) => {
                  if (typeof value === 'number') {
                    return 'Rp ' + (value >= 1000000 
                      ? (value / 1000000).toFixed(1) + 'jt'
                      : (value / 1000).toFixed(0) + 'rb');
                  }
                  return value;
                }
              }
            }
          }
        }
      });
    } catch (error) {
      console.error('Chart rendering error:', error);
      alert('Gagal memuat grafik. Silakan refresh halaman.');
    }
  };

  const filterAndGroupTransactions = () => {
    // Filter transaksi
    let filtered = transactions;
    
    if (transactionFilter === 'income') {
      filtered = transactions.filter(tx => 
        (tx.type === 'income' && tx.pocketId === pocketId) ||
        (tx.type === 'transfer' && tx.toPocketId === pocketId)
      );
    } else if (transactionFilter === 'expense') {
      filtered = transactions.filter(tx => 
        (tx.type === 'expense' && tx.pocketId === pocketId) ||
        (tx.type === 'transfer' && tx.fromPocketId === pocketId)
      );
    } else if (transactionFilter === 'transfer') {
      filtered = transactions.filter(tx => tx.type === 'transfer');
    }
    
    // Group by date
    const groups = new Map<string, TransactionWithDetails[]>();
    
    for (const tx of filtered) {
      if (!groups.has(tx.date)) {
        groups.set(tx.date, []);
      }
      groups.get(tx.date)!.push(tx);
    }
    
    // Convert to array and sort
    const today = new Date().toISOString().split('T')[0];
    const grouped: TransactionGroup[] = [];
    
    for (const [date, txs] of groups.entries()) {
      const dateObj = new Date(date);
      let label = '';
      
      if (date === today) {
        label = 'Hari ini';
      } else {
        label = dateObj.toLocaleDateString('id-ID', { 
          day: 'numeric', 
          month: 'short' 
        });
      }
      
      // Hitung total harian
      let total = 0;
      for (const tx of txs) {
        if (tx.type === 'income' && tx.pocketId === pocketId) {
          total += tx.amount;
        } else if (tx.type === 'expense' && tx.pocketId === pocketId) {
          total -= tx.amount;
        } else if (tx.type === 'transfer') {
          if (tx.fromPocketId === pocketId) total -= tx.amount;
          if (tx.toPocketId === pocketId) total += tx.amount;
        }
      }
      
      grouped.push({ date, label, transactions: txs, total });
    }
    
    // Sort by date descending
    grouped.sort((a, b) => b.date.localeCompare(a.date));
    
    setGroupedTransactions(grouped);
  };

  const handlePeriodTypeChange = async (type: PeriodType) => {
    setPeriodType(type);
    
    // Set periode sesuai tipe
    let newPeriod: Period;
    
    if (type === 'week') {
      newPeriod = getCurrentWeek();
    } else if (type === 'month') {
      newPeriod = getCurrentPeriod(periodStartDay);
    } else {
      newPeriod = getCurrentYear();
    }
    
    setCurrentPeriod(newPeriod);
  };

  const handlePrevPeriod = () => {
    const prevPeriod = getPrevPeriod(currentPeriod, periodType, periodStartDay);
    setCurrentPeriod(prevPeriod);
  };

  const handleNextPeriod = () => {
    const nextPeriod = getNextPeriod(currentPeriod, periodType, periodStartDay);
    
    // Cek apakah periode masa depan
    const today = new Date().toISOString().split('T')[0];
    if (nextPeriod.start > today) return;
    
    setCurrentPeriod(nextPeriod);
  };

  const isNextPeriodDisabled = () => {
    const nextPeriod = getNextPeriod(currentPeriod, periodType, periodStartDay);
    const today = new Date().toISOString().split('T')[0];
    return nextPeriod.start > today;
  };

  const handleEdit = () => {
    route(`/pockets/${pocketId}/edit`);
  };

  const handleArchive = async () => {
    if (!pocket) return;
    
    const activePockets = await db.pockets.filter(p => !p.archivedAt).toArray();
    if (activePockets.length === 1 && !pocket.archivedAt) {
      alert('Tidak bisa mengarsipkan pocket terakhir yang aktif');
      return;
    }
    
    const confirmed = confirm(`Yakin mengarsipkan pocket "${pocket.name}"?`);
    if (confirmed) {
      await db.pockets.update(pocketId, { archivedAt: Date.now() });
      route('/pockets');
    }
  };

  const handleUnarchive = async () => {
    if (!pocket) return;
    
    // Validasi: cek apakah nama bentrok dengan pocket aktif lain
    const activePockets = await db.pockets.filter(p => !p.archivedAt).toArray();
    const nameConflict = activePockets.find(p => 
      p.name.toLowerCase() === pocket.name.toLowerCase() && p.id !== pocketId
    );
    
    if (nameConflict) {
      const newName = prompt(
        `Nama "${pocket.name}" sudah digunakan oleh pocket aktif lain.\n\nSilakan masukkan nama baru untuk pocket ini:`,
        pocket.name + ' (pulih)'
      );
      
      if (!newName || newName.trim() === '') {
        return; // User cancel
      }
      
      // Update nama dan unarchive sekaligus
      await db.pockets.update(pocketId, { 
        name: newName.trim(),
        archivedAt: undefined 
      });
      
      // Reload pocket data
      await loadInitialData();
      alert(`Pocket berhasil dipulihkan dengan nama "${newName.trim()}"`);
    } else {
      // Tidak ada konflik, langsung unarchive
      await db.pockets.update(pocketId, { archivedAt: undefined });
      await loadInitialData();
      alert(`Pocket "${pocket.name}" berhasil dipulihkan`);
    }
  };

  const handleAddTransaction = () => {
    sessionStorage.setItem('defaultPocketId', pocketId.toString());
    route('/transactions/add');
  };

  const handleTransactionClick = (txId: number) => {
    route(`/transactions/edit/${txId}`);
  };

  const handleViewAllTransactions = () => {
    route('/transactions');
  };

  if (loading) {
    return (
      <div class="page">
        <div class="page-header">
          <button class="back-button" onClick={() => route('/pockets')}>‹</button>
          <h1>Detail Pocket</h1>
        </div>
        <div class="page-content">
          <p style="text-align: center; padding: 2rem;">Memuat...</p>
        </div>
      </div>
    );
  }

  if (!pocket) return null;

  const purposeLabels: Record<string, string> = {
    daily: 'Daily',
    investment: 'Investment',
    debt: 'Debt'
  };
  
  const purposeLabel = pocket.purpose === 'custom' && pocket.customPurpose
    ? pocket.customPurpose
    : purposeLabels[pocket.purpose] || pocket.purpose;

  return (
    <div class="page">
      <div class="page-header">
        <button class="back-button" onClick={() => route('/pockets')}>‹</button>
        <h1>{pocket.name}</h1>
        <div class="header-actions">
          <button class="btn-icon" onClick={handleEdit} title="Edit">✏️</button>
          {pocket.archivedAt ? (
            <button class="btn-icon" onClick={handleUnarchive} title="Keluarkan dari Arsip">📤</button>
          ) : (
            <button class="btn-icon" onClick={handleArchive} title="Arsip">📦</button>
          )}
        </div>
      </div>

      <div class="page-content">
        {/* Label Diarsipkan */}
        {pocket.archivedAt && (
          <div class="archived-label">
            📦 Pocket ini diarsipkan
          </div>
        )}
        
        {/* Info Pocket */}
        <div class="card">
          <div style="display: flex; align-items: center; gap: 1rem; margin-bottom: 0.5rem;">
            <span style="font-size: 2rem;">{pocket.emoji}</span>
            <div>
              <div style="font-weight: 500; color: var(--color-text-secondary);">
                {purposeLabel}
              </div>
              {pocket.description && (
                <div style="font-size: 0.875rem; color: var(--color-text-muted);">
                  {pocket.description}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Saldo dan Perubahan */}
        <div class="card">
          <div style="text-align: center;">
            <div style="font-size: 0.875rem; color: var(--color-text-muted); margin-bottom: 0.5rem;">
              Saldo {periodType === 'week' ? 'Minggu' : periodType === 'month' ? 'Bulan' : 'Tahun'} Ini
            </div>
            <div style={`font-size: 2rem; font-weight: 600; color: ${endBalance < 0 ? 'var(--color-expense)' : 'var(--color-income)'};`}>
              Rp {formatNumber(endBalance)}
            </div>
            {changeFromPrevious !== 0 && (
              <div style={`font-size: 0.875rem; margin-top: 0.5rem; color: ${changeFromPrevious > 0 ? 'var(--color-income)' : 'var(--color-expense)'};`}>
                {changeFromPrevious > 0 ? '↑' : '↓'} 
                {changeFromPrevious > 0 ? '+' : ''}Rp {formatNumber(Math.abs(changeFromPrevious))} dari periode lalu
              </div>
            )}
            {changeFromPrevious === 0 && (
              <div style="font-size: 0.875rem; margin-top: 0.5rem; color: var(--color-text-muted);">
                Sama dengan periode lalu
              </div>
            )}
          </div>
        </div>

        {/* Filter Periode */}
        <div class="card">
          <div style="display: flex; gap: 0.5rem; margin-bottom: 1rem;">
            <button 
              class={`btn ${periodType === 'week' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handlePeriodTypeChange('week')}
              style="flex: 1;"
            >
              Minggu
            </button>
            <button 
              class={`btn ${periodType === 'month' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handlePeriodTypeChange('month')}
              style="flex: 1;"
            >
              Bulan
            </button>
            <button 
              class={`btn ${periodType === 'year' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handlePeriodTypeChange('year')}
              style="flex: 1;"
            >
              Tahun
            </button>
          </div>

          {/* Navigasi Periode */}
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 1rem;">
            <button class="btn-icon" onClick={handlePrevPeriod}>‹</button>
            <div style="flex: 1; text-align: center; font-weight: 500;">
              {formatPeriodLabel(currentPeriod, periodType)}
            </div>
            <button 
              class="btn-icon" 
              onClick={handleNextPeriod}
              disabled={isNextPeriodDisabled()}
              style={isNextPeriodDisabled() ? 'opacity: 0.3; cursor: not-allowed;' : ''}
            >
              ›
            </button>
          </div>
        </div>

        {/* Grafik Tren */}
        <div class="card">
          <h3 style="margin: 0 0 1rem 0;">Tren Saldo</h3>
          {isChartLoading ? (
            <p style="text-align: center; color: var(--color-text-muted);">Memuat grafik...</p>
          ) : chartData.length === 0 ? (
            <p style="text-align: center; color: var(--color-text-muted);">Belum ada data</p>
          ) : (
            <div style="height: 200px; position: relative;">
              <canvas ref={chartRef}></canvas>
            </div>
          )}
        </div>

        {/* Kartu Masuk dan Keluar */}
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
          <div class="card" style="background: var(--color-income-bg, #dcfce7); border-left: 3px solid var(--color-income);">
            <div style="font-size: 0.875rem; color: var(--color-text-muted);">Masuk</div>
            <div style="font-size: 1.25rem; font-weight: 600; color: var(--color-income);">
              Rp {formatNumber(income)}
            </div>
            <div style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 0.25rem;">
              Periode ini
            </div>
          </div>

          <div class="card" style="background: var(--color-expense-bg, #fee2e2); border-left: 3px solid var(--color-expense);">
            <div style="font-size: 0.875rem; color: var(--color-text-muted);">Keluar</div>
            <div style="font-size: 1.25rem; font-weight: 600; color: var(--color-expense);">
              Rp {formatNumber(expense)}
            </div>
            <div style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 0.25rem;">
              Termasuk transfer keluar
            </div>
          </div>
        </div>

        {/* Daftar Transaksi */}
        <div class="card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
            <h3 style="margin: 0;">Transaksi {pocket.name}</h3>
            <span style="font-size: 0.875rem; color: var(--color-text-muted);">
              {transactions.length} transaksi
            </span>
          </div>

          {/* Filter Transaksi */}
          <div style="display: flex; gap: 0.5rem; margin-bottom: 1rem; flex-wrap: wrap;">
            <button 
              class={`btn ${transactionFilter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setTransactionFilter('all')}
              style="font-size: 0.875rem; padding: 0.4rem 0.8rem;"
            >
              Semua
            </button>
            <button 
              class={`btn ${transactionFilter === 'income' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setTransactionFilter('income')}
              style="font-size: 0.875rem; padding: 0.4rem 0.8rem;"
            >
              Masuk
            </button>
            <button 
              class={`btn ${transactionFilter === 'expense' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setTransactionFilter('expense')}
              style="font-size: 0.875rem; padding: 0.4rem 0.8rem;"
            >
              Keluar
            </button>
            <button 
              class={`btn ${transactionFilter === 'transfer' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setTransactionFilter('transfer')}
              style="font-size: 0.875rem; padding: 0.4rem 0.8rem;"
            >
              Transfer
            </button>
          </div>

          {/* List Transaksi Grouped */}
          {groupedTransactions.length === 0 ? (
            <p style="text-align: center; color: var(--color-text-muted); padding: 2rem 0;">
              {transactionFilter === 'all' 
                ? 'Belum ada transaksi pada periode ini' 
                : `Belum ada transaksi ${transactionFilter === 'income' ? 'masuk' : transactionFilter === 'expense' ? 'keluar' : 'transfer'}`}
            </p>
          ) : (
            groupedTransactions.map(group => (
              <div key={group.date} style="margin-bottom: 1.5rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; padding-bottom: 0.5rem; border-bottom: 1px solid var(--color-border, #e5e7eb);">
                  <div style="font-weight: 500; color: var(--color-text-secondary);">
                    {group.label}, {group.date.split('-')[2]} {new Date(group.date).toLocaleDateString('id-ID', { month: 'short' })}
                  </div>
                  <div style={`font-weight: 500; color: ${group.total >= 0 ? 'var(--color-income)' : 'var(--color-expense)'};`}>
                    {group.total >= 0 ? '+' : ''}Rp {formatNumber(Math.abs(group.total))}
                  </div>
                </div>
                
                {group.transactions.map(tx => (
                  <TransactionItem 
                    key={tx.id}
                    transaction={tx}
                    pocketId={pocketId}
                    onClick={() => handleTransactionClick(tx.id!)}
                  />
                ))}
              </div>
            ))
          )}

          {groupedTransactions.length > 0 && (
            <button 
              class="btn btn-secondary" 
              onClick={handleViewAllTransactions}
              style="width: 100%; margin-top: 1rem;"
            >
              Lihat semua di Transaksi
            </button>
          )}
        </div>

        {/* Tombol Floating */}
        <button 
          class="floating-add-button"
          onClick={handleAddTransaction}
          title="Tambah Transaksi"
          style="position: fixed; bottom: 80px; right: 1rem; width: 56px; height: 56px; border-radius: 50%; background: var(--color-primary); color: white; border: none; font-size: 1.5rem; box-shadow: 0 4px 6px rgba(0,0,0,0.1); cursor: pointer; z-index: 100;"
        >
          +
        </button>
      </div>
    </div>
  );
}

function TransactionItem({ 
  transaction, 
  pocketId,
  onClick 
}: { 
  transaction: TransactionWithDetails; 
  pocketId: number;
  onClick: () => void;
}) {
  const getAmountClass = () => {
    if (transaction.type === 'income' && transaction.pocketId === pocketId) return 'var(--color-income)';
    if (transaction.type === 'expense' && transaction.pocketId === pocketId) return 'var(--color-expense)';
    if (transaction.type === 'transfer') {
      if (transaction.fromPocketId === pocketId) return 'var(--color-expense)';
      if (transaction.toPocketId === pocketId) return 'var(--color-income)';
    }
    return 'var(--color-text-primary)';
  };

  const getAmountPrefix = () => {
    if (transaction.type === 'income' && transaction.pocketId === pocketId) return '+';
    if (transaction.type === 'expense' && transaction.pocketId === pocketId) return '-';
    if (transaction.type === 'transfer') {
      if (transaction.fromPocketId === pocketId) return '-';
      if (transaction.toPocketId === pocketId) return '+';
    }
    return '';
  };

  const getTypeLabel = () => {
    if (transaction.type === 'income') return 'Masuk';
    if (transaction.type === 'expense') return 'Keluar';
    return 'Transfer';
  };

  const time = new Date(transaction.createdAt).toLocaleTimeString('id-ID', { 
    hour: '2-digit', 
    minute: '2-digit' 
  });

  return (
    <div 
      onClick={onClick}
      style="display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem; margin-bottom: 0.5rem; border-radius: 8px; background: var(--color-bg-secondary, #f9fafb); cursor: pointer; transition: background 0.2s;"
      onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.background = 'var(--color-bg-hover, #f3f4f6)'}
      onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.background = 'var(--color-bg-secondary, #f9fafb)'}
    >
      <div style="font-size: 1.5rem;">
        {transaction.type === 'transfer' ? '🔁' : transaction.categoryEmoji || '📦'}
      </div>
      
      <div style="flex: 1; min-width: 0;">
        <div style="font-weight: 500; color: var(--color-text-primary);">
          {transaction.type === 'transfer' 
            ? `${transaction.fromPocketName || '?'} → ${transaction.toPocketName || '?'}`
            : transaction.categoryName || 'Kategori Dihapus'}
        </div>
        {transaction.note && (
          <div style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.125rem;">
            {transaction.note}
          </div>
        )}
        <div style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 0.25rem;">
          {time} • {getTypeLabel()}
        </div>
      </div>
      
      <div style={`font-weight: 600; color: ${getAmountClass()}; white-space: nowrap;`}>
        {getAmountPrefix()}Rp {formatNumber(transaction.amount)}
      </div>
    </div>
  );
}
