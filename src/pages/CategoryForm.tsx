import { useState, useEffect } from 'preact/hooks';
import { route } from 'preact-router';
import { db, Category } from '../db/schema';
import { validateAndExtractEmoji } from '../utils/emoji';

interface RouteProps {
  path?: string;
  id?: string;
  type?: string;
}

type CategoryType = 'expense' | 'income';

export function CategoryForm(props: RouteProps) {
  const isEdit = !!props.id;
  const categoryId = props.id ? parseInt(props.id) : 0;
  const urlType = props.type as CategoryType | undefined;
  
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('📦');
  const [customEmojiInput, setCustomEmojiInput] = useState('');
  const [emojiError, setEmojiError] = useState('');
  const [type, setType] = useState<CategoryType>(urlType || 'expense');
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isEdit) {
      loadCategory();
    }
  }, [categoryId]);

  const loadCategory = async () => {
    const category = await db.categories.get(categoryId);
    if (!category) {
      route('/categories');
      return;
    }
    
    setName(category.name);
    setEmoji(category.emoji);
    setType(category.type);
    setLoading(false);
  };

  const validateName = async (): Promise<boolean> => {
    const trimmedName = name.trim();
    
    if (!trimmedName) {
      setError('Nama kategori tidak boleh kosong');
      return false;
    }
    
    // Cek duplikasi nama dalam tipe yang sama (kecuali untuk kategori yang sedang diedit)
    const existing = await db.categories
      .where('type')
      .equals(type)
      .filter(c => !c.hiddenAt && c.name.toLowerCase() === trimmedName.toLowerCase())
      .toArray();
    
    if (existing.length > 0 && (!isEdit || existing[0].id !== categoryId)) {
      setError('Nama kategori sudah digunakan untuk tipe ini');
      return false;
    }
    
    setError('');
    return true;
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    
    if (!(await validateName())) {
      return;
    }
    
    setSaving(true);
    
    try {
      const now = Date.now();
      const categoryData: Partial<Category> = {
        name: name.trim(),
        emoji
      };
      
      if (isEdit) {
        // Update
        await db.categories.update(categoryId, categoryData);
      } else {
        // Buat baru
        await db.categories.add({
          ...categoryData,
          type,
          isDefault: false,
          createdAt: now
        } as Category);
      }
      
      route('/categories');
    } catch (err) {
      setError('Gagal menyimpan kategori');
      setSaving(false);
    }
  };

  const handleCustomEmojiInput = (value: string) => {
    setCustomEmojiInput(value);
    setEmojiError('');
    
    if (value.trim()) {
      const result = validateAndExtractEmoji(value);
      if (result.error) {
        setEmojiError(result.error);
      } else if (result.emoji) {
        setEmoji(result.emoji);
        setEmojiError('');
      }
    }
  };

  const handleCancel = () => {
    route('/categories');
  };

  if (loading) {
    return (
      <div class="page">
        <div class="page-header">
          <button class="btn-back" onClick={handleCancel}>‹ Batal</button>
          <h1>{isEdit ? 'Edit' : 'Tambah'} Kategori</h1>
        </div>
        <div class="loading">
          <p>Memuat data...</p>
        </div>
      </div>
    );
  }

  // Emoji list untuk kategori
  const expenseEmojis = ['🍔', '🚗', '🛒', '💳', '🏥', '🎬', '📦', '🏠', '💡', '📱', '👕', '🎓', '✈️', '🎁', '☕'];
  const incomeEmojis = ['💼', '💰', '🎯', '📈', '🏆', '💎', '🎨', '💵', '🏦'];
  const emojiList = type === 'expense' ? expenseEmojis : incomeEmojis;

  return (
    <div class="page">
      <div class="page-header">
        <button class="btn-back" onClick={handleCancel}>‹ Batal</button>
        <h1>{isEdit ? 'Edit' : 'Tambah'} Kategori</h1>
      </div>
      
      <div class="page-content">
        <form class="form" onSubmit={handleSubmit}>
          {error && <div class="error-message">{error}</div>}
          
          <div class="form-group">
            <label>Nama Kategori *</label>
            <input 
              type="text"
              value={name}
              onInput={(e) => setName((e.target as HTMLInputElement).value)}
              placeholder="Contoh: Makan Siang, Bensin"
              maxLength={30}
              required
            />
          </div>
          
          <div class="form-group">
            <label>Emoji</label>
            <div class="emoji-picker">
              {emojiList.map(e => (
                <button 
                  key={e}
                  type="button"
                  class={`emoji-btn ${emoji === e ? 'active' : ''}`}
                  onClick={() => {
                    setEmoji(e);
                    setCustomEmojiInput('');
                    setEmojiError('');
                  }}
                >
                  {e}
                </button>
              ))}
            </div>
            <div class="custom-emoji-input">
              <label>Atau ketik/tempel emoji sendiri:</label>
              <input 
                type="text"
                value={customEmojiInput}
                onInput={(e) => handleCustomEmojiInput((e.target as HTMLInputElement).value)}
                placeholder="Ketik atau tempel emoji di sini"
                maxLength={10}
              />
              {emojiError && <small class="error-text">{emojiError}</small>}
              {!emojiError && customEmojiInput && (
                <small class="success-text">✓ Emoji terpilih: {emoji}</small>
              )}
              <small class="form-hint">
                Mendukung emoji majemuk (👨‍👩‍👧), bendera (🇮🇩), dan skin tone (👍🏻)
              </small>
            </div>
          </div>
          
          {!isEdit && (
            <div class="form-group">
              <label>Jenis</label>
              <select 
                value={type}
                onChange={(e) => setType((e.target as HTMLSelectElement).value as CategoryType)}
              >
                <option value="expense">Pengeluaran</option>
                <option value="income">Pemasukan</option>
              </select>
              <small class="form-hint">
                Jenis tidak bisa diubah setelah kategori dibuat
              </small>
            </div>
          )}
          
          {isEdit && (
            <div class="form-group">
              <label>Jenis</label>
              <input 
                type="text" 
                value={type === 'expense' ? 'Pengeluaran' : 'Pemasukan'} 
                disabled
              />
              <small class="form-hint">
                Jenis tidak bisa diubah setelah kategori dibuat
              </small>
            </div>
          )}
          
          <div class="form-actions">
            <button 
              type="button" 
              class="btn-secondary"
              onClick={handleCancel}
              disabled={saving}
            >
              Batal
            </button>
            <button 
              type="submit" 
              class="btn-primary"
              disabled={saving || !name.trim()}
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
