import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../db/schema';
import { getCachedAiSummary, saveAiSummaryCache } from './ai-cache';
import type { AiContext } from '../utils/ai-context';

describe('AI Cache', () => {
  beforeEach(async () => {
    await db.aiSummaryCache.clear();
  });

  it('should return null when no cache exists', async () => {
    const context: AiContext = {
      currency: 'IDR',
      periodType: 'month',
      periodLabel: 'November 2026',
      summary: {
        totalIncome: 1000000,
        totalExpense: 500000,
        netBalance: 500000,
        transactionCount: 10
      },
      categoryBreakdown: [],
      pocketBalances: []
    };

    const cached = await getCachedAiSummary(
      'gemini',
      'gemini-1.5-flash',
      'month',
      { start: '2026-11-01', end: '2026-11-30' },
      context
    );

    expect(cached).toBeNull();
  });

  it('should save and retrieve cached summary', async () => {
    const context: AiContext = {
      currency: 'IDR',
      periodType: 'month',
      periodLabel: 'November 2026',
      summary: {
        totalIncome: 1000000,
        totalExpense: 500000,
        netBalance: 500000,
        transactionCount: 10
      },
      categoryBreakdown: [
        { categoryName: 'Makanan', emoji: '🍔', amount: 300000, percentage: 60 },
        { categoryName: 'Transport', emoji: '🚗', amount: 200000, percentage: 40 }
      ],
      pocketBalances: [
        { pocketName: 'Cash', balance: 500000 }
      ]
    };

    const period = { start: '2026-11-01', end: '2026-11-30' };
    const summary = 'Pengeluaran bulan ini naik 10% dari bulan lalu.';

    await saveAiSummaryCache(
      'gemini',
      'gemini-1.5-flash',
      'month',
      period,
      context,
      summary
    );

    const cached = await getCachedAiSummary(
      'gemini',
      'gemini-1.5-flash',
      'month',
      period,
      context
    );

    expect(cached).toBe(summary);
  });

  it('should return null if data hash changes', async () => {
    const context1: AiContext = {
      currency: 'IDR',
      periodType: 'month',
      periodLabel: 'November 2026',
      summary: {
        totalIncome: 1000000,
        totalExpense: 500000,
        netBalance: 500000,
        transactionCount: 10
      },
      categoryBreakdown: [],
      pocketBalances: []
    };

    const period = { start: '2026-11-01', end: '2026-11-30' };

    await saveAiSummaryCache(
      'gemini',
      'gemini-1.5-flash',
      'month',
      period,
      context1,
      'Original summary'
    );

    // Change data (new transaction added)
    const context2: AiContext = {
      ...context1,
      summary: {
        totalIncome: 1000000,
        totalExpense: 600000, // Changed
        netBalance: 400000,
        transactionCount: 11 // Changed
      }
    };

    const cached = await getCachedAiSummary(
      'gemini',
      'gemini-1.5-flash',
      'month',
      period,
      context2
    );

    // Should return null because data changed
    expect(cached).toBeNull();
  });

  it('should differentiate cache by provider', async () => {
    const context: AiContext = {
      currency: 'IDR',
      periodType: 'month',
      periodLabel: 'November 2026',
      summary: {
        totalIncome: 1000000,
        totalExpense: 500000,
        netBalance: 500000,
        transactionCount: 10
      },
      categoryBreakdown: [],
      pocketBalances: []
    };

    const period = { start: '2026-11-01', end: '2026-11-30' };

    // Save for Gemini
    await saveAiSummaryCache(
      'gemini',
      'gemini-1.5-flash',
      'month',
      period,
      context,
      'Gemini summary'
    );

    // Try to get for Custom provider
    const cached = await getCachedAiSummary(
      'custom',
      'gpt-3.5-turbo',
      'month',
      period,
      context
    );

    // Should return null because provider is different
    expect(cached).toBeNull();
  });

  it('should differentiate cache by model', async () => {
    const context: AiContext = {
      currency: 'IDR',
      periodType: 'month',
      periodLabel: 'November 2026',
      summary: {
        totalIncome: 1000000,
        totalExpense: 500000,
        netBalance: 500000,
        transactionCount: 10
      },
      categoryBreakdown: [],
      pocketBalances: []
    };

    const period = { start: '2026-11-01', end: '2026-11-30' };

    // Save for flash model
    await saveAiSummaryCache(
      'gemini',
      'gemini-1.5-flash',
      'month',
      period,
      context,
      'Flash summary'
    );

    // Try to get for pro model
    const cached = await getCachedAiSummary(
      'gemini',
      'gemini-1.5-pro',
      'month',
      period,
      context
    );

    // Should return null because model is different
    expect(cached).toBeNull();
  });

  it('should differentiate cache by period', async () => {
    const context: AiContext = {
      currency: 'IDR',
      periodType: 'month',
      periodLabel: 'November 2026',
      summary: {
        totalIncome: 1000000,
        totalExpense: 500000,
        netBalance: 500000,
        transactionCount: 10
      },
      categoryBreakdown: [],
      pocketBalances: []
    };

    // Save for November
    await saveAiSummaryCache(
      'gemini',
      'gemini-1.5-flash',
      'month',
      { start: '2026-11-01', end: '2026-11-30' },
      context,
      'November summary'
    );

    // Try to get for December
    const cached = await getCachedAiSummary(
      'gemini',
      'gemini-1.5-flash',
      'month',
      { start: '2026-12-01', end: '2026-12-31' },
      context
    );

    // Should return null because period is different
    expect(cached).toBeNull();
  });
});
