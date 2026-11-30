import { route } from 'preact-router';
import { IconHome, IconTransactions, IconStats, IconPockets, IconMore } from './Icons';

interface NavItem {
  path: string;
  label: string;
  icon: any;
}

const navItems: NavItem[] = [
  { path: '/', label: 'Home', icon: IconHome },
  { path: '/transactions', label: 'Transaksi', icon: IconTransactions },
  { path: '/stats', label: 'Stats', icon: IconStats },
  { path: '/pockets', label: 'Pocket', icon: IconPockets },
  { path: '/more', label: 'Lainnya', icon: IconMore }
];

interface BottomNavProps {
  currentPath: string;
}

export function BottomNav({ currentPath }: BottomNavProps) {
  // Extract path from hash for comparison
  const getActivePath = () => {
    if (currentPath.startsWith('#')) {
      return currentPath.substring(1);
    }
    return currentPath;
  };
  
  const activePath = getActivePath();
  
  return (
    <nav class="bottom-nav">
      {navItems.map(item => {
        const Icon = item.icon;
        return (
          <button
            key={item.path}
            class={`nav-item ${activePath === item.path ? 'active' : ''}`}
            onClick={() => route(item.path)}
          >
            <span class="nav-icon">
              <Icon size={24} />
            </span>
            <span class="nav-label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
