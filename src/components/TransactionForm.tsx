import { toLocalDateString } from '../utils/date';
import { useState, useEffect, useRef } from 'preact/hooks';
import { route } from 'preact-router';
import { db, Category, Pocket, Transaction } from '../db/schema';
import { formatNumber } from '../utils/calculator';
import { CategoryPicker } from './CategoryPicker';
import { PocketPicker } from './PocketPicker';
import { CalculatorModal } from './CalculatorModal';
import { compressImage, createPreviewURL, revokePreviewURL } from '../utils/photo';
import { Snackbar } from './Snackbar';
import { PhotoViewer } from './PhotoViewer';

interface TransactionFormProps {
  transactionId?: number;
}

export function TransactionForm({ transactionId }: TransactionFormProps) {
  const [type, setType] = useState<'expense' | 'income' | 'transfer'>('expense');
  const [displayAmount, setDisplayAmount] = useState('');
  const [amount, setAmount] = useState(0);
  const [showCalculator, setShowCalculator] = useState(false);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [pocketId, setPocketId] = useState<number | null>(null);
  const [fromPocketId, setFromPocketId] = useState<number | null>(null);
  const [toPocketId, setToPocketId] = useState<number | null>(null);
  const [date, setDate] = useState(toLocalDateString(new Date()));
  const [note, setNote] = useState('');
  const [photoId, setPhotoId] = useState<number | null>(null);
  const [photoPreviewURL, setPhotoPreviewURL] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showPocketPicker, setShowPocketPicker] = useState(false);
  const [showFromPocketPicker, setShowFromPocketPicker] = useState(false);
  const [showToPocketPicker, setShowToPocketPicker] = useState(false);
  
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [selectedPocket, setSelectedPocket] = useState<Pocket | null>(null);
  const [selectedFromPocket, setSelectedFromPocket] = useState<Pocket | null>(null);
  const [selectedToPocket, setSelectedToPocket] = useState<Pocket | null>(null);
  
  const [isEditing, setIsEditing] = useState(false);
  const [isTransferLocked, setIsTransferLocked] = useState(false);
  
  // Undo delete states
  const [showDeleteSnackbar, setShowDeleteSnackbar] = useState(false);
  const [deletedTransaction, setDeletedTransaction] = useState<{ id: number; transaction: Transaction } | null>(null);
  
  // Photo viewer state
  const [showPhotoViewer, setShowPhotoViewer] = useState(false);

  // Load default category dan pocket terakhir digunakan
  useEffect(() => {
    loadDefaults();
    if (transactionId) {
      loadTransaction();
    }
  }, [transactionId]);

  // Load data transaksi yang akan diedit
  const loadTransaction = async () => {
    if (!transactionId) return;
    
    const tx = await db.transactions.get(transactionId);
    if (!tx) return;

    setIsEditing(true);
    setType(tx.type);
    setAmount(tx.amount);
    setDisplayAmount(formatNumber(tx.amount));
    setDate(tx.date);
    setNote(tx.note);
    setPhotoId(tx.photoId || null);
    
    // Load foto jika ada
    if (tx.photoId) {
      const photo = await db.photos.get(tx.photoId);
      if (photo) {
        const url = createPreviewURL(photo.blob);
        setPhotoPreviewURL(url);
      }
    }

    if (tx.type === 'transfer') {
      setFromPocketId(tx.fromPocketId!);
      setToPocketId(tx.toPocketId!);
      setIsTransferLocked(true);
      
      const fromPocket = await db.pockets.get(tx.fromPocketId!);
      const toPocket = await db.pockets.get(tx.toPocketId!);
      setSelectedFromPocket(fromPocket || null);
      setSelectedToPocket(toPocket || null);
    } else {
      setCategoryId(tx.categoryId);
      setPocketId(tx.pocketId!);
      
      const category = await db.categories.get(tx.categoryId);
      const pocket = await db.pockets.get(tx.pocketId!);
      setSelectedCategory(category || null);
      setSelectedPocket(pocket || null);
    }
  };

  const loadDefaults = async () => {
    // Ambil kategori terakhir digunakan
    const lastTransaction = await db.transactions
      .orderBy('createdAt')
      .reverse()
      .first();
    
    if (lastTransaction && lastTransaction.categoryId) {
      setCategoryId(lastTransaction.categoryId);
      const cat = await db.categories.get(lastTransaction.categoryId);
      setSelectedCategory(cat || null);
    }

    // Ambil pocket default (Cash atau pocket pertama)
    const cashPocket = await db.pockets.filter(p => p.name === 'Cash' && !p.archivedAt).first();
    if (cashPocket) {
      setPocketId(cashPocket.id!);
      setFromPocketId(cashPocket.id!);
      setSelectedPocket(cashPocket);
      setSelectedFromPocket(cashPocket);
    } else {
      const firstPocket = await db.pockets.filter(p => !p.archivedAt).first();
      if (firstPocket) {
        setPocketId(firstPocket.id!);
        setFromPocketId(firstPocket.id!);
        setSelectedPocket(firstPocket);
        setSelectedFromPocket(firstPocket);
      }
    }
  };

  // Parse dan format input nominal
  const parseAmountInput = (input: string): number => {
    const cleanedInput = input.replace(/[^\d]/g, '');
    return cleanedInput === '' ? 0 : parseInt(cleanedInput, 10);
  };

  const handleAmountInput = (e: Event) => {
    const input = (e.target as HTMLInputElement).value;
    const parsed = parseAmountInput(input);
    setAmount(parsed);
    setDisplayAmount(input);
  };

  const handleAmountBlur = () => {
    // Format saat kehilangan fokus
    if (amount > 0) {
      setDisplayAmount(formatNumber(amount));
    } else {
      setDisplayAmount('');
    }
  };

  const handleAmountFocus = () => {
    // Hapus format saat fokus untuk memudahkan edit
    if (amount > 0) {
      setDisplayAmount(amount.toString());
    }
  };

  const handleCalculatorUse = (calculatedAmount: number) => {
    setAmount(calculatedAmount);
    setDisplayAmount(formatNumber(calculatedAmount));
    setShowCalculator(false);
  };
  
  const handlePhotoSelect = async (e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    
    if (!file) return;
    
    setIsCompressing(true);
    
    try {
      const result = await compressImage(file);
      
      // Simpan foto ke database
      const photoIdValue = await db.photos.add({
        blob: result.blob,
        createdAt: Date.now()
      });
      
      // Buat preview URL
      if (photoPreviewURL) {
        revokePreviewURL(photoPreviewURL);
      }
      const previewURL = createPreviewURL(result.blob);
      
      setPhotoId(Number(photoIdValue));
      setPhotoPreviewURL(previewURL);
      
      // Reset input
      input.value = '';
    } catch (err: any) {
      alert(err.message || 'Gagal memproses foto');
    } finally {
      setIsCompressing(false);
    }
  };
  
  const handleRemovePhoto = async () => {
    if (!photoId) return;
    
    const confirmed = confirm('Hapus foto ini?');
    if (!confirmed) return;
    
    // Hapus dari database jika bukan foto yang sudah tersimpan di transaksi
    if (!isEditing) {
      await db.photos.delete(photoId);
    }
    
    // Revoke URL dan reset state
    if (photoPreviewURL) {
      revokePreviewURL(photoPreviewURL);
    }
    
    setPhotoId(null);
    setPhotoPreviewURL(null);
  };

  const handleSave = async () => {
    if (amount === 0) return;

    if (type === 'transfer') {
      if (!fromPocketId || !toPocketId || fromPocketId === toPocketId) {
        alert('Pilih pocket yang berbeda untuk transfer');
        return;
      }
    } else {
      if (!categoryId || !pocketId) {
        alert('Pilih kategori dan pocket terlebih dahulu');
        return;
      }
    }

    const now = Date.now();
    
    const transaction: Transaction = {
      type,
      amount,
      date,
      categoryId: type === 'transfer' ? 1 : categoryId!, // Transfer pakai dummy category
      pocketId: type !== 'transfer' ? pocketId! : undefined,
      fromPocketId: type === 'transfer' ? fromPocketId! : undefined,
      toPocketId: type === 'transfer' ? toPocketId! : undefined,
      note,
      photoId: photoId || undefined,
      createdAt: isEditing ? (await db.transactions.get(transactionId!))!.createdAt : now,
      updatedAt: now
    };

    if (isEditing && transactionId) {
      await db.transactions.update(transactionId, transaction);
    } else {
      await db.transactions.add(transaction);
    }

    // Cleanup preview URL
    if (photoPreviewURL) {
      revokePreviewURL(photoPreviewURL);
    }

    route('/transactions');
  };

  const handleDelete = async () => {
    if (!transactionId) return;
    
    const confirmed = confirm('Hapus transaksi ini?');
    if (!confirmed) return;

    // Get the transaction before soft-deleting
    const tx = await db.transactions.get(transactionId);
    if (!tx) return;

    // Soft-delete: set deletedAt timestamp
    const now = Date.now();
    await db.transactions.update(transactionId, {
      deletedAt: now
    });

    // Store for potential undo
    setDeletedTransaction({ id: transactionId, transaction: tx });
    setShowDeleteSnackbar(true);

    // Navigate back after a short delay
    setTimeout(() => {
      route('/transactions');
    }, 300);
  };

  const handleUndoDelete = async () => {
    if (!deletedTransaction) return;

    // Restore: remove deletedAt timestamp
    await db.transactions.update(deletedTransaction.id, {
      deletedAt: undefined
    });

    setShowDeleteSnackbar(false);
    setDeletedTransaction(null);

    // Stay on current page or navigate back
    route(`/edit-transaction/${deletedTransaction.id}`);
  };

  const handleDismissSnackbar = () => {
    setShowDeleteSnackbar(false);
    setDeletedTransaction(null);
    // Transaction remains soft-deleted
  };

  const handlePhotoClick = () => {
    if (photoPreviewURL) {
      setShowPhotoViewer(true);
    }
  };

  const canSave = amount > 0 && (
    type === 'transfer' 
      ? (fromPocketId && toPocketId && fromPocketId !== toPocketId)
      : (categoryId && pocketId)
  );

  return (
    <div class="transaction-form">
      <div class="form-header">
        <button class="btn-close" onClick={() => route('/transactions')}>‹ Kembali</button>
        <h2>{isEditing ? 'Edit Transaksi' : 'Tambah Transaksi'}</h2>
      </div>

      {/* Tabs */}
      <div class="form-tabs">
        <button 
          class={`tab ${type === 'expense' ? 'active' : ''}`}
          onClick={() => !isEditing && setType('expense')}
          disabled={isEditing}
        >
          Keluar
        </button>
        <button 
          class={`tab ${type === 'income' ? 'active' : ''}`}
          onClick={() => !isEditing && setType('income')}
          disabled={isEditing}
        >
          Masuk
        </button>
        <button 
          class={`tab ${type === 'transfer' ? 'active' : ''}`}
          onClick={() => !isEditing && setType('transfer')}
          disabled={isEditing}
        >
          Transfer
        </button>
      </div>

      {/* Amount Input Field with Calculator Button */}
      <div class="amount-input-section">
        <label>Nominal</label>
        <div class="amount-input-group">
          <span class="currency-prefix">Rp</span>
          <input 
            type="text"
            inputmode="decimal"
            value={displayAmount}
            onInput={handleAmountInput}
            onFocus={handleAmountFocus}
            onBlur={handleAmountBlur}
            placeholder="0"
            class="amount-input"
          />
          <button 
            type="button"
            class="btn-calculator"
            onClick={() => setShowCalculator(true)}
            title="Buka kalkulator"
          >
            🧮
          </button>
        </div>
      </div>

      {/* Fields */}
      <div class="form-fields">
        {type === 'transfer' ? (
          <>
            <div class="field-item" onClick={() => !isTransferLocked && setShowFromPocketPicker(true)}>
              <label>Dari</label>
              <div class="field-value">
                {selectedFromPocket ? (
                  <span>{selectedFromPocket.emoji} {selectedFromPocket.name}</span>
                ) : (
                  <span class="placeholder">Pilih pocket asal</span>
                )}
              </div>
              {isTransferLocked && <small class="text-muted">Pocket tidak bisa diubah</small>}
            </div>
            
            <div class="transfer-arrow">⬇️</div>
            
            <div class="field-item" onClick={() => !isTransferLocked && setShowToPocketPicker(true)}>
              <label>Ke</label>
              <div class="field-value">
                {selectedToPocket ? (
                  <span>{selectedToPocket.emoji} {selectedToPocket.name}</span>
                ) : (
                  <span class="placeholder">Pilih pocket tujuan</span>
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            <div class="field-item" onClick={() => setShowCategoryPicker(true)}>
              <label>Kategori</label>
              <div class="field-value">
                {selectedCategory ? (
                  <span>{selectedCategory.emoji} {selectedCategory.name}</span>
                ) : (
                  <span class="placeholder">Pilih kategori</span>
                )}
              </div>
            </div>

            <div class="field-item" onClick={() => setShowPocketPicker(true)}>
              <label>Pocket</label>
              <div class="field-value">
                {selectedPocket ? (
                  <span>{selectedPocket.emoji} {selectedPocket.name}</span>
                ) : (
                  <span class="placeholder">Pilih pocket</span>
                )}
              </div>
            </div>
          </>
        )}

        <div class="field-item">
          <label>Tanggal</label>
          <input 
            type="date" 
            value={date} 
            onChange={(e) => setDate((e.target as HTMLInputElement).value)}
            class="date-input"
          />
        </div>

        <div class="field-item">
          <label>Catatan (opsional)</label>
          <input 
            type="text" 
            value={note} 
            onInput={(e) => setNote((e.target as HTMLInputElement).value)}
            placeholder="Tambah catatan..."
            class="note-input"
          />
        </div>
        
        <div class="field-item photo-field">
          <label>Foto (opsional)</label>
          {photoPreviewURL ? (
            <div class="photo-preview">
              <img 
                src={photoPreviewURL} 
                alt="Preview" 
                onClick={handlePhotoClick}
                title="Klik untuk melihat foto layar penuh"
              />
              <button 
                class="btn-remove-photo"
                onClick={handleRemovePhoto}
                type="button"
              >
                ✕ Hapus Foto
              </button>
            </div>
          ) : (
            <div class="photo-actions">
            <button
              type="button"
              class="btn-add-photo"
              onClick={() => cameraInputRef.current?.click()}
              disabled={isCompressing}
            >
              Ambil Foto
            </button>
            <button
              type="button"
              class="btn-add-photo"
              onClick={() => fileInputRef.current?.click()}
              disabled={isCompressing}
            >
              {isCompressing ? 'Memproses...' : 'Pilih dari Galeri'}
            </button>
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style="display: none;"
            onChange={handlePhotoSelect}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            style="display: none;"
            onChange={handlePhotoSelect}
          />
          <small class="text-muted">Foto akan dikecilkan otomatis (maks ~200 KB)</small>
        </div>
      </div>

      {isEditing && (
        <button class="btn-delete" onClick={handleDelete}>
          Hapus Transaksi
        </button>
      )}

      {/* Sticky Save Button at Bottom */}
      <div class="btn-save-sticky">
        <button 
          onClick={handleSave}
          disabled={!canSave}
        >
          Simpan
        </button>
      </div>

      {/* Calculator Modal */}
      {showCalculator && (
        <CalculatorModal
          initialValue={amount}
          onClose={() => setShowCalculator(false)}
          onUse={handleCalculatorUse}
        />
      )}

      {/* Bottom Sheets */}
      {showCategoryPicker && (
        <CategoryPicker
          type={type as 'income' | 'expense'}
          onSelect={(category) => {
            setSelectedCategory(category);
            setCategoryId(category.id!);
            setShowCategoryPicker(false);
          }}
          onClose={() => setShowCategoryPicker(false)}
        />
      )}

      {showPocketPicker && (
        <PocketPicker
          onSelect={(pocket) => {
            setSelectedPocket(pocket);
            setPocketId(pocket.id!);
            setShowPocketPicker(false);
          }}
          onClose={() => setShowPocketPicker(false)}
        />
      )}

      {showFromPocketPicker && (
        <PocketPicker
          onSelect={(pocket) => {
            setSelectedFromPocket(pocket);
            setFromPocketId(pocket.id!);
            setShowFromPocketPicker(false);
          }}
          onClose={() => setShowFromPocketPicker(false)}
        />
      )}

      {showToPocketPicker && (
        <PocketPicker
          excludePocketId={fromPocketId || undefined}
          onSelect={(pocket) => {
            setSelectedToPocket(pocket);
            setToPocketId(pocket.id!);
            setShowToPocketPicker(false);
          }}
          onClose={() => setShowToPocketPicker(false)}
        />
      )}

      {/* Snackbar for Undo Delete */}
      {showDeleteSnackbar && (
        <Snackbar
          message="Dihapus. Batalkan"
          actionLabel="Batalkan"
          onAction={handleUndoDelete}
          onDismiss={handleDismissSnackbar}
          duration={3000}
        />
      )}

      {/* Photo Viewer */}
      {showPhotoViewer && photoPreviewURL && (
        <PhotoViewer
          photoUrl={photoPreviewURL}
          onClose={() => setShowPhotoViewer(false)}
        />
      )}
    </div>
  );
}
