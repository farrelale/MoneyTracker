import { useState, useEffect } from 'preact/hooks';
import { route } from 'preact-router';
import { getSetting, setSetting } from '../db/settings';
import { createBackup, restoreFromBackup, validateBackupFile } from '../utils/backup';
import { getStorageInfo } from '../utils/photo';

interface RouteProps {
  path?: string;
}

export function Backup(_props: RouteProps) {
  const [lastBackupAt, setLastBackupAt] = useState<string>('');
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const [storageWarning, setStorageWarning] = useState('');

  useEffect(() => {
    loadBackupInfo();
    checkStorage();
  }, []);

  const loadBackupInfo = async () => {
    const lastBackup = await getSetting('lastBackupAt', '');
    setLastBackupAt(lastBackup);
  };

  const checkStorage = async () => {
    const storageInfo = await getStorageInfo();
    if (storageInfo.percentage > 80) {
      setStorageWarning(`Penyimpanan browser sudah ${storageInfo.percentage}% penuh. Backup data Anda sekarang!`);
    }
  };

  const handleBackup = async () => {
    if (isBackingUp) return;

    setIsBackingUp(true);

    try {
      await createBackup();
      
      const now = new Date().toISOString();
      await setSetting('lastBackupAt', now);
      setLastBackupAt(now);

      showToast('Backup berhasil disimpan!');
    } catch (error) {
      console.error('Backup failed:', error);
      alert('Backup gagal. Silakan coba lagi.');
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleRestoreClick = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      await handleRestore(file);
    };

    input.click();
  };

  const handleRestore = async (file: File) => {
    if (isRestoring) return;

    setIsRestoring(true);

    try {
      const text = await file.text();
      const data = JSON.parse(text);

      // Validate backup file
      const validation = validateBackupFile(data);
      if (!validation.valid) {
        alert(validation.error || 'File backup tidak valid');
        setIsRestoring(false);
        return;
      }

      // Show summary and confirm
      const summary = `
File backup dari: ${new Date(data.createdAt).toLocaleDateString('id-ID')}
- ${data.data.transactions?.length || 0} transaksi
- ${data.data.pockets?.length || 0} pocket
- ${data.data.categories?.length || 0} kategori
- ${data.data.budgets?.length || 0} budget

PERINGATAN: Data saat ini akan DIGANTI dengan data dari backup ini.
      `.trim();

      if (!confirm(summary + '\n\nLanjutkan restore?')) {
        setIsRestoring(false);
        return;
      }

      // Perform restore in a transaction
      await restoreFromBackup(data);

      showToast('Restore berhasil! Halaman akan dimuat ulang.');
      
      // Reload page after 2 seconds
      setTimeout(() => {
        window.location.replace('/MoneyTracker/#/');
        window.location.reload();
      }, 2000);
    } catch (error) {
      console.error('Restore failed:', error);
      alert('Restore gagal. Pastikan file backup valid dan coba lagi.');
      setIsRestoring(false);
    }
  };

  const showToast = (message: string) => {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('show');
    }, 100);

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => {
        document.body.removeChild(toast);
      }, 300);
    }, 3000);
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'Belum pernah backup';
    
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div class="page">
      <div class="page-header">
        <button class="back-button" onClick={() => route('/more')}>
          ‹
        </button>
        <h1>Backup & Restore</h1>
      </div>
      <div class="page-content">
        {storageWarning && (
          <div class="alert alert-warning">
            ⚠️ {storageWarning}
          </div>
        )}

        <div class="backup-section">
          <div class="section-header">
            <h2>Backup</h2>
            <button 
              class="btn-icon" 
              onClick={() => setShowHowItWorks(!showHowItWorks)}
              title="Cara Kerja"
            >
              ⓘ
            </button>
          </div>

          {showHowItWorks && (
            <div class="info-box">
              <h3>Cara Kerja Backup & Restore</h3>
              <p>
                <strong>Backup:</strong> Semua data (transaksi, pocket, kategori, budget, foto) 
                disimpan ke file JSON yang bisa Anda download ke perangkat.
              </p>
              <p>
                <strong>Restore:</strong> Memulihkan data dari file backup. 
                Data saat ini akan diganti sepenuhnya dengan data dari backup.
              </p>
              <p class="warning-text">
                ⚠️ <strong>Penting:</strong> Data tersimpan di browser. 
                Jika Anda menghapus data browser atau berganti perangkat, 
                semua data akan hilang. Backup secara rutin!
              </p>
            </div>
          )}

          <div class="backup-info">
            <p class="label">Backup Terakhir</p>
            <p class="value">{formatDate(lastBackupAt)}</p>
          </div>

          <button
            class="btn btn-primary btn-large"
            onClick={handleBackup}
            disabled={isBackingUp}
          >
            {isBackingUp ? 'Membackup...' : '💾 Backup Sekarang'}
          </button>
        </div>

        <div class="divider"></div>

        <div class="restore-section">
          <h2>Restore</h2>
          <p class="warning-text">
            ⚠️ Restore akan menimpa semua data saat ini. Backup terlebih dahulu sebelum restore.
          </p>

          <button
            class="btn btn-secondary btn-large"
            onClick={handleRestoreClick}
            disabled={isRestoring}
          >
            {isRestoring ? 'Merestore...' : '📁 Pilih File Backup'}
          </button>
        </div>
      </div>
    </div>
  );
}
