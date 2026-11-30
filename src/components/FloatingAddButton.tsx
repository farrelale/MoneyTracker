import { route } from 'preact-router';
import { IconPlus } from './Icons';

interface FloatingAddButtonProps {
  currentPath: string;
}

export function FloatingAddButton({ currentPath }: FloatingAddButtonProps) {
  // Extract path from hash for comparison
  const getActivePath = () => {
    if (currentPath.startsWith('#')) {
      return currentPath.substring(1);
    }
    return currentPath;
  };
  
  const activePath = getActivePath();
  
  // Hanya tampil di Home dan Transactions
  const shouldShow = activePath === '/' || activePath === '/transactions';
  
  if (!shouldShow) {
    return null;
  }

  const handleClick = () => {
    route('/transactions/add');
  };

  return (
    <button class="fab" onClick={handleClick} aria-label="Tambah transaksi">
      <span class="fab-icon">
        <IconPlus size={32} />
      </span>
    </button>
  );
}
