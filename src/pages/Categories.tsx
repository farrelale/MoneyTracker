import { useState, useEffect } from 'preact/hooks';
import { route } from 'preact-router';
import { db, Category } from '../db/schema';

interface RouteProps {
  path?: string;
}

type CategoryType = 'expense' | 'income';

export function Categories(_props: RouteProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeTab, setActiveTab] = useState<CategoryType>('expense');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCategories();
  }, [activeTab]);

  const loadCategories = async () => {
    setLoading(true);
    
    // Ambil kategori berdasarkan tipe yang aktif
    const cats = await db.categories
      .where('type')
      .equals(activeTab)
      .toArray();
    
    // Urutkan: kategori bawaan dulu, lalu custom, alfabetis
    cats.sort((a, b) => {
      if (a.isDefault && !b.isDefault) return -1;
      if (!a.isDefault && b.isDefault) return 1;
      return a.name.localeCompare(b.name);
    });
    
    setCategories(cats);
    setLoading(false);
  };

  const handleAddCategory = () => {
    route(`/categories/new?type=${activeTab}`);
  };

  const handleEditCategory = (categoryId: number) => {
    route(`/categories/${categoryId}/edit`);
  };

  const handleToggleHidden = async (category: Category) => {
    if (category.hiddenAt) {
      // Tampilkan kembali
      await db.categories.update(category.id!, { hiddenAt: undefined });
    } else {
      // Sembunyikan
      await db.categories.update(category.id!, { hiddenAt: Date.now() });
    }
    await loadCategories();
  };

  const handleDeleteCustom = async (category: Category) => {
    if (category.isDefault) {
      alert('Kategori bawaan tidak bisa dihapus permanen, hanya disembunyikan');
      return;
    }
    
    // Cek apakah ada transaksi yang menggunakan kategori ini
    const txCount = await db.transactions
      .where('categoryId')
      .equals(category.id!)
      .count();
    
    const confirmed = confirm(
      txCount > 0
        ? `Kategori "${category.name}" digunakan oleh ${txCount} transaksi.\n\n` +
          `Kategori akan disembunyikan (soft-delete). Transaksi lama tetap menampilkan nama dan emoji lama.\n\n` +
          `Lanjutkan?`
        : `Yakin menghapus kategori "${category.name}"?`
    );
    
    if (confirmed) {
      if (txCount > 0) {
        // Soft-delete
        await db.categories.update(category.id!, { hiddenAt: Date.now() });
      } else {
        // Hard-delete jika tidak ada transaksi
        await db.categories.delete(category.id!);
      }
      await loadCategories();
    }
  };

  if (loading) {
    return (
      <div class="page">
        <div class="page-header">
          <button class="btn-back" onClick={() => route('/settings')}>‹ Kembali</button>
          <h1>Kategori</h1>
        </div>
        <div class="loading">
          <p>Memuat data...</p>
        </div>
      </div>
    );
  }

  const visibleCategories = categories.filter(c => !c.hiddenAt);
  const hiddenCategories = categories.filter(c => c.hiddenAt);

  return (
    <div class="page">
      <div class="page-header">
        <button class="btn-back" onClick={() => route('/settings')}>‹ Kembali</button>
        <h1>Kategori</h1>
        <button class="btn-primary" onClick={handleAddCategory}>
          + Baru
        </button>
      </div>
      
      <div class="page-content">
        {/* Tab Pengeluaran / Pemasukan */}
        <div class="tabs">
          <button 
            class={`tab ${activeTab === 'expense' ? 'active' : ''}`}
            onClick={() => setActiveTab('expense')}
          >
            Pengeluaran
          </button>
          <button 
            class={`tab ${activeTab === 'income' ? 'active' : ''}`}
            onClick={() => setActiveTab('income')}
          >
            Pemasukan
          </button>
        </div>

        {/* Kategori Visible */}
        <div class="category-section">
          <h3>Kategori Aktif</h3>
          {visibleCategories.length === 0 ? (
            <div class="empty-state">
              <p>Belum ada kategori {activeTab === 'expense' ? 'pengeluaran' : 'pemasukan'}</p>
              <button class="btn-primary" onClick={handleAddCategory}>
                + Buat Kategori
              </button>
            </div>
          ) : (
            <div class="category-list">
              {visibleCategories.map(category => (
                <div key={category.id} class="category-item">
                  <div class="category-item-left" onClick={() => handleEditCategory(category.id!)}>
                    <span class="category-emoji">{category.emoji}</span>
                    <div class="category-info">
                      <div class="category-name">
                        {category.name}
                        {category.isDefault && <span class="badge-default">Bawaan</span>}
                      </div>
                    </div>
                  </div>
                  <div class="category-item-actions">
                    <button 
                      class="btn-icon"
                      onClick={() => handleToggleHidden(category)}
                      title="Sembunyikan"
                    >
                      👁️‍🗨️
                    </button>
                    {!category.isDefault && (
                      <button 
                        class="btn-icon btn-danger"
                        onClick={() => handleDeleteCustom(category)}
                        title="Hapus"
                      >
                        🗑️
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Kategori Hidden */}
        {hiddenCategories.length > 0 && (
          <div class="category-section">
            <h3>Kategori Disembunyikan</h3>
            <div class="category-list">
              {hiddenCategories.map(category => (
                <div key={category.id} class="category-item hidden">
                  <div class="category-item-left">
                    <span class="category-emoji">{category.emoji}</span>
                    <div class="category-info">
                      <div class="category-name">
                        {category.name}
                        {category.isDefault && <span class="badge-default">Bawaan</span>}
                      </div>
                    </div>
                  </div>
                  <div class="category-item-actions">
                    <button 
                      class="btn-secondary btn-sm"
                      onClick={() => handleToggleHidden(category)}
                    >
                      Tampilkan
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
