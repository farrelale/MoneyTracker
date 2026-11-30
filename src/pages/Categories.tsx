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
    // Cek minimal 1 kategori aktif per jenis
    const activeCategories = categories.filter(c => !c.hiddenAt && c.type === category.type);
    
    if (!category.hiddenAt && activeCategories.length <= 1) {
      alert('Harus ada minimal 1 kategori aktif untuk transaksi. Tidak bisa menyembunyikan kategori terakhir.');
      return;
    }
    
    if (category.hiddenAt) {
      // Tampilkan kembali
      await db.categories.update(category.id!, { hiddenAt: undefined });
    } else {
      // Sembunyikan (soft-delete)
      await db.categories.update(category.id!, { hiddenAt: Date.now() });
    }
    await loadCategories();
  };

  const handleRestoreAllDefaults = async () => {
    const confirmed = confirm('Pulihkan semua kategori bawaan yang disembunyikan?');
    if (!confirmed) return;
    
    // Ambil semua kategori bawaan yang disembunyikan
    const hiddenDefaults = await db.categories
      .where('isDefault')
      .equals(1)
      .and(c => c.hiddenAt !== undefined)
      .toArray();
    
    // Pulihkan semuanya
    for (const cat of hiddenDefaults) {
      await db.categories.update(cat.id!, { hiddenAt: undefined });
    }
    
    await loadCategories();
    alert(`${hiddenDefaults.length} kategori bawaan berhasil dipulihkan`);
  };

  const handleDeleteCustom = async (category: Category) => {
    // Kategori bawaan sekarang bisa dihapus (soft-delete) seperti kategori custom
    
    // Cek minimal 1 kategori aktif
    const activeCategories = categories.filter(c => !c.hiddenAt && c.type === category.type);
    if (activeCategories.length <= 1) {
      alert('Harus ada minimal 1 kategori aktif untuk transaksi. Tidak bisa menghapus kategori terakhir.');
      return;
    }
    
    // Cek apakah ada transaksi yang menggunakan kategori ini
    const txCount = await db.transactions
      .where('categoryId')
      .equals(category.id!)
      .count();
    
    const categoryType = category.isDefault ? 'bawaan' : 'custom';
    
    const confirmed = confirm(
      txCount > 0
        ? `Kategori ${categoryType} "${category.name}" digunakan oleh ${txCount} transaksi.\n\n` +
          `Kategori akan disembunyikan (soft-delete). Transaksi lama tetap menampilkan nama dan emoji lama.\n\n` +
          `Lanjutkan?`
        : `Yakin menghapus kategori ${categoryType} "${category.name}"?`
    );
    
    if (confirmed) {
      if (txCount > 0 || category.isDefault) {
        // Soft-delete untuk kategori yang punya transaksi atau kategori bawaan
        await db.categories.update(category.id!, { hiddenAt: Date.now() });
      } else {
        // Hard-delete hanya untuk kategori custom tanpa transaksi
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

        {/* Tombol Pulihkan Kategori Bawaan */}
        {hiddenCategories.some(c => c.isDefault) && (
          <div class="restore-defaults-section">
            <button class="btn-secondary btn-sm" onClick={handleRestoreAllDefaults}>
              🔄 Pulihkan Kategori Bawaan
            </button>
          </div>
        )}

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
                    <button 
                      class="btn-icon btn-danger"
                      onClick={() => handleDeleteCustom(category)}
                      title="Hapus"
                    >
                      🗑️
                    </button>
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
