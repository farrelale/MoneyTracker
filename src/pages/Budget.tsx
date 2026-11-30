import { useState, useEffect } from 'preact/hooks';
import { route } from 'preact-router';
import { db } from '../db/schema';
import { getBudgetStatus, BudgetStatus } from '../utils/budget';
import { getCurrentPeriod } from '../utils/period';
import { formatNumber } from '../utils/calculator';
import { getPeriodSummary } from '../utils/stats';

interface RouteProps {
  path?: string;
}

interface BudgetWithCategory extends BudgetStatus {
  categoryName: string;
  emoji: string;
}

export function Budget(_props: RouteProps) {
  const [budgets, setBudgets] = useState<BudgetWithCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodStartDay, setPeriodStartDay] = useState(25);
  const [totalIncome, setTotalIncome] = useState(0);
  const [totalBudget, setTotalBudget] = useState(0);
  const [totalSpending, setTotalSpending] = useState(0);

  useEffect(() => {
    loadBudgets();
  }, []);

  const loadBudgets = async () => {
    setLoading(true);
    
    // Get period start day
    const periodSetting = await db.settings.get('periodStartDay');
    const startDay = periodSetting ? parseInt(periodSetting.value) : 25;
    setPeriodStartDay(startDay);
    
    const period = getCurrentPeriod(startDay);
    
    // Get period summary for income
    const summary = await getPeriodSummary(period);
    setTotalIncome(summary.income);
    
    // Get all budgets
    const allBudgets = await db.budgets.toArray();
    const categories = await db.categories.toArray();
    const categoryMap = new Map(categories.map(c => [c.id!, c]));
    
    const budgetData: BudgetWithCategory[] = [];
    let sumBudget = 0;
    let sumSpending = 0;
    
    for (const budget of allBudgets) {
      const status = await getBudgetStatus(budget.categoryId, period);
      if (status) {
        const category = categoryMap.get(budget.categoryId);
        budgetData.push({
          ...status,
          categoryName: category?.name || 'Unknown',
          emoji: category?.emoji || '📦'
        });
        sumBudget += status.budget;
        sumSpending += status.spending;
      }
    }
    
    // Sort by spending percentage descending
    budgetData.sort((a, b) => b.percentage - a.percentage);
    
    setBudgets(budgetData);
    setTotalBudget(sumBudget);
    setTotalSpending(sumSpending);
    setLoading(false);
  };

  const handleDelete = async (categoryId: number) => {
    if (!confirm('Hapus budget ini?')) return;
    
    await db.budgets.where('categoryId').equals(categoryId).delete();
    loadBudgets();
  };

  const getBarColor = (color: string) => {
    switch (color) {
      case 'green': return 'var(--color-success)';
      case 'yellow': return 'var(--color-warning)';
      case 'red': return 'var(--color-danger)';
      default: return 'var(--color-success)';
    }
  };

  const budgetVsIncomePercentage = totalIncome === 0 ? 0 : (totalBudget / totalIncome) * 100;
  const remainingIncome = totalIncome - totalSpending;

  if (loading) {
    return (
      <div class="page">
        <div class="page-header">
          <button class="btn-back" onClick={() => window.history.back()}>‹</button>
          <div>
            <h1>Budget</h1>
            <p>Atur budget bulanan</p>
          </div>
        </div>
        <div class="loading">
          <p>Memuat data...</p>
        </div>
      </div>
    );
  }

  return (
    <div class="page">
      <div class="page-header">
        <button class="btn-back" onClick={() => window.history.back()}>‹</button>
        <div class="page-header-content">
          <h1>Budget</h1>
          <p>Periode bulanan dimulai tanggal {periodStartDay}</p>
        </div>
        <button class="btn-add" onClick={() => route('/budget/new')}>+</button>
      </div>

      <div class="page-content">
        {/* Summary Card */}
        <div class="budget-summary-card">
          <div class="budget-summary-row">
            <span class="label">Income Periode Ini</span>
            <span class="value income">Rp {formatNumber(totalIncome)}</span>
          </div>
          <div class="budget-summary-row">
            <span class="label">Total Budget</span>
            <span class="value">Rp {formatNumber(totalBudget)}</span>
          </div>
          <div class="budget-summary-row">
            <span class="label">Budget vs Income</span>
            <span class="value">{budgetVsIncomePercentage.toFixed(1)}%</span>
          </div>
          <div class="budget-summary-row">
            <span class="label">Sisa Income</span>
            <span class={`value ${remainingIncome < 0 ? 'negative' : 'positive'}`}>
              Rp {formatNumber(remainingIncome)}
            </span>
          </div>
        </div>

        {/* Budget List */}
        {budgets.length === 0 ? (
          <div class="empty-state">
            <p class="empty-icon">🎯</p>
            <p>Belum ada budget diatur</p>
            <p class="text-muted">Tap tombol + untuk mulai mengatur budget</p>
          </div>
        ) : (
          <div class="budget-list">
            {budgets.map(budget => (
              <div 
                key={budget.categoryId} 
                class="budget-item"
                onClick={() => route(`/budget/${budget.categoryId}/edit`)}
              >
                <div class="budget-item-header">
                  <div class="budget-category">
                    <span class="emoji">{budget.emoji}</span>
                    <span class="name">{budget.categoryName}</span>
                  </div>
                  <div class="budget-amount">
                    <span class="spending">Rp {formatNumber(budget.spending)}</span>
                    <span class="separator">/</span>
                    <span class="budget-total">Rp {formatNumber(budget.budget)}</span>
                  </div>
                </div>
                
                <div class="budget-progress">
                  <div 
                    class="budget-progress-bar" 
                    style={{
                      width: `${Math.min(budget.percentage, 100)}%`,
                      backgroundColor: getBarColor(budget.color)
                    }}
                  />
                </div>
                
                <div class="budget-item-footer">
                  <span class={`percentage ${budget.color}`}>
                    {budget.percentage.toFixed(1)}%
                  </span>
                  <button 
                    class="btn-delete-small"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(budget.categoryId);
                    }}
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
