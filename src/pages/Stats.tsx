import { useState, useEffect, useRef } from 'preact/hooks';
import { db } from '../db/schema';
import { 
  PeriodType, 
  getPeriodByType, 
  getCategoryBreakdown, 
  getDailyTotals, 
  getBalanceTrend,
  getPeriodSummary,
  CategorySpending,
  DailyTotal
} from '../utils/stats';
import { formatNumber } from '../utils/calculator';
import type { Chart as ChartType } from 'chart.js';

interface RouteProps {
  path?: string;
}

export function Stats(_props: RouteProps) {
  const [periodType, setPeriodType] = useState<PeriodType>('month');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [categoryData, setCategoryData] = useState<CategorySpending[]>([]);
  const [summary, setSummary] = useState({ income: 0, expense: 0, net: 0 });
  const [chartLoaded, setChartLoaded] = useState(false);
  const [chartError, setChartError] = useState<string | null>(null);
  
  const donutChartRef = useRef<HTMLCanvasElement>(null);
  const barChartRef = useRef<HTMLCanvasElement>(null);
  const lineChartRef = useRef<HTMLCanvasElement>(null);
  
  const donutChartInstance = useRef<ChartType | null>(null);
  const barChartInstance = useRef<ChartType | null>(null);
  const lineChartInstance = useRef<ChartType | null>(null);

  useEffect(() => {
    loadChartJS();
  }, []);

  useEffect(() => {
    if (chartLoaded) {
      loadData();
    }
  }, [periodType, offset, chartLoaded]);

  const loadChartJS = async () => {
    try {
      const { Chart, registerables } = await import('chart.js');
      Chart.register(...registerables);
      setChartLoaded(true);
      setChartError(null);
    } catch (error) {
      console.error('Failed to load Chart.js:', error);
      setChartError('Gagal memuat Chart.js. Periksa koneksi Anda.');
      setChartLoaded(false);
    }
  };

  const loadData = async () => {
    setLoading(true);
    
    const periodSetting = await db.settings.get('periodStartDay');
    const startDay = periodSetting ? parseInt(periodSetting.value) : 25;
    
    const period = getPeriodByType(periodType, offset, startDay);
    
    // Load data
    const [categories, daily, periodSummary] = await Promise.all([
      getCategoryBreakdown(period, 'expense'),
      getDailyTotals(period),
      getPeriodSummary(period)
    ]);
    
    setCategoryData(categories);
    setSummary(periodSummary);
    
    // Render charts
    await renderCharts(categories, daily, startDay);
    
    setLoading(false);
  };

  const renderCharts = async (
    categories: CategorySpending[], 
    daily: DailyTotal[],
    startDay: number
  ) => {
    try {
      const { Chart } = await import('chart.js');
      
      // Donut Chart
      if (donutChartRef.current && categories.length > 0) {
        if (donutChartInstance.current) {
          donutChartInstance.current.destroy();
        }
        
        const ctx = donutChartRef.current.getContext('2d');
        if (ctx) {
          donutChartInstance.current = new Chart(ctx, {
            type: 'doughnut',
            data: {
              labels: categories.map(c => c.categoryName),
              datasets: [{
                data: categories.map(c => c.amount),
                backgroundColor: [
                  '#10b981', '#3b82f6', '#f59e0b', '#ef4444', 
                  '#8b5cf6', '#ec4899', '#06b6d4', '#6b7280'
                ]
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: true,
              plugins: {
                legend: {
                  display: false
                },
                tooltip: {
                  callbacks: {
                    label: (context) => {
                      const value = context.parsed;
                      const percentage = categories[context.dataIndex].percentage;
                      return `Rp ${formatNumber(value)} (${percentage.toFixed(1)}%)`;
                    }
                  }
                }
              }
            }
          });
        }
      }
      
      // Bar Chart
      if (barChartRef.current && daily.length > 0) {
        if (barChartInstance.current) {
          barChartInstance.current.destroy();
        }
        
        const ctx = barChartRef.current.getContext('2d');
        if (ctx) {
          barChartInstance.current = new Chart(ctx, {
            type: 'bar',
            data: {
              labels: daily.map(d => {
                const date = new Date(d.date);
                return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
              }),
              datasets: [
                {
                  label: 'Masuk',
                  data: daily.map(d => d.income),
                  backgroundColor: '#10b981'
                },
                {
                  label: 'Keluar',
                  data: daily.map(d => d.expense),
                  backgroundColor: '#ef4444'
                }
              ]
            },
            options: {
              responsive: true,
              maintainAspectRatio: true,
              plugins: {
                legend: {
                  display: true,
                  position: 'top'
                },
                tooltip: {
                  callbacks: {
                    label: (context) => {
                      const value = typeof context.parsed.y === 'number' ? context.parsed.y : 0;
                      return `${context.dataset.label}: Rp ${formatNumber(value)}`;
                    }
                  }
                }
              },
              scales: {
                y: {
                  beginAtZero: true,
                  ticks: {
                    callback: (value) => `${formatNumber(value as number)}`
                  }
                }
              }
            }
          });
        }
      }
      
      // Line Chart (Trend)
      if (lineChartRef.current) {
        if (lineChartInstance.current) {
          lineChartInstance.current.destroy();
        }
        
        const trendData = await getBalanceTrend(6, startDay);
        
        const ctx = lineChartRef.current.getContext('2d');
        if (ctx && trendData.length > 0) {
          lineChartInstance.current = new Chart(ctx, {
            type: 'line',
            data: {
              labels: trendData.map(t => t.periodLabel),
              datasets: [
                {
                  label: 'Masuk',
                  data: trendData.map(t => t.income),
                  borderColor: '#10b981',
                  backgroundColor: 'rgba(16, 185, 129, 0.1)',
                  tension: 0.4
                },
                {
                  label: 'Keluar',
                  data: trendData.map(t => t.expense),
                  borderColor: '#ef4444',
                  backgroundColor: 'rgba(239, 68, 68, 0.1)',
                  tension: 0.4
                }
              ]
            },
            options: {
              responsive: true,
              maintainAspectRatio: true,
              interaction: {
                mode: 'index',
                intersect: false
              },
              plugins: {
                legend: {
                  display: true,
                  position: 'top'
                },
                tooltip: {
                  callbacks: {
                    title: (context) => {
                      const index = context[0].dataIndex;
                      const trend = trendData[index];
                      return trend.periodLabel;
                    },
                    afterTitle: (context) => {
                      const index = context[0].dataIndex;
                      const trend = trendData[index];
                      return `Selisih: Rp ${formatNumber(trend.income - trend.expense)}`;
                    },
                    label: (context) => {
                      const value = typeof context.parsed.y === 'number' ? context.parsed.y : 0;
                      return `${context.dataset.label}: Rp ${formatNumber(value)}`;
                    }
                  }
                }
              },
              scales: {
                y: {
                  beginAtZero: true,
                  ticks: {
                    callback: (value) => `${formatNumber(value as number)}`
                  }
                }
              }
            }
          });
        }
      }
    } catch (error) {
      console.error('Error rendering charts:', error);
      setChartError('Gagal menampilkan grafik');
    }
  };

  const handlePeriodChange = (newType: PeriodType) => {
    setPeriodType(newType);
    setOffset(0);
  };

  const getPeriodLabel = () => {
    const period = getPeriodByType(periodType, offset, 25);
    
    switch (periodType) {
      case 'day':
        return new Date(period.start).toLocaleDateString('id-ID', { 
          day: 'numeric', 
          month: 'long', 
          year: 'numeric' 
        });
      case 'week': {
        const start = new Date(period.start);
        const end = new Date(period.end);
        return `${start.getDate()} - ${end.getDate()} ${end.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}`;
      }
      case 'month':
        return new Date(period.start).toLocaleDateString('id-ID', { 
          month: 'long', 
          year: 'numeric' 
        });
      case 'year':
        return new Date(period.start).getFullYear().toString();
    }
  };

  if (!chartLoaded) {
    return (
      <div class="page">
        <div class="page-header">
          <h1>Stats</h1>
        </div>
        <div class="loading">
          <p>Memuat grafik...</p>
          {chartError && (
            <div class="error-message">
              <p>{chartError}</p>
              <button class="btn-retry" onClick={loadChartJS}>
                🔄 Coba Lagi
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div class="page stats-page">
      <div class="page-header">
        <h1>Stats</h1>
      </div>

      <div class="page-content">
        {/* Period Filter */}
        <div class="period-filter">
          <button
            class={`filter-btn ${periodType === 'day' ? 'active' : ''}`}
            onClick={() => handlePeriodChange('day')}
          >
            Hari
          </button>
          <button
            class={`filter-btn ${periodType === 'week' ? 'active' : ''}`}
            onClick={() => handlePeriodChange('week')}
          >
            Minggu
          </button>
          <button
            class={`filter-btn ${periodType === 'month' ? 'active' : ''}`}
            onClick={() => handlePeriodChange('month')}
          >
            Bulan
          </button>
          <button
            class={`filter-btn ${periodType === 'year' ? 'active' : ''}`}
            onClick={() => handlePeriodChange('year')}
          >
            Tahun
          </button>
        </div>

        {/* Period Navigation */}
        <div class="period-navigation">
          <button class="nav-btn" onClick={() => setOffset(offset - 1)}>‹</button>
          <span class="period-label">{getPeriodLabel()}</span>
          <button class="nav-btn" onClick={() => setOffset(offset + 1)} disabled={offset >= 0}>›</button>
        </div>

        {loading ? (
          <div class="loading">
            <p>Memuat data...</p>
          </div>
        ) : (
          <>
            {/* Summary */}
            <div class="stats-summary">
              <div class="summary-item income">
                <span class="label">Masuk</span>
                <span class="value">Rp {formatNumber(summary.income)}</span>
              </div>
              <div class="summary-item expense">
                <span class="label">Keluar</span>
                <span class="value">Rp {formatNumber(summary.expense)}</span>
              </div>
              <div class="summary-item net">
                <span class="label">Selisih</span>
                <span class={`value ${summary.net >= 0 ? 'positive' : 'negative'}`}>
                  Rp {formatNumber(summary.net)}
                </span>
              </div>
            </div>

            {/* Donut Chart */}
            <div class="chart-section">
              <h2>Pengeluaran per Kategori</h2>
              {categoryData.length === 0 ? (
                <div class="empty-state-small">
                  <p>Belum ada pengeluaran</p>
                </div>
              ) : (
                <>
                  <div class="chart-container">
                    <canvas ref={donutChartRef}></canvas>
                  </div>
                  <div class="chart-legend">
                    {categoryData.map((cat, index) => (
                      <div key={cat.categoryId} class="legend-item">
                        <span 
                          class="legend-color" 
                          style={{ 
                            backgroundColor: [
                              '#10b981', '#3b82f6', '#f59e0b', '#ef4444', 
                              '#8b5cf6', '#ec4899', '#06b6d4', '#6b7280'
                            ][index % 8]
                          }}
                        />
                        <span class="legend-emoji">{cat.emoji}</span>
                        <span class="legend-name">{cat.categoryName}</span>
                        <span class="legend-amount">Rp {formatNumber(cat.amount)}</span>
                        <span class="legend-percentage">{cat.percentage.toFixed(1)}%</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Bar Chart */}
            <div class="chart-section">
              <h2>Masuk vs Keluar per Hari</h2>
              <div class="chart-container">
                <canvas ref={barChartRef}></canvas>
              </div>
            </div>

            {/* Line Chart */}
            <div class="chart-section">
              <h2>Tren 6 Bulan Terakhir</h2>
              <div class="chart-container">
                <canvas ref={lineChartRef}></canvas>
              </div>
              <p class="chart-hint">Ketuk titik pada grafik untuk melihat detail</p>
            </div>

            {/* Top 5 Categories */}
            <div class="chart-section">
              <h2>Top 5 Kategori</h2>
              {categoryData.length === 0 ? (
                <div class="empty-state-small">
                  <p>Belum ada data</p>
                </div>
              ) : (
                <div class="top-categories">
                  {categoryData.slice(0, 5).map((cat, index) => (
                    <div key={cat.categoryId} class="top-category-item">
                      <span class="rank">#{index + 1}</span>
                      <span class="emoji">{cat.emoji}</span>
                      <span class="name">{cat.categoryName}</span>
                      <span class="amount">Rp {formatNumber(cat.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* AI Summary Placeholder */}
            <div class="ai-summary-placeholder">
              <p class="placeholder-text">Ringkasan AI akan ditambahkan di Fase 8</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
