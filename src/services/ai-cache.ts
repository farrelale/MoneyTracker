import { db } from '../db/schema';
import type { AiContext } from '../utils/ai-context';
import type { Period } from '../utils/period';

/**
 * Generate hash dari data context untuk caching
 * Hash sederhana dari JSON string
 */
function hashData(data: any): string {
  const str = JSON.stringify(data);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return hash.toString(36);
}

/**
 * Get cached AI summary jika ada dan masih valid
 */
export async function getCachedAiSummary(
  provider: string,
  model: string,
  periodType: string,
  period: Period,
  context: AiContext
): Promise<string | null> {
  const dataHash = hashData({
    summary: context.summary,
    categoryBreakdown: context.categoryBreakdown,
    pocketBalances: context.pocketBalances
  });

  const cached = await db.aiSummaryCache
    .where('[provider+model+periodType+periodStart+periodEnd+dataHash]')
    .equals([provider, model, periodType, period.start, period.end, dataHash])
    .first();

  return cached ? cached.summary : null;
}

/**
 * Save AI summary ke cache
 */
export async function saveAiSummaryCache(
  provider: string,
  model: string,
  periodType: string,
  period: Period,
  context: AiContext,
  summary: string
): Promise<void> {
  const dataHash = hashData({
    summary: context.summary,
    categoryBreakdown: context.categoryBreakdown,
    pocketBalances: context.pocketBalances
  });

  await db.aiSummaryCache.add({
    provider,
    model,
    periodType,
    periodStart: period.start,
    periodEnd: period.end,
    dataHash,
    summary,
    createdAt: Date.now()
  });
}

/**
 * Clear old cache entries (lebih dari 30 hari)
 */
export async function clearOldAiCache(): Promise<void> {
  const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
  
  const oldEntries = await db.aiSummaryCache
    .where('createdAt')
    .below(thirtyDaysAgo)
    .toArray();

  if (oldEntries.length > 0) {
    const ids = oldEntries.map(e => e.id!);
    await db.aiSummaryCache.bulkDelete(ids);
  }
}
