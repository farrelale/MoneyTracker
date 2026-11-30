import { useState, useEffect } from 'preact/hooks';
import { route } from 'preact-router';
import { db, Pocket } from '../db/schema';
import { calculatePocketBalance } from '../utils/balance';
import { formatNumber } from '../utils/calculator';
import { getBudgetStatus, BudgetStatus } from '../utils/budget';
import { getCurrentPeriod, formatPeriodLabelFull } from '../utils/period';
import { BackupReminder } from '../components/BackupReminder';
import { StorageWarning } from '../components/StorageWarning';
interface RouteProps {
  path?: string;
}

interface PocketWithBalance extends Pocket {
  balance: number;
}

interface BudgetSummaryItem extends BudgetStatus {
  categoryName: string;
  emoji: string;
}

interface RecentTransactionDisplay {
  id: number;
  emoji: string;
  title: string;
  pocketInfo: string;
  amount: number;
  amountClass: 'positive' | 'negative' | 'neutral';
  amountPrefix: string;
  isTransfer: boolean;
}

interface PeriodInfo {
  start: string;
  end: string;
  startDay: number;
}

export function Home(_props: RouteProps) {
  const [pockets, setPockets] = useState<PocketWithBalance[]>([]);
  const [totalBalance, setTotalBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [topBudgets, setTopBudgets] = useState<BudgetSummaryItem[]>([]);
  const [totalBudget, setTotalBudget] = useState(0);
  const [totalSpending, setTotalSpending] = useState(0);
  const [recentTransactions, setRecentTransactions] = useState<RecentTransactionDisplay[]>([]);
  const [periodInfo, setPeriodInfo] = useState<PeriodInfo | null>(null);

  useEffect(() => {
    loadBalances();
    loadBudgetSummary();
    loadRecentTransactions();
    loadPeriodInfo();
  }, []);

  const loadBalances = async () => {
    setLoading(true);
    
    // Ambil semua pocket yang tidak diarsip
    const allPockets = await db.pockets.filter(p => !p.archivedAt).toArray();
    
    // Hitung saldo setiap pocket
    const pocketsWithBalance: PocketWithBalance[] = [];
    let total = 0;
    
    for (const pocket of allPockets) {
      const balance = await calculatePocketBalance(pocket.id!);
      pocketsWithBalance.push({ ...pocket, balance });
      total += balance;
    }
    
    setPockets(pocketsWithBalance);
    setTotalBalance(total);
    setLoading(false);
  };

  const loadBudgetSummary = async () => {
    const periodSetting = await db.settings.get('periodStartDay');
    const startDay = periodSetting ? parseInt(periodSetting.value) : 25;
    const period = getCurrentPeriod(startDay);
    
    const budgets = await db.budgets.toArray();
    if (budgets.length === 0) return;
    
    const categories = await db.categories.toArray();
    const categoryMap = new Map(categories.map(c => [c.id!, c]));
    
    const budgetData: BudgetSummaryItem[] = [];
    let sumBudget = 0;
    let sumSpending = 0;
    
    for (const budget of budgets) {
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
    
    // Sort by percentage descending and take top 3
    budgetData.sort((a, b) => b.percentage - a.percentage);
    setTopBudgets(budgetData.slice(0, 3));
    setTotalBudget(sumBudget);
    setTotalSpending(sumSpending);
  };

  const loadPeriodInfo = async () => {
    const periodSetting = await db.settings.get('periodStartDay');
    const startDay = periodSetting ? parseInt(periodSetting.value) : 25;
    const period = getCurrentPeriod(startDay);
    
    setPeriodInfo({
      start: period.start,
      end: period.end,
      startDay
    });
  };

  const loadRecentTransactions = async () => {
    // Ambil 5 transaksi terakhir yang tidak dihapus
    const txs = await db.transactions
      .filter(tx => !tx.deletedAt)
      .reverse()
      .limit(5)
      .toArray();
    
    if (txs.length === 0) {
      setRecentTransactions([]);
      return;
    }
    
    // Load data terkait (kategori, pocket)
    const categories = await db.categories.toArray();
    const pocketsData = await db.pockets.toArray();
    const categoryMap = new Map(categories.map(c => [c.id!, c]));
    const pocketMap = new Map(pocketsData.map(p => [p.id!, p]));
    
    const displays: RecentTransactionDisplay[] = [];
    
    for (const tx of txs) {
      let emoji = '';
      let title = '';
      let pocketInfo = '';
      let amountClass: 'positive' | 'negative' | 'neutral' = 'neutral';
      let amountPrefix = '';
      let isTransfer = false;
      
      if (tx.type === 'transfer') {
        isTransfer = true;
        emoji = '🔁';
        const fromPocket = tx.fromPocketId ? pocketMap.get(tx.fromPocketId) : null;
        const toPocket = tx.toPocketId ? pocketMap.get(tx.toPocketId) : null;
        title = tx.note || 'Transfer';
        pocketInfo = `${fromPocket?.name || '?'} → ${toPocket?.name || '?'}`;
        amountClass = 'neutral';
        amountPrefix = '';
      } else {
        const category = categoryMap.get(tx.categoryId);
        emoji = category?.emoji || '📦';
        title = category?.name || 'Kategori Dihapus';
        if (tx.note) {
          title = `${title} - ${tx.note}`;
        }
        const pocket = tx.pocketId ? pocketMap.get(tx.pocketId) : null;
        pocketInfo = pocket?.name || 'Pocket Dihapus';
        
        if (tx.type === 'income') {
          amountClass = 'positive';
          amountPrefix = '+';
        } else {
          amountClass = 'negative';
          amountPrefix = '-';
        }
      }
      
      displays.push({
        id: tx.id!,
        emoji,
        title,
        pocketInfo,
        amount: tx.amount,
        amountClass,
        amountPrefix,
        isTransfer
      });
    }
    
    setRecentTransactions(displays);
  };

  const handlePrevCard = () => {
    setCurrentIndex(prev => (prev === 0 ? pockets.length : prev - 1));
  };

  const handleNextCard = () => {
    setCurrentIndex(prev => (prev === pockets.length ? 0 : prev + 1));
  };

  if (loading) {
    return (
      <div class="page">
        <div class="page-header">
          <h1>Home</h1>
          <p>Selamat datang di MoniKu</p>
        </div>
        <div class="loading">
          <p>Memuat data...</p>
        </div>
      </div>
    );
  }

  const displayBalance = currentIndex === 0 ? totalBalance : pockets[currentIndex - 1]?.balance || 0;
  const displayTitle = currentIndex === 0 ? 'Total Semua' : pockets[currentIndex - 1]?.name || '';
  const displayEmoji = currentIndex === 0 ? '💰' : pockets[currentIndex - 1]?.emoji || '';

  return (
    <div class="page">
      <div class="page-header">
        <h1>Home</h1>
        <p>Selamat datang di MoniKu</p>
      </div>
      
      <div class="page-content">
        {/* Storage Warning */}
        <StorageWarning />
        
        {/* Backup Reminder */}
        <BackupReminder />
        
        {/* Period Label */}
        {periodInfo && (
          <div class="period-label-home">
            {formatPeriodLabelFull(periodInfo.start, periodInfo.end)}
          </div>
        )}
        
        {/* Balance Card Slider */}
        <div class="balance-card-container">
          <button 
            class="card-nav-btn left" 
            onClick={handlePrevCard}
            disabled={pockets.length === 0}
          >
            ‹
          </button>
          
          <div 
            class="balance-card"
            onClick={() => {
              if (currentIndex > 0 && pockets[currentIndex - 1]) {
                route(`/pockets/${pockets[currentIndex - 1].id}`);
              }
            }}
            style={currentIndex > 0 ? "cursor: pointer;" : ""}
          >
            <div class="balance-card-title">
              <span class="balance-emoji">{displayEmoji}</span>
              <span>{displayTitle}</span>
            </div>
            <div class="balance-amount">
              Rp {formatNumber(displayBalance)}
            </div>
            <div class="balance-card-dots">
              {[...Array(pockets.length + 1)].map((_, i) => (
                <span 
                  key={i} 
                  class={`dot ${i === currentIndex ? 'active' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentIndex(i);
                  }}
                />
              ))}
            </div>
          </div>
          
          <button 
            class="card-nav-btn right" 
            onClick={handleNextCard}
            disabled={pockets.length === 0}
          >
            ›
          </button>
        </div>

        {/* Pocket List Summary */}
        <div class="home-section">
          <h2>Pocket</h2>
          <div class="pocket-summary-list">
            {pockets.length === 0 ? (
              <p class="text-muted">Belum ada pocket</p>
            ) : (
              pockets.map(pocket => (
                <div 
                  key={pocket.id} 
                  class="pocket-summary-item"
                  onClick={() => route(`/pockets/${pocket.id}`)}
                  style="cursor: pointer;"
                >
                  <span class="pocket-emoji">{pocket.emoji}</span>
                  <span class="pocket-name">{pocket.name}</span>
                  <span class={`pocket-balance ${pocket.balance < 0 ? 'negative' : ''}`}>
                    Rp {formatNumber(pocket.balance)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Budget Summary */}
        {topBudgets.length > 0 && (
          <div class="home-section">
            <div class="section-header">
              <h2>Spending vs Budget</h2>
              <button class="btn-link" onClick={() => route('/budget')}>
                Lihat semua
              </button>
            </div>
            
            <div class="budget-summary-card-home">
              {/* Total Progress */}
              <div class="total-budget-progress">
                <div class="budget-labels">
                  <span>Total</span>
                  <span>Rp {formatNumber(totalSpending)} / Rp {formatNumber(totalBudget)}</span>
                </div>
                <div class="budget-progress-bar-container">
                  <div 
                    class="budget-progress-bar-fill"
                    style={{
                      width: `${Math.min((totalSpending / totalBudget) * 100, 100)}%`,
                      backgroundColor: 
                        (totalSpending / totalBudget) < 0.7 ? 'var(--color-success)' :
                        (totalSpending / totalBudget) <= 1 ? 'var(--color-warning)' :
                        'var(--color-danger)'
                    }}
                  />
                </div>
              </div>
              
              {/* Top 3 Categories */}
              <div class="top-budgets">
                {topBudgets.map(budget => (
                  <div key={budget.categoryId} class="budget-item-mini">
                    <div class="budget-mini-header">
                      <span class="emoji">{budget.emoji}</span>
                      <span class="name">{budget.categoryName}</span>
                      <span class={`percentage ${budget.color}`}>
                        {budget.percentage.toFixed(0)}%
                      </span>
                    </div>
                    <div class="budget-progress-bar-container">
                      <div 
                        class="budget-progress-bar-fill"
                        style={{
                          width: `${Math.min(budget.percentage, 100)}%`,
                          backgroundColor: 
                            budget.color === 'green' ? 'var(--color-success)' :
                            budget.color === 'yellow' ? 'var(--color-warning)' :
                            'var(--color-danger)'
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        
        {/* Recent Transactions */}
        <div class="home-section">
          <div class="section-header">
            <h2>Transaksi Terakhir</h2>
            <button class="btn-link" onClick={() => route('/transactions')}>
              Lihat semua
            </button>
          </div>
          
          {recentTransactions.length === 0 ? (
            <p class="text-muted">Belum ada transaksi</p>
          ) : (
            <div class="recent-transactions-list">
              {recentTransactions.map(tx => (
                <div 
                  key={tx.id} 
                  class="recent-transaction-item"
                  onClick={() => route(`/transactions/edit/${tx.id}`)}
                >
                  <div class="transaction-left">
                    <span class="transaction-emoji">{tx.emoji}</span>
                    <div class="transaction-info">
                      <div class="transaction-title">{tx.title}</div>
                      <div class="transaction-pocket-info">{tx.pocketInfo}</div>
                    </div>
                  </div>
                  <div class={`transaction-amount ${tx.amountClass}`}>
                    {tx.amountPrefix}Rp {formatNumber(tx.amount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
