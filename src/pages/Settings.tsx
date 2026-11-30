import { route } from 'preact-router';

interface RouteProps {
  path?: string;
}

export function Settings(_props: RouteProps) {
  return (
    <div class="page">
      <div class="page-header">
        <h1>Lainnya</h1>
      </div>
      
      <div class="page-content">
        <div class="menu-list">
          <div class="menu-item" onClick={() => route('/pockets')}>
            <div class="menu-item-left">
              <span class="menu-icon">👛</span>
              <span class="menu-label">Pocket</span>
            </div>
            <span class="menu-arrow">›</span>
          </div>
          
          <div class="menu-item" onClick={() => route('/categories')}>
            <div class="menu-item-left">
              <span class="menu-icon">🏷️</span>
              <span class="menu-label">Kategori</span>
            </div>
            <span class="menu-arrow">›</span>
          </div>
          
          <div class="menu-item disabled">
            <div class="menu-item-left">
              <span class="menu-icon">🎯</span>
              <span class="menu-label">Budget</span>
            </div>
            <span class="badge-soon">Soon</span>
          </div>
          
          <div class="menu-item disabled">
            <div class="menu-item-left">
              <span class="menu-icon">📤</span>
              <span class="menu-label">Export Excel / CSV</span>
            </div>
            <span class="badge-soon">Soon</span>
          </div>
          
          <div class="menu-item disabled">
            <div class="menu-item-left">
              <span class="menu-icon">💾</span>
              <span class="menu-label">Backup & Restore</span>
            </div>
            <span class="badge-soon">Soon</span>
          </div>
          
          <div class="menu-item" onClick={() => route('/app-settings')}>
            <div class="menu-item-left">
              <span class="menu-icon">⚙️</span>
              <span class="menu-label">Pengaturan</span>
            </div>
            <span class="menu-arrow">›</span>
          </div>
        </div>
      </div>
    </div>
  );
}
