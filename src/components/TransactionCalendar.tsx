import { useState, useEffect } from 'preact/hooks';
import { db, Transaction, Category, Pocket } from '../db/schema';
import { formatNumber } from '../utils/calculator';
import { IconChevronLeft, IconChevronRight } from './Icons';

interface TransactionWithDetails extends Transaction {
  category?: Category;
  pocket?: Pocket;
  fromPocket?: Pocket;
  toPocket?: Pocket;
}

interface DayData {
  date: Date;
  dateStr: string;
  income: number;
  expense: number;
  transactions: TransactionWithDetails[];
  isCurrentMonth: boolean;
  isPeriodStart: boolean;
}

export function TransactionCalendar() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [calendarData, setCalendarData] = useState<DayData[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodStartDay, setPeriodStartDay] = useState(25);

  useEffect(() => {
    loadPeriodStartDay();
  }, []);

  useEffect(() => {
    loadCalendarData();
  }, [currentMonth]);

  const loadPeriodStartDay = async () => {
    try {
      const setting = await db.settings.get('periodStartDay');
      if (setting) {
        setPeriodStartDay(parseInt(setting.value, 10));
      }
    } catch (error) {
      console.error('Error loading period start day:', error);
    }
  };

  const loadCalendarData = async () => {
    setLoading(true);
    
    try {
      const year = currentMonth.getFullYear();
      const month = currentMonth.getMonth();
      
      // Get first and last day of calendar view
      const firstDayOfMonth = new Date(year, month, 1);
      const lastDayOfMonth = new Date(year, month + 1, 0);
      
      // Start from Sunday before first day
      const startDate = new Date(firstDayOfMonth);
      startDate.setDate(startDate.getDate() - startDate.getDay());
      
      // End on Saturday after last day
      const endDate = new Date(lastDayOfMonth);
      endDate.setDate(endDate.getDate() + (6 - endDate.getDay()));
      
      // Load all transactions in range
      const startDateStr = formatDateStr(startDate);
      const endDateStr = formatDateStr(endDate);
      
      const allTransactions = await db.transactions
        .where('date')
        .between(startDateStr, endDateStr, true, true)
        .toArray();
      
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      // Filter out deleted and future transactions
      const validTransactions = allTransactions.filter(tx => {
        if (tx.deletedAt) return false;
        const txDate = new Date(tx.date + 'T00:00:00');
        return txDate <= today;
      });
      
      // Load details for transactions
      const transactionsWithDetails: TransactionWithDetails[] = [];
      for (const tx of validTransactions) {
        const details: TransactionWithDetails = { ...tx };
        
        if (tx.type === 'transfer') {
          if (tx.fromPocketId) {
            details.fromPocket = await db.pockets.get(tx.fromPocketId);
          }
          if (tx.toPocketId) {
            details.toPocket = await db.pockets.get(tx.toPocketId);
          }
        } else {
          details.category = await db.categories.get(tx.categoryId);
          if (tx.pocketId) {
            details.pocket = await db.pockets.get(tx.pocketId);
          }
        }
        
        transactionsWithDetails.push(details);
      }
      
      // Build calendar grid
      const days: DayData[] = [];
      const current = new Date(startDate);
      
      while (current <= endDate) {
        const dateStr = formatDateStr(current);
        const dayTransactions = transactionsWithDetails.filter(tx => tx.date === dateStr);
        
        const income = dayTransactions
          .filter(tx => tx.type === 'income')
          .reduce((sum, tx) => sum + tx.amount, 0);
        
        const expense = dayTransactions
          .filter(tx => tx.type === 'expense')
          .reduce((sum, tx) => sum + tx.amount, 0);
        
        const isCurrentMonth = current.getMonth() === month;
        const isPeriodStart = current.getDate() === periodStartDay;
        
        days.push({
          date: new Date(current),
          dateStr,
          income,
          expense,
          transactions: dayTransactions,
          isCurrentMonth,
          isPeriodStart
        });
        
        current.setDate(current.getDate() + 1);
      }
      
      setCalendarData(days);
      setLoading(false);
    } catch (error) {
      console.error('Error loading calendar data:', error);
      setLoading(false);
    }
  };

  const formatDateStr = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const formatAmount = (amount: number): string => {
    if (amount >= 1000000) {
      return `${Math.floor(amount / 1000000)}jt`;
    } else if (amount >= 1000) {
      return `${Math.floor(amount / 1000)}rb`;
    }
    return String(amount);
  };

  const goToPreviousMonth = () => {
    setCurrentMonth(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(newDate.getMonth() - 1);
      return newDate;
    });
    setSelectedDate(null);
  };

  const goToNextMonth = () => {
    setCurrentMonth(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(newDate.getMonth() + 1);
      return newDate;
    });
    setSelectedDate(null);
  };

  const handleDateClick = (day: DayData) => {
    if (day.transactions.length > 0) {
      setSelectedDate(day.date);
    } else {
      setSelectedDate(null);
    }
  };

  const selectedDayData = selectedDate 
    ? calendarData.find(d => d.date.getTime() === selectedDate.getTime())
    : null;

  const monthLabel = currentMonth.toLocaleDateString('id-ID', { 
    month: 'long', 
    year: 'numeric' 
  });

  if (loading) {
    return (
      <div class="calendar-loading">
        <p>Memuat kalender...</p>
      </div>
    );
  }

  return (
    <div class="transaction-calendar">
      {/* Month navigation */}
      <div class="calendar-header">
        <button 
          class="calendar-nav-btn"
          onClick={goToPreviousMonth}
          aria-label="Bulan sebelumnya"
        >
          <IconChevronLeft size={20} />
        </button>
        <h2 class="calendar-month-label">{monthLabel}</h2>
        <button 
          class="calendar-nav-btn"
          onClick={goToNextMonth}
          aria-label="Bulan berikutnya"
        >
          <IconChevronRight size={20} />
        </button>
      </div>

      {/* Calendar grid */}
      <div class="calendar-grid">
        {/* Week day headers */}
        {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(day => (
          <div key={day} class="calendar-weekday">
            {day}
          </div>
        ))}
        
        {/* Date cells */}
        {calendarData.map((day, index) => {
          const isSelected = selectedDate && day.date.getTime() === selectedDate.getTime();
          const isToday = day.dateStr === formatDateStr(new Date());
          const hasTransactions = day.transactions.length > 0;
          
          return (
            <button
              key={index}
              class={`calendar-day ${!day.isCurrentMonth ? 'other-month' : ''} ${isSelected ? 'selected' : ''} ${isToday ? 'today' : ''} ${hasTransactions ? 'has-transactions' : ''}`}
              onClick={() => handleDateClick(day)}
              disabled={!hasTransactions}
            >
              <div class="day-number">
                {day.date.getDate()}
                {day.isPeriodStart && <span class="period-marker"></span>}
              </div>
              {hasTransactions && (
                <div class="day-amounts">
                  {day.income > 0 && (
                    <span class="day-income">+{formatAmount(day.income)}</span>
                  )}
                  {day.expense > 0 && (
                    <span class="day-expense">-{formatAmount(day.expense)}</span>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected day details */}
      {selectedDayData && (
        <div class="calendar-details">
          <h3 class="details-header">
            {selectedDayData.date.toLocaleDateString('id-ID', { 
              weekday: 'long', 
              day: 'numeric', 
              month: 'long',
              year: 'numeric'
            })}
          </h3>
          
          <div class="details-transactions">
            {selectedDayData.transactions.map(tx => (
              <div key={tx.id} class="detail-transaction-item">
                <div class="detail-tx-icon">
                  {tx.type === 'transfer' ? '🔁' : (tx.category?.emoji || '📦')}
                </div>
                
                <div class="detail-tx-info">
                  <div class="detail-tx-name">
                    {tx.type === 'transfer' 
                      ? `${tx.fromPocket?.name} → ${tx.toPocket?.name}`
                      : (tx.category?.name || 'Kategori tidak ditemukan')
                    }
                  </div>
                  {tx.note && (
                    <div class="detail-tx-note">{tx.note}</div>
                  )}
                </div>
                
                <div class={`detail-tx-amount ${tx.type === 'income' ? 'positive' : tx.type === 'expense' ? 'negative' : 'neutral'}`}>
                  {tx.type === 'income' && '+'}
                  {tx.type === 'expense' && '-'}
                  Rp {formatNumber(tx.amount)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
