import { useState, useEffect } from 'preact/hooks';
import { route } from 'preact-router';
import { db, Category } from '../db/schema';
import { formatNumber } from '../utils/calculator';

interface RouteProps {
  path?: string;
  id?: string;
}

export function BudgetForm(props: RouteProps) {
  const isEdit = props.id !== undefined && props.id !== 'new';
  const categoryId = isEdit ? parseInt(props.id!) : undefined;

  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(categoryId || null);
  const [amount, setAmount] = useState('');
  const [availableCategories, setAvailableCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    
    if (isEdit && categoryId) {
      // Load existing budget
      const budget = await db.budgets.where('categoryId').equals(categoryId).first();
      if (budget) {
        setSelectedCategoryId(budget.categoryId);
        setAmount(budget.amount.toString());
      }
      
      // For edit, only show the selected category
      const category = await db.categories.get(categoryId);
      if (category) {
        setAvailableCategories([category]);
      }
    } else {
      // For new, show expense categories that don't have budget yet
      const allExpenseCategories = await db.categories
        .filter(c => c.type === 'expense' && !c.hiddenAt)
        .toArray();
      
      const existingBudgets = await db.budgets.toArray();
      const budgetedCategoryIds = new Set(existingBudgets.map(b => b.categoryId));
      
      const available = allExpenseCategories.filter(c => !budgetedCategoryIds.has(c.id!));
      setAvailableCategories(available);
    }
    
    setLoading(false);
  };

  const handleSave = async () => {
    if (!selectedCategoryId || !amount || parseInt(amount) <= 0) {
      alert('Pilih kategori dan isi nominal budget');
      return;
    }

    const budgetAmount = parseInt(amount);
    
    try {
      if (isEdit) {
        // Update existing
        await db.budgets
          .where('categoryId').equals(selectedCategoryId)
          .modify({
            amount: budgetAmount,
            updatedAt: Date.now()
          });
      } else {
        // Create new
        await db.budgets.add({
          categoryId: selectedCategoryId,
          amount: budgetAmount,
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
      }
      
      route('/budget');
    } catch (error) {
      console.error('Error saving budget:', error);
      alert('Gagal menyimpan budget');
    }
  };

  if (loading) {
    return (
      <div class="page">
        <div class="page-header">
          <button class="btn-back" onClick={() => window.history.back()}>‹</button>
          <h1>{isEdit ? 'Edit' : 'Atur'} Budget</h1>
        </div>
        <div class="loading">
          <p>Memuat data...</p>
        </div>
      </div>
    );
  }

  if (!isEdit && availableCategories.length === 0) {
    return (
      <div class="page">
        <div class="page-header">
          <button class="btn-back" onClick={() => window.history.back()}>‹</button>
          <h1>Atur Budget</h1>
        </div>
        <div class="empty-state">
          <p class="empty-icon">🎯</p>
          <p>Semua kategori sudah punya budget</p>
          <p class="text-muted">Hapus budget yang ada untuk mengatur yang baru</p>
        </div>
      </div>
    );
  }

  const selectedCategory = availableCategories.find(c => c.id === selectedCategoryId);
  const canSave = selectedCategoryId && amount && parseInt(amount) > 0;

  return (
    <div class="page">
      <div class="page-header">
        <button class="btn-back" onClick={() => window.history.back()}>‹</button>
        <div class="page-header-content">
          <h1>{isEdit ? 'Edit' : 'Atur'} Budget</h1>
        </div>
        <button 
          class="btn-save" 
          onClick={handleSave}
          disabled={!canSave}
        >
          Simpan
        </button>
      </div>

      <div class="page-content">
        <div class="form-section">
          <label class="form-label">Kategori Pengeluaran</label>
          
          {isEdit ? (
            <div class="form-field-static">
              <span class="emoji">{selectedCategory?.emoji}</span>
              <span>{selectedCategory?.name}</span>
              <p class="form-hint">Kategori tidak bisa diubah saat edit</p>
            </div>
          ) : (
            <div class="category-picker-inline">
              {availableCategories.map(category => (
                <button
                  key={category.id}
                  class={`category-option ${selectedCategoryId === category.id ? 'selected' : ''}`}
                  onClick={() => setSelectedCategoryId(category.id!)}
                >
                  <span class="emoji">{category.emoji}</span>
                  <span class="name">{category.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div class="form-section">
          <label class="form-label">Nominal Budget (per bulan)</label>
          <div class="amount-input-group">
            <span class="currency-prefix">Rp</span>
            <input
              type="number"
              class="amount-input"
              value={amount}
              onInput={(e) => setAmount((e.target as HTMLInputElement).value)}
              placeholder="0"
              min="1"
            />
          </div>
          {amount && parseInt(amount) > 0 && (
            <p class="form-hint">Rp {formatNumber(parseInt(amount))}</p>
          )}
        </div>

        <div class="info-box">
          <p class="info-icon">ℹ️</p>
          <p>Budget per bulan mengikuti periode bulanan (tanggal mulai di Setting)</p>
        </div>
      </div>
    </div>
  );
}
