import { useState, useEffect } from 'preact/hooks';
import { route } from 'preact-router';
import { db } from '../db/schema';
import { getSetting, setSetting } from '../db/settings';

export function BackupReminder() {
  const [showReminder, setShowReminder] = useState(false);

  useEffect(() => {
    checkBackupReminder();
  }, []);

  const checkBackupReminder = async () => {
    // Check if user has transactions
    const transactionCount = await db.transactions.count();
    if (transactionCount === 0) {
      setShowReminder(false);
      return;
    }

    // Check last backup date
    const lastBackupAt = await getSetting('lastBackupAt', '');
    
    // Check if reminder was dismissed recently
    const reminderDismissedAt = await getSetting('backupReminderDismissedAt', '');
    
    if (!lastBackupAt) {
      // Never backed up, show reminder
      if (!reminderDismissedAt) {
        setShowReminder(true);
      } else {
        // Check if dismissed more than 1 day ago
        const dismissedDate = new Date(reminderDismissedAt);
        const daysSinceDismiss = getDaysDifference(dismissedDate, new Date());
        if (daysSinceDismiss >= 1) {
          setShowReminder(true);
        }
      }
    } else {
      // Check if last backup was more than 7 days ago
      const lastBackup = new Date(lastBackupAt);
      const daysSinceBackup = getDaysDifference(lastBackup, new Date());
      
      if (daysSinceBackup >= 7) {
        // Check if reminder was dismissed in the last day
        if (!reminderDismissedAt) {
          setShowReminder(true);
        } else {
          const dismissedDate = new Date(reminderDismissedAt);
          const daysSinceDismiss = getDaysDifference(dismissedDate, new Date());
          if (daysSinceDismiss >= 1) {
            setShowReminder(true);
          }
        }
      }
    }
  };

  const getDaysDifference = (date1: Date, date2: Date): number => {
    const diffTime = Math.abs(date2.getTime() - date1.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const handleBackupNow = () => {
    route('/backup');
    setShowReminder(false);
  };

  const handleDismiss = async () => {
    await setSetting('backupReminderDismissedAt', new Date().toISOString());
    setShowReminder(false);
  };

  if (!showReminder) {
    return null;
  }

  return (
    <div class="backup-reminder">
      <div class="backup-reminder-content">
        <div class="backup-reminder-icon">💾</div>
        <div class="backup-reminder-text">
          <h3>Backup yuk!</h3>
          <p>Data Anda tersimpan di browser. Backup sekarang agar tidak hilang.</p>
        </div>
      </div>
      <div class="backup-reminder-actions">
        <button class="btn btn-secondary btn-sm" onClick={handleDismiss}>
          Nanti
        </button>
        <button class="btn btn-primary btn-sm" onClick={handleBackupNow}>
          Backup Sekarang
        </button>
      </div>
    </div>
  );
}
