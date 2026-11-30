import { route } from 'preact-router';
import { useState, useEffect } from 'preact/hooks';
import { db } from '../db/schema';

interface RouteProps {
  path?: string;
}

interface MenuItem {
  icon: string;
  label: string;
  path: string;
  badge?: string;
}

export function More(_props: RouteProps) {
  const [budgetCount, setBudgetCount] = useState(0);
  const [categoryCount, setCategoryCount] = useState(0);
  const [pocketCount, setPocketCount] = useState(0);

  useEffect(() => {
    loadCounts();
  }, []);

  const loadCounts = async () => {
    const budgets = await db.budgets.count();
    const categories = await db.categories.filter(c => !c.hiddenAt).count();
    const pockets = await db.pockets.filter(p => !p.archivedAt).count();
    
    setBudgetCount(budgets);
    setCategoryCount(categories);
    setPocketCount(pockets);
  };

  const menuItems: MenuItem[] = [
    {
      icon: '👛',
      label: 'Pocket',
      path: '/pockets',
      badge: pocketCount > 0 ? `${pocketCount}` : undefined
    },
    {
      icon: '🎯',
      label: 'Budget',
      path: '/budget',
      badge: budgetCount > 0 ? `${budgetCount}` : undefined
    },
    {
      icon: '🏷️',
      label: 'Kategori',
      path: '/categories',
      badge: categoryCount > 0 ? `${categoryCount}` : undefined
    },
    {
      icon: '📤',
      label: 'Export',
      path: '/export',
      badge: 'Soon'
    },
    {
      icon: '💾',
      label: 'Backup & Restore',
      path: '/backup',
      badge: 'Soon'
    },
    {
      icon: '⚙️',
      label: 'Setting',
      path: '/app-settings'
    }
  ];

  return (
    <div class="page">
      <div class="page-header">
        <h1>Lainnya</h1>
        <p>Menu dan pengaturan</p>
      </div>
      <div class="page-content">
        <div class="menu-list">
          {menuItems.map(item => (
            <button
              key={item.path}
              class="menu-item"
              onClick={() => route(item.path)}
              disabled={item.badge === 'Soon'}
            >
              <div class="menu-item-left">
                <span class="menu-icon">{item.icon}</span>
                <span class="menu-label">{item.label}</span>
              </div>
              {item.badge && (
                <span class={`menu-badge ${item.badge === 'Soon' ? 'soon' : ''}`}>
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
