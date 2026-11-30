import { describe, it, expect } from 'vitest';
import { formatPeriodLabelFull } from './period';

describe('formatPeriodLabelFull', () => {
  it('should format same month period correctly', () => {
    const result = formatPeriodLabelFull('2026-11-25', '2026-12-24');
    expect(result).toBe('Periode 25 Nov - 24 Des 2026');
  });

  it('should format period within same month', () => {
    const result = formatPeriodLabelFull('2026-05-01', '2026-05-31');
    expect(result).toBe('Periode 1 - 31 Mei 2026');
  });

  it('should format period crossing year boundary', () => {
    const result = formatPeriodLabelFull('2025-12-25', '2026-01-24');
    expect(result).toBe('Periode 25 Des 2025 - 24 Jan 2026');
  });

  it('should format period with day 1 (normal month)', () => {
    const result = formatPeriodLabelFull('2026-03-01', '2026-03-31');
    expect(result).toBe('Periode 1 - 31 Mar 2026');
  });
});
