import { toLocalDateString } from '../utils/date';
import { useState, useEffect } from 'preact/hooks';
import { route } from 'preact-router';
import { db } from '../db/schema';
import { getSetting } from '../db/settings';
import { exportToCSV } from '../utils/export-csv';

interface RouteProps {
  path?: string;
}

type ExportFormat = 'xlsx' | 'csv';
type DataFilter = 'all' | 'expense' | 'income' | 'transfer';
type DateRange = 'current' | 'all' | 'custom';

export function Export(_props: RouteProps) {
  const [format, setFormat] = useState<ExportFormat>('xlsx');
  const [dataFilter, setDataFilter] = useState<DataFilter>('all');
  const [dateRange, setDateRange] = useState<DateRange>('current');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [transactionCount, setTransactionCount] = useState(0);

  useEffect(() => {
    loadTransactionCount();
  }, [dateRange, dataFilter, customStartDate, customEndDate]);

  const loadTransactionCount = async () => {
    const { startDate, endDate } = await getDateRangeValues();
    const transactions = await getFilteredTransactions(startDate, endDate);
    setTransactionCount(transactions.length);
  };

  const getDateRangeValues = async () => {
    const today = new Date();
    let startDate = '';
    let endDate = toLocalDateString(today);

    if (dateRange === 'current') {
      const periodStartDay = parseInt(await getSetting('periodStartDay', '25'));
      const period = getCurrentPeriod(periodStartDay);
      startDate = period.start;
      endDate = period.end;
    } else if (dateRange === 'all') {
      startDate = '2000-01-01';
    } else if (dateRange === 'custom') {
      startDate = customStartDate || '2000-01-01';
      endDate = customEndDate || endDate;
    }

    return { startDate, endDate };
  };

  const getCurrentPeriod = (startDay: number) => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const day = today.getDate();

    let periodStart: Date;

    if (day >= startDay) {
      periodStart = new Date(year, month, startDay);
    } else {
      periodStart = new Date(year, month - 1, startDay);
    }

    if (periodStart.getDate() !== startDay) {
      periodStart = new Date(periodStart.getFullYear(), periodStart.getMonth() + 1, 0);
    }

    const periodEnd = new Date(periodStart);
    periodEnd.setMonth(periodEnd.getMonth() + 1);
    periodEnd.setDate(periodEnd.getDate() - 1);

    return {
      start: toLocalDateString(periodStart),
      end: toLocalDateString(periodEnd)
    };
  };

  const getFilteredTransactions = async (startDate: string, endDate: string) => {
    let query = db.transactions
      .where('date')
      .between(startDate, endDate, true, true)
      .and(tx => !tx.deletedAt);

    if (dataFilter !== 'all') {
      query = query.and(tx => tx.type === dataFilter);
    }

    return await query.toArray();
  };

  const handleExport = async () => {
    if (isExporting) return;

    setIsExporting(true);

    try {
      const { startDate, endDate } = await getDateRangeValues();
      const transactions = await getFilteredTransactions(startDate, endDate);

      if (transactions.length === 0) {
        alert('Tidak ada transaksi untuk diexport');
        setIsExporting(false);
        return;
      }

      // Load categories and pockets for display names
      const categories = await db.categories.toArray();
      const pockets = await db.pockets.toArray();

      const categoryMap = new Map(categories.map(c => [c.id!, c]));
      const pocketMap = new Map(pockets.map(p => [p.id!, p]));

      // Prepare export data
      const exportData = transactions.map(tx => {
        const category = categoryMap.get(tx.categoryId);
        
        let pocketFrom = '';
        let pocketTo = '';

        if (tx.type === 'transfer') {
          pocketFrom = pocketMap.get(tx.fromPocketId!)?.name || '-';
          pocketTo = pocketMap.get(tx.toPocketId!)?.name || '-';
        } else {
          const pocket = pocketMap.get(tx.pocketId!);
          if (pocket) {
            pocketFrom = pocket.name;
          }
        }

        return {
          Tanggal: tx.date,
          Jenis: tx.type === 'income' ? 'Pemasukan' : tx.type === 'expense' ? 'Pengeluaran' : 'Transfer',
          Kategori: category?.name || '-',
          'Pocket (Dari)': pocketFrom,
          'Pocket (Ke)': pocketTo || '-',
          Nominal: tx.amount,
          Catatan: tx.note || ''
        };
      });

      // Unused for now, but kept for future reference
      // const currency = await getSetting('currency', 'IDR');
      const dateStr = toLocalDateString(new Date()).replace(/-/g, '');
      
      if (format === 'csv') {
        const filename = `MoniKu_${dateStr}.csv`;
        exportToCSV(exportData, filename);
      } else {
        // Lazy load xlsx
        const XLSX = await import('xlsx');
        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Transaksi');
        
        const filename = `MoniKu_${dateStr}.xlsx`;
        XLSX.writeFile(wb, filename);
      }

      showToast(`File berhasil diexport: MoniKu_${dateStr}.${format}`);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export gagal. Silakan coba lagi.');
    } finally {
      setIsExporting(false);
    }
  };

  const showToast = (message: string) => {
    // Simple toast implementation
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('show');
    }, 100);

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => {
        document.body.removeChild(toast);
      }, 300);
    }, 3000);
  };

  return (
    <div class="page">
      <div class="page-header">
        <button class="back-button" onClick={() => route('/more')}>
          ‹
        </button>
        <h1>Export</h1>
      </div>
      <div class="page-content">
        <div class="form-section">
          <label class="form-label">Format</label>
          <div class="radio-group">
            <label class="radio-option">
              <input
                type="radio"
                name="format"
                value="xlsx"
                checked={format === 'xlsx'}
                onChange={(e) => setFormat((e.target as HTMLInputElement).value as ExportFormat)}
              />
              <span>Excel (.xlsx)</span>
            </label>
            <label class="radio-option">
              <input
                type="radio"
                name="format"
                value="csv"
                checked={format === 'csv'}
                onChange={(e) => setFormat((e.target as HTMLInputElement).value as ExportFormat)}
              />
              <span>CSV</span>
            </label>
          </div>
        </div>

        <div class="form-section">
          <label class="form-label">Data</label>
          <div class="radio-group">
            <label class="radio-option">
              <input
                type="radio"
                name="dataFilter"
                value="all"
                checked={dataFilter === 'all'}
                onChange={(e) => setDataFilter((e.target as HTMLInputElement).value as DataFilter)}
              />
              <span>Semua</span>
            </label>
            <label class="radio-option">
              <input
                type="radio"
                name="dataFilter"
                value="expense"
                checked={dataFilter === 'expense'}
                onChange={(e) => setDataFilter((e.target as HTMLInputElement).value as DataFilter)}
              />
              <span>Pengeluaran</span>
            </label>
            <label class="radio-option">
              <input
                type="radio"
                name="dataFilter"
                value="income"
                checked={dataFilter === 'income'}
                onChange={(e) => setDataFilter((e.target as HTMLInputElement).value as DataFilter)}
              />
              <span>Pemasukan</span>
            </label>
            <label class="radio-option">
              <input
                type="radio"
                name="dataFilter"
                value="transfer"
                checked={dataFilter === 'transfer'}
                onChange={(e) => setDataFilter((e.target as HTMLInputElement).value as DataFilter)}
              />
              <span>Transfer</span>
            </label>
          </div>
        </div>

        <div class="form-section">
          <label class="form-label">Rentang Waktu</label>
          <div class="radio-group">
            <label class="radio-option">
              <input
                type="radio"
                name="dateRange"
                value="current"
                checked={dateRange === 'current'}
                onChange={(e) => setDateRange((e.target as HTMLInputElement).value as DateRange)}
              />
              <span>Periode Ini</span>
            </label>
            <label class="radio-option">
              <input
                type="radio"
                name="dateRange"
                value="all"
                checked={dateRange === 'all'}
                onChange={(e) => setDateRange((e.target as HTMLInputElement).value as DateRange)}
              />
              <span>Semua Waktu</span>
            </label>
            <label class="radio-option">
              <input
                type="radio"
                name="dateRange"
                value="custom"
                checked={dateRange === 'custom'}
                onChange={(e) => setDateRange((e.target as HTMLInputElement).value as DateRange)}
              />
              <span>Rentang Tanggal</span>
            </label>
          </div>

          {dateRange === 'custom' && (
            <div class="date-range-inputs">
              <div class="form-field">
                <label>Dari</label>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate((e.target as HTMLInputElement).value)}
                />
              </div>
              <div class="form-field">
                <label>Sampai</label>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate((e.target as HTMLInputElement).value)}
                />
              </div>
            </div>
          )}
        </div>

        <div class="export-info">
          <p class="export-count">
            {transactionCount} transaksi akan diexport
          </p>
        </div>

        <button
          class="btn btn-primary btn-large"
          onClick={handleExport}
          disabled={isExporting || transactionCount === 0}
        >
          {isExporting ? 'Mengexport...' : 'Export'}
        </button>
      </div>
    </div>
  );
}
