import { useState, useEffect, useRef } from 'preact/hooks';
import { route } from 'preact-router';
import { db } from '../db/schema';
import { 
  PeriodType, 
  getPeriodByType, 
  getCategoryBreakdown, 
  getBucketedTotals,
  getBalanceTrend,
  getPeriodSummary,
  CategorySpending,
  BucketedTotal,
  TrendPoint
} from '../utils/stats';
import { formatNumber } from '../utils/calculator';
import { buildDonutChartConfig, buildBucketedBarChartConfig, buildLineChartConfig, CHART_COLORS } from '../utils/chartConfig';
import { buildAiContext } from '../utils/ai-context';
import { loadAiConfig, generateAiSummary } from '../services/ai';
import { getCachedAiSummary, saveAiSummaryCache } from '../services/ai-cache';
import type { Chart as ChartType } from 'chart.js';

interface RouteProps {
  path?: string;
}

export function Stats(_props: RouteProps) {
  const [periodType, setPeriodType] = useState<PeriodType>('month');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [categoryData, setCategoryData] = useState<CategorySpending[]>([]);
  const [bucketedData, setBucketedData] = useState<BucketedTotal[]>([]);
  const [trendData, setTrendData] = useState<TrendPoint[]>([]);
  const [summary, setSummary] = useState({ income: 0, expense: 0, net: 0 });
  const [chartLoaded, setChartLoaded] = useState(false);
  const [chartError, setChartError] = useState<string | null>(null);
  const [periodStartDay, setPeriodStartDay] = useState(25);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [hasAiConfig, setHasAiConfig] = useState(false);
  
  const donutChartRef = useRef<HTMLCanvasElement>(null);
  const barChartRef = useRef<HTMLCanvasElement>(null);
  const lineChartRef = useRef<HTMLCanvasElement>(null);
  
  const donutChartInstance = useRef<ChartType | null>(null);
  const barChartInstance = useRef<ChartType | null>(null);
  const lineChartInstance = useRef<ChartType | null>(null);

  // Load Chart.js library once on mount
  useEffect(() => {
    loadChartJS();
  }, []);

  // Check AI config on mount
  useEffect(() => {
    checkAiConfig();
  }, []);

  // Load data when period changes
  useEffect(() => {
    if (chartLoaded) {
      loadData();
    }
  }, [periodType, offset, chartLoaded]);

  // Render charts after data loaded and canvas mounted
  useEffect(() => {
    if (!loading && chartLoaded && categoryData.length >= 0) {
      renderCharts();
    }
  }, [loading, chartLoaded, categoryData, bucketedData, trendData]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      donutChartInstance.current?.destroy();
      barChartInstance.current?.destroy();
      lineChartInstance.current?.destroy();
    };
  }, []);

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

  async function checkAiConfig() {
    const config = await loadAiConfig();
    setHasAiConfig(!!config && (
      (config.provider === 'gemini' && !!config.geminiApiKey) ||
      (config.provider === 'custom' && !!config.customBaseUrl && !!config.customApiKey && !!config.customModel)
    ));
  }

  const loadData = async () => {
    setLoading(true);
    
    try {
      const periodSetting = await db.settings.get('periodStartDay');
      const startDay = periodSetting ? parseInt(periodSetting.value) : 25;
      setPeriodStartDay(startDay);
      
      const period = getPeriodByType(periodType, offset, startDay);
      
      // Load data only - no rendering yet
      const [categories, bucketed, trend, periodSummary] = await Promise.all([
        getCategoryBreakdown(period, 'expense'),
        getBucketedTotals(period, periodType, startDay),
        getBalanceTrend(6, startDay),
        getPeriodSummary(period)
      ]);
      
      setCategoryData(categories);
      setBucketedData(bucketed);
      setTrendData(trend);
      setSummary(periodSummary);
      
      // Load AI summary jika ada config
      if (hasAiConfig) {
        await loadAiSummary(period, periodType);
      }
    } catch (error) {
      console.error('Error loading data:', error);
      setChartError('Gagal memuat data');
    } finally {
      setLoading(false);
    }
  };

  async function loadAiSummary(period: any, periodType: PeriodType) {
    const config = await loadAiConfig();
    if (!config) return;

    const periodLabel = getPeriodLabel();
    
    // Build safe context
    const context = await buildAiContext(period, periodType, periodLabel, false);
    
    // Check cache first
    const cached = await getCachedAiSummary(
      config.provider,
      config.provider === 'gemini' ? (config.geminiModel || 'gemini-1.5-flash') : (config.customModel || ''),
      periodType,
      period,
      context
    );
    
    if (cached) {
      setAiSummary(cached);
      setAiError(null);
      return;
    }
    
    // No cache, load from API
    setAiSummary(null);
    setAiError(null);
  }

  async function handleRefreshAiSummary() {
    setAiLoading(true);
    setAiError(null);
    
    try {
      const config = await loadAiConfig();
      if (!config) {
        setAiError('Konfigurasi AI tidak ditemukan');
        return;
      }
      
      const period = getPeriodByType(periodType, offset, periodStartDay);
      const periodLabel = getPeriodLabel();
      const context = await buildAiContext(period, periodType, periodLabel, false);
      
      const result = await generateAiSummary(config, context);
      
      if (result.success && result.text) {
        setAiSummary(result.text);
        setAiError(null);
        
        // Save to cache
        await saveAiSummaryCache(
          config.provider,
          config.provider === 'gemini' ? (config.geminiModel || 'gemini-1.5-flash') : (config.customModel || ''),
          periodType,
          period,
          context,
          result.text
        );
      } else {
        setAiError(result.error || 'Gagal mendapatkan ringkasan AI');
      }
    } catch (error: any) {
      setAiError(error.message || 'Terjadi kesalahan');
    } finally {
      setAiLoading(false);
    }
  }

  const renderCharts = async () => {
    try {
      const { Chart } = await import('chart.js');
      
      // Donut Chart
      if (donutChartRef.current && categoryData.length > 0) {
        // Destroy old instance
        if (donutChartInstance.current) {
          donutChartInstance.current.destroy();
          donutChartInstance.current = null;
        }
        
        const ctx = donutChartRef.current.getContext('2d');
        if (ctx) {
          const config = buildDonutChartConfig(categoryData);
          donutChartInstance.current = new Chart(ctx, config);
        }
      }
      
      // Bar Chart
      if (barChartRef.current && bucketedData.length > 0) {
        // Destroy old instance
        if (barChartInstance.current) {
          barChartInstance.current.destroy();
          barChartInstance.current = null;
        }
        
        const ctx = barChartRef.current.getContext('2d');
        if (ctx) {
          // Handler untuk klik batang di tahun
          const handleBarClick = periodType === 'year' ? (barIndex: number) => {
            // Pindah ke tampilan bulan untuk bulan yang diklik
            const clickedBucket = bucketedData[barIndex];
            if (clickedBucket && clickedBucket.barIndex !== undefined) {
              setPeriodType('month');
              // offset negatif: semakin ke belakang
              // barIndex 0 = bulan pertama tahun = 11 bulan lalu dari sekarang jika di tahun berjalan
              // Hitung offset dari tahun dan bulan yang diklik
              const yearStart = new Date(getPeriodByType('year', offset, periodStartDay).start).getFullYear();
              const monthOffset = clickedBucket.barIndex;
              
              // Hitung offset bulan relatif ke bulan sekarang
              const now = new Date();
              const currentYear = now.getFullYear();
              const currentMonth = now.getMonth();
              
              const targetYear = yearStart;
              const targetMonth = monthOffset; // 0-11
              
              const monthsDiff = (currentYear - targetYear) * 12 + (currentMonth - targetMonth);
              setOffset(-monthsDiff);
            }
          } : undefined;
          
          const config = buildBucketedBarChartConfig(bucketedData, handleBarClick);
          barChartInstance.current = new Chart(ctx, config);
        }
      }
      
      // Line Chart (Trend)
      if (lineChartRef.current && trendData.length > 0) {
        // Destroy old instance
        if (lineChartInstance.current) {
          lineChartInstance.current.destroy();
          lineChartInstance.current = null;
        }
        
        const ctx = lineChartRef.current.getContext('2d');
        if (ctx) {
          const config = buildLineChartConfig(trendData);
          lineChartInstance.current = new Chart(ctx, config);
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
            {/* AI Summary */}
            {hasAiConfig ? (
              <div class="ai-summary-card">
                <div class="ai-summary-header">
                  <h2>✨ Ringkasan AI</h2>
                  <button 
                    class="btn-refresh"
                    onClick={handleRefreshAiSummary}
                    disabled={aiLoading}
                  >
                    {aiLoading ? '⏳' : '🔄'}
                  </button>
                </div>
                
                {aiSummary ? (
                  <div class="ai-summary-content">
                    <p>{aiSummary}</p>
                  </div>
                ) : aiError ? (
                  <div class="ai-summary-error">
                    <p>{aiError}</p>
                    <button class="btn-retry" onClick={handleRefreshAiSummary}>
                      Coba Lagi
                    </button>
                  </div>
                ) : (
                  <div class="ai-summary-empty">
                    <p>Belum ada ringkasan AI untuk periode ini</p>
                    <button class="btn-generate" onClick={handleRefreshAiSummary}>
                      Generate Ringkasan
                    </button>
                  </div>
                )}
                
                <button 
                  class="btn-ask-ai"
                  onClick={() => route('/ai-chat')}
                >
                  💬 Tanya AI
                </button>
              </div>
            ) : (
              <div class="ai-summary-card ai-setup">
                <h2>✨ Ringkasan AI</h2>
                <p>Aktifkan AI untuk mendapatkan insight otomatis tentang keuangan Anda</p>
                <button 
                  class="btn-primary"
                  onClick={() => route('/ai-settings')}
                >
                  Atur AI
                </button>
              </div>
            )}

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
                            backgroundColor: CHART_COLORS[index % CHART_COLORS.length]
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
              <h2>Masuk vs Keluar per {
                periodType === 'day' ? 'Hari' :
                periodType === 'week' ? 'Hari' :
                periodType === 'month' ? 'Hari' :
                'Bulan'
              }</h2>
              <div class="chart-container">
                <canvas ref={barChartRef}></canvas>
              </div>
              {periodType === 'year' && (
                <p class="chart-hint">Ketuk batang untuk lihat detail bulan</p>
              )}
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

          </>
        )}
      </div>
    </div>
  );
}
