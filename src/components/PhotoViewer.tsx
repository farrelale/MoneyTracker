import { useEffect } from 'preact/hooks';
import { IconX } from './Icons';

interface PhotoViewerProps {
  photoUrl: string;
  onClose: () => void;
}

export function PhotoViewer({ photoUrl, onClose }: PhotoViewerProps) {
  useEffect(() => {
    // Handle ESC key
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    // Prevent body scroll when viewer is open
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const handleOverlayClick = (e: MouseEvent) => {
    // Close when clicking on the overlay (not the photo itself)
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div 
      class="photo-viewer" 
      onClick={handleOverlayClick}
      role="dialog"
      aria-label="Photo viewer"
    >
      <div class="photo-viewer-overlay">
        <button 
          class="photo-viewer-close"
          onClick={onClose}
          type="button"
          aria-label="Close photo viewer"
        >
          <IconX size={24} />
        </button>
        <div class="photo-viewer-content">
          <img 
            src={photoUrl} 
            alt="Transaction photo" 
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      </div>
    </div>
  );
}
