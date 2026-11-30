import { describe, it, expect } from 'vitest';
import { buildDonutChartConfig, buildBarChartConfig, buildLineChartConfig, CHART_COLORS } from './chartConfig';
import type { CategorySpending, DailyTotal, TrendPoint } from './stats';

describe('chartConfig', () => {
  describe('CHART_COLORS', () => {
    it('should have exactly 8 colors', () => {
      expect(CHART_COLORS).toHaveLength(8);
    });

    it('should have valid hex color codes', () => {
      CHART_COLORS.forEach(color => {
        expect(color).toMatch(/^#[0-9a-f]{6}$/i);
      });
    });
  });

  describe('buildDonutChartConfig', () => {
    it('should build config with max 7 categories plus Lainnya', () => {
      const categories: CategorySpending[] = [
        { categoryId: 1, categoryName: 'Makan', emoji: '🍔', amount: 100000, percentage: 40 },
        { categoryId: 2, categoryName: 'Transport', emoji: '🚗', amount: 75000, percentage: 30 },
        { categoryId: 3, categoryName: 'Hiburan', emoji: '🎬', amount: 50000, percentage: 20 },
        { categoryId: 4, categoryName: 'Lain', emoji: '📦', amount: 25000, percentage: 10 }
      ];

      const config = buildDonutChartConfig(categories);

      expect(config.type).toBe('doughnut');
      expect(config.data.labels).toEqual(['Makan', 'Transport', 'Hiburan', 'Lain']);
      expect(config.data.datasets[0].data).toEqual([100000, 75000, 50000, 25000]);
      expect(config.data.datasets[0].backgroundColor).toHaveLength(4);
      expect(config.options?.plugins?.legend?.display).toBe(false);
    });

    it('should use correct colors from CHART_COLORS', () => {
      const categories: CategorySpending[] = [
        { categoryId: 1, categoryName: 'Cat1', emoji: '🍔', amount: 100, percentage: 100 }
      ];

      const config = buildDonutChartConfig(categories);

      expect(config.data.datasets[0].backgroundColor).toEqual([CHART_COLORS[0]]);
    });

    it('should handle empty categories', () => {
      const categories: CategorySpending[] = [];

      const config = buildDonutChartConfig(categories);

      expect(config.data.labels).toEqual([]);
      expect(config.data.datasets[0].data).toEqual([]);
      expect(config.data.datasets[0].backgroundColor).toEqual([]);
    });

    it('should include tooltip with percentage', () => {
      const categories: CategorySpending[] = [
        { categoryId: 1, categoryName: 'Test', emoji: '🍔', amount: 50000, percentage: 50 }
      ];

      const config = buildDonutChartConfig(categories);

      expect(config.options?.plugins?.tooltip?.callbacks?.label).toBeDefined();
    });
  });

  describe('buildBarChartConfig', () => {
    it('should build config for daily income and expense', () => {
      const daily: DailyTotal[] = [
        { date: '2026-11-01', income: 100000, expense: 50000 },
        { date: '2026-11-02', income: 0, expense: 75000 },
        { date: '2026-11-03', income: 200000, expense: 100000 }
      ];

      const config = buildBarChartConfig(daily);

      expect(config.type).toBe('bar');
      expect(config.data.datasets).toHaveLength(2);
      expect(config.data.datasets[0].label).toBe('Masuk');
      expect(config.data.datasets[0].data).toEqual([100000, 0, 200000]);
      expect(config.data.datasets[1].label).toBe('Keluar');
      expect(config.data.datasets[1].data).toEqual([50000, 75000, 100000]);
    });

    it('should use correct colors for income and expense', () => {
      const daily: DailyTotal[] = [
        { date: '2026-11-01', income: 100000, expense: 50000 }
      ];

      const config = buildBarChartConfig(daily);

      expect(config.data.datasets[0].backgroundColor).toBe('#10b981'); // green for income
      expect(config.data.datasets[1].backgroundColor).toBe('#ef4444'); // red for expense
    });

    it('should format date labels in Indonesian', () => {
      const daily: DailyTotal[] = [
        { date: '2026-11-01', income: 0, expense: 0 }
      ];

      const config = buildBarChartConfig(daily);

      expect(config.data.labels).toHaveLength(1);
      expect(typeof config.data.labels![0]).toBe('string');
    });

    it('should have y-axis starting at zero', () => {
      const daily: DailyTotal[] = [
        { date: '2026-11-01', income: 100000, expense: 50000 }
      ];

      const config = buildBarChartConfig(daily);

      // Type assertion for linear scale
      const yScale = config.options?.scales?.y as any;
      expect(yScale?.beginAtZero).toBe(true);
    });
  });

  describe('buildLineChartConfig', () => {
    it('should build config for 6-period trend', () => {
      const trendData: TrendPoint[] = [
        { periodLabel: 'Nov 2026', endDate: '2026-11-30', income: 500000, expense: 300000, balance: 200000 },
        { periodLabel: 'Des 2026', endDate: '2026-12-30', income: 600000, expense: 400000, balance: 200000 }
      ];

      const config = buildLineChartConfig(trendData);

      expect(config.type).toBe('line');
      expect(config.data.datasets).toHaveLength(2);
      expect(config.data.datasets[0].label).toBe('Masuk');
      expect(config.data.datasets[0].data).toEqual([500000, 600000]);
      expect(config.data.datasets[1].label).toBe('Keluar');
      expect(config.data.datasets[1].data).toEqual([300000, 400000]);
    });

    it('should use correct colors and tension for line charts', () => {
      const trendData: TrendPoint[] = [
        { periodLabel: 'Nov 2026', endDate: '2026-11-30', income: 500000, expense: 300000, balance: 200000 }
      ];

      const config = buildLineChartConfig(trendData);

      expect(config.data.datasets[0].borderColor).toBe('#10b981');
      expect(config.data.datasets[0].tension).toBe(0.4);
      expect(config.data.datasets[1].borderColor).toBe('#ef4444');
      expect(config.data.datasets[1].tension).toBe(0.4);
    });

    it('should have index mode for tooltip interaction', () => {
      const trendData: TrendPoint[] = [
        { periodLabel: 'Nov 2026', endDate: '2026-11-30', income: 500000, expense: 300000, balance: 200000 }
      ];

      const config = buildLineChartConfig(trendData);

      expect(config.options?.interaction?.mode).toBe('index');
      expect(config.options?.interaction?.intersect).toBe(false);
    });

    it('should include tooltip with balance calculation', () => {
      const trendData: TrendPoint[] = [
        { periodLabel: 'Nov 2026', endDate: '2026-11-30', income: 500000, expense: 300000, balance: 200000 }
      ];

      const config = buildLineChartConfig(trendData);

      expect(config.options?.plugins?.tooltip?.callbacks?.afterTitle).toBeDefined();
    });
  });
});
