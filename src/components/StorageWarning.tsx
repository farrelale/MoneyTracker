import { useState, useEffect } from 'preact/hooks';
import { route } from 'preact-router';
import { IconAlertTriangle, IconX } from './Icons';

interface StorageEstimate {
  usage: number;
  quota: number;
  usagePercentage: number;
}

export function StorageWarning() {
  const [storageInfo, setStorageInfo] = useState<StorageEstimate | null>(null);
  const [isDismissed, setIsDismissed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkStorageUsage();
  }, []);

  const checkStorageUsage = async () => {
    try {
      // Check if navigator.storage.estimate is available
      if (!navigator.storage || !navigator.storage.estimate) {
        setLoading(false);
        return;
      }

      const estimate = await navigator.storage.estimate();
      const usage = estimate.usage || 0;
      const quota = estimate.quota || 0;
      
      if (quota === 0) {
        setLoading(false);
        return;
      }

      const usagePercentage = (usage / quota) * 100;

      setStorageInfo({
        usage,
        quota,
        usagePercentage
      });

      // Check if warning should be shown (> 80%)
      if (usagePercentage > 80) {
        // Check if user dismissed it in last 24 hours
        const dismissedData = localStorage.getItem('storageWarningDismissed');
        if (dismissedData) {
          const dismissedTime = parseInt(dismissedData, 10);
          const now = Date.now();
          const hoursSinceDismissed = (now - dismissedTime) / (1000 * 60 * 60);
          
          // Show again if more than 24 hours have passed
          if (hoursSinceDismissed < 24) {
            setIsDismissed(true);
          }
        }
      } else {
        setIsDismissed(true); // Don't show if usage is below 80%
      }

      setLoading(false);
    } catch (error) {
      console.error('Error checking storage:', error);
      setLoading(false);
    }
  };

  const handleDismiss = () => {
    setIsDismissed(true);
    localStorage.setItem('storageWarningDismissed', Date.now().toString());
  };

  const handleBackupNow = () => {
    route('/backup');
  };

  const formatStorageSize = (bytes: number): string => {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    } else if (bytes < 1024 * 1024 * 1024) {
      return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    } else {
      return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    }
  };

  // Don't render if still loading, dismissed, or no storage info
  if (loading || isDismissed || !storageInfo || storageInfo.usagePercentage <= 80) {
    return null;
  }

  return (
    <div class="storage-warning-banner">
      <div class="storage-warning-icon">
        <IconAlertTriangle size={20} />
      </div>
      <div class="storage-warning-content">
        <div class="storage-warning-text">
          Penyimpanan hampir penuh ({storageInfo.usagePercentage.toFixed(0)}%). 
          Backup dan hapus data lama.
        </div>
        <div class="storage-warning-details">
          {formatStorageSize(storageInfo.usage)} / {formatStorageSize(storageInfo.quota)}
        </div>
      </div>
      <div class="storage-warning-actions">
        <button 
          class="btn-storage-backup" 
          onClick={handleBackupNow}
          aria-label="Backup sekarang"
        >
          Backup Sekarang
        </button>
        <button 
          class="btn-storage-close" 
          onClick={handleDismiss}
          aria-label="Tutup peringatan"
        >
          <IconX size={18} />
        </button>
      </div>
    </div>
  );
}
