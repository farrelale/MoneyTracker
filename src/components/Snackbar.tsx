import { useEffect, useRef } from 'preact/hooks';

interface SnackbarProps {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  duration?: number; // milliseconds
  onDismiss: () => void;
}

export function Snackbar({ 
  message, 
  actionLabel, 
  onAction, 
  duration = 3000,
  onDismiss 
}: SnackbarProps) {
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    // Auto-dismiss after duration
    timeoutRef.current = window.setTimeout(() => {
      onDismiss();
    }, duration);

    return () => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [duration, onDismiss]);

  const handleAction = () => {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
    }
    onAction?.();
  };

  return (
    <div class="snackbar" role="alert">
      <div class="snackbar-content">
        <span class="snackbar-message">{message}</span>
        {actionLabel && onAction && (
          <button 
            class="snackbar-action"
            onClick={handleAction}
            type="button"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
