import type { ChartConfiguration } from 'chart.js';
import { formatNumber } from './calculator';
import type { CategorySpending, DailyTotal, BucketedTotal, TrendPoint } from './stats';

/**
 * Warna chart dari CSS variables
 * Maks 8 warna untuk donut chart (7 kategori + Lainnya)
 */
export const CHART_COLORS = [
  '#10b981', // green-500
  '#3b82f6', // blue-500
  '#f59e0b', // amber-500
  '#ef4444', // red-500
  '#8b5cf6', // violet-500
  '#ec4899', // pink-500
  '#06b6d4', // cyan-500
  '#6b7280'  // gray-500
];

/**
 * Build donut chart configuration untuk kategori pengeluaran
 * Maks 7 kategori + "Lainnya"
 */
export function buildDonutChartConfig(
  categories: CategorySpending[]
): ChartConfiguration<'doughnut'> {
  return {
    type: 'doughnut',
    data: {
      labels: categories.map(c => c.categoryName),
      datasets: [{
        data: categories.map(c => c.amount),
        backgroundColor: CHART_COLORS.slice(0, categories.length)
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
  };
}

/**
 * Build bar chart configuration untuk income vs expense
 * Mendukung label custom dan onClick handler
 */
export function buildBarChartConfig(
  daily: DailyTotal[]
): ChartConfiguration<'bar'> {
  return {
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
  };
}

/**
 * Build bucketed bar chart configuration untuk income vs expense
 * Versi baru dengan BucketedTotal
 */
export function buildBucketedBarChartConfig(
  bucketed: BucketedTotal[],
  onClick?: (barIndex: number) => void
): ChartConfiguration<'bar'> {
  return {
    type: 'bar',
    data: {
      labels: bucketed.map(b => b.label),
      datasets: [
        {
          label: 'Masuk',
          data: bucketed.map(b => b.income),
          backgroundColor: '#10b981'
        },
        {
          label: 'Keluar',
          data: bucketed.map(b => b.expense),
          backgroundColor: '#ef4444'
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      onClick: onClick ? (_event, elements) => {
        if (elements.length > 0) {
          const index = elements[0].index;
          onClick(index);
        }
      } : undefined,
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
        x: {
          ticks: {
            autoSkip: bucketed.length > 15, // Auto skip untuk Bulan (>15 hari)
            maxTicksLimit: bucketed.length > 30 ? 10 : undefined
          }
        },
        y: {
          beginAtZero: true,
          ticks: {
            callback: (value) => `${formatNumber(value as number)}`
          }
        }
      }
    }
  };
}

/**
 * Build line chart configuration untuk tren 6 periode
 */
export function buildLineChartConfig(
  trendData: TrendPoint[]
): ChartConfiguration<'line'> {
  return {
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
  };
}
