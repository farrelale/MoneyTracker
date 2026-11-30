import { useState, useEffect } from 'preact/hooks';
import { route } from 'preact-router';
import { db, Pocket } from '../db/schema';

interface RouteProps {
  path?: string;
  id?: string;
}

type PurposeType = 'daily' | 'investment' | 'debt' | 'custom';

export function PocketForm(props: RouteProps) {
  const isEdit = !!props.id;
  const pocketId = props.id ? parseInt(props.id) : 0;
  
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('💳');
  const [purpose, setPurpose] = useState<PurposeType>('daily');
  const [customPurpose, setCustomPurpose] = useState('');
  const [description, setDescription] = useState('');
  const [initialBalance, setInitialBalance] = useState('0');
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isEdit) {
      loadPocket();
    }
  }, [pocketId]);

  const loadPocket = async () => {
    const pocket = await db.pockets.get(pocketId);
    if (!pocket) {
      route('/pockets');
      return;
    }
    
    setName(pocket.name);
    setEmoji(pocket.emoji);
    setPurpose(pocket.purpose);
    setCustomPurpose(pocket.customPurpose || '');
    setDescription(pocket.description);
    setLoading(false);
  };

  const validateName = async (): Promise<boolean> => {
    const trimmedName = name.trim();
    
    if (!trimmedName) {
      setError('Nama pocket tidak boleh kosong');
      return false;
    }
    
    // Cek duplikasi nama (kecuali untuk pocket yang sedang diedit)
    const existing = await db.pockets
      .filter(p => !p.archivedAt && p.name.toLowerCase() === trimmedName.toLowerCase())
      .toArray();
    
    if (existing.length > 0 && (!isEdit || existing[0].id !== pocketId)) {
      setError('Nama pocket sudah digunakan');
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
    
    if (purpose === 'custom' && !customPurpose.trim()) {
      setError('Tujuan custom tidak boleh kosong');
      return;
    }
    
    setSaving(true);
    
    try {
      const now = Date.now();
      const pocketData: Partial<Pocket> = {
        name: name.trim(),
        emoji,
        purpose,
        customPurpose: purpose === 'custom' ? customPurpose.trim() : undefined,
        description: description.trim()
      };
      
      if (isEdit) {
        // Update (saldo tidak bisa diubah)
        await db.pockets.update(pocketId, {
          ...pocketData,
          updatedAt: now
        } as any);
      } else {
        // Buat baru
        await db.pockets.add({
          ...pocketData,
          initialBalance: parseInt(initialBalance) || 0,
          createdAt: now
        } as Pocket);
      }
      
      route('/pockets');
    } catch (err) {
      setError('Gagal menyimpan pocket');
      setSaving(false);
    }
  };

  const handleCancel = () => {
    route('/pockets');
  };

  if (loading) {
    return (
      <div class="page">
        <div class="page-header">
          <button class="btn-back" onClick={handleCancel}>‹ Batal</button>
          <h1>{isEdit ? 'Edit' : 'Tambah'} Pocket</h1>
        </div>
        <div class="loading">
          <p>Memuat data...</p>
        </div>
      </div>
    );
  }

  const emojiList = ['💳', '💵', '💰', '🏦', '💎', '🎯', '💼', '🏠', '🚗', '📱', '🎨', '🎓', '✈️', '🎁'];

  return (
    <div class="page">
      <div class="page-header">
        <button class="btn-back" onClick={handleCancel}>‹ Batal</button>
        <h1>{isEdit ? 'Edit' : 'Tambah'} Pocket</h1>
      </div>
      
      <div class="page-content">
        <form class="form" onSubmit={handleSubmit}>
          {error && <div class="error-message">{error}</div>}
          
          <div class="form-group">
            <label>Nama Pocket *</label>
            <input 
              type="text"
              value={name}
              onInput={(e) => setName((e.target as HTMLInputElement).value)}
              placeholder="Contoh: MBanking A, Cash, Tabungan"
              maxLength={50}
              required
            />
          </div>
          
          <div class="form-group">
            <label>Emoji/Ikon</label>
            <div class="emoji-picker">
              {emojiList.map(e => (
                <button 
                  key={e}
                  type="button"
                  class={`emoji-btn ${emoji === e ? 'active' : ''}`}
                  onClick={() => setEmoji(e)}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
          
          <div class="form-group">
            <label>Tujuan</label>
            <select 
              value={purpose}
              onChange={(e) => setPurpose((e.target as HTMLSelectElement).value as PurposeType)}
            >
              <option value="daily">Daily (Sehari-hari)</option>
              <option value="investment">Investment (Investasi)</option>
              <option value="debt">Debt (Utang)</option>
              <option value="custom">Custom (Lainnya)</option>
            </select>
          </div>
          
          {purpose === 'custom' && (
            <div class="form-group">
              <label>Tujuan Custom *</label>
              <input 
                type="text"
                value={customPurpose}
                onInput={(e) => setCustomPurpose((e.target as HTMLInputElement).value)}
                placeholder="Contoh: Dana Darurat, Liburan"
                maxLength={30}
              />
            </div>
          )}
          
          <div class="form-group">
            <label>Deskripsi (opsional)</label>
            <textarea 
              value={description}
              onInput={(e) => setDescription((e.target as HTMLTextAreaElement).value)}
              placeholder="Catatan tambahan tentang pocket ini"
              rows={3}
              maxLength={200}
            />
          </div>
          
          {!isEdit && (
            <div class="form-group">
              <label>Saldo Awal</label>
              <input 
                type="number"
                value={initialBalance}
                onInput={(e) => setInitialBalance((e.target as HTMLInputElement).value)}
                placeholder="0"
              />
              <small class="form-hint">
                Saldo awal hanya bisa diisi saat membuat pocket baru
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
