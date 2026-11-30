import { useState, useEffect } from 'preact/hooks';
import { route } from 'preact-router';
import { db } from '../db/schema';
import { isStoragePersisted, getStorageEstimate, formatBytes } from '../utils/storage-persist';

type Theme = 'system' | 'light' | 'dark' | 'emerald' | 'rose-pine' | 'amoled';
type Font = 'inter' | 'plus-jakarta-sans' | 'montserrat';
type Currency = 'IDR' | 'USD';

interface RouteProps {
  path?: string;
}

export function AppSettings(_props: RouteProps) {
  const [currency, setCurrency] = useState<Currency>('IDR');
  const [periodStartDay, setPeriodStartDay] = useState<number>(25);
  const [theme, setTheme] = useState<Theme>('system');
  const [font, setFont] = useState<Font>('inter');
  const [hasPIN, setHasPIN] = useState(false);
  const [storagePersisted, setStoragePersisted] = useState<boolean | null>(null);
  const [storageInfo, setStorageInfo] = useState<{ usage: number; quota: number; percentage: number } | null>(null);
  
  useEffect(() => {
    loadSettings();
    checkStorageStatus();
  }, []);
  
  async function checkStorageStatus() {
    const persisted = await isStoragePersisted();
    setStoragePersisted(persisted);
    
    const estimate = await getStorageEstimate();
    setStorageInfo(estimate);
  }
  
  async function loadSettings() {
    const currencySetting = await db.settings.get('currency');
    const periodSetting = await db.settings.get('periodStartDay');
    const themeSetting = localStorage.getItem('theme');
    const fontSetting = localStorage.getItem('font');
    const pinHashSetting = await db.settings.get('pinHash');
    
    if (currencySetting) setCurrency(JSON.parse(currencySetting.value));
    if (periodSetting) setPeriodStartDay(JSON.parse(periodSetting.value));
    if (themeSetting) setTheme(themeSetting as Theme);
    if (fontSetting) setFont(fontSetting as Font);
    if (pinHashSetting) setHasPIN(true);
  }
  
  async function saveSetting(key: string, value: any) {
    await db.settings.put({
      key,
      value: JSON.stringify(value),
      updatedAt: Date.now()
    });
  }
  
  async function handleCurrencyChange(newCurrency: Currency) {
    setCurrency(newCurrency);
    await saveSetting('currency', newCurrency);
  }
  
  async function handlePeriodChange(day: number) {
    setPeriodStartDay(day);
    await saveSetting('periodStartDay', day);
  }
  
  async function handleThemeChange(newTheme: Theme) {
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
    applyTheme(newTheme);
  }
  
  async function handleFontChange(newFont: Font) {
    setFont(newFont);
    localStorage.setItem('font', newFont);
    applyFont(newFont);
  }
  
  function applyTheme(newTheme: Theme) {
    const root = document.documentElement;
    
    // Remove all theme classes
    root.classList.remove('theme-dark');
    root.removeAttribute('data-theme');
    
    if (newTheme === 'system') {
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (isDark) {
        root.classList.add('theme-dark');
      }
    } else if (newTheme === 'light') {
      // Light is default, no class needed
    } else if (newTheme === 'dark') {
      root.setAttribute('data-theme', 'dark');
    } else {
      // emerald, rose-pine, amoled
      root.setAttribute('data-theme', newTheme);
    }
    
    // Update meta theme-color
    updateThemeColor(newTheme);
  }
  
  function applyFont(newFont: Font) {
    const fontMap: Record<Font, string> = {
      'inter': 'Inter',
      'plus-jakarta-sans': '"Plus Jakarta Sans"',
      'montserrat': 'Montserrat'
    };
    
    const fontFamily = fontMap[newFont];
    document.documentElement.style.setProperty('--font-family', fontFamily);
  }
  
  function updateThemeColor(currentTheme: Theme) {
    const themeColors: Record<string, string> = {
      'light': '#ffffff',
      'dark': '#1f2937',
      'system': window.matchMedia('(prefers-color-scheme: dark)').matches ? '#1f2937' : '#ffffff',
      'emerald': '#ecfdf5',
      'rose-pine': '#191724',
      'amoled': '#000000'
    };
    
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', themeColors[currentTheme] || themeColors['light']);
    }
  }
  
  return (
    <div class="page">
      <div class="page-header">
        <button class="btn-back" onClick={() => route('/more')}>‹</button>
        <div class="page-header-content">
          <h1>Pengaturan</h1>
        </div>
      </div>
      
      <div class="page-content settings">
        <div class="setting-group">
          <h2>Tampilan</h2>
          
          <div class="setting-item">
            <label>Tema</label>
            <select value={theme} onChange={(e) => handleThemeChange((e.target as HTMLSelectElement).value as Theme)}>
              <option value="system">Ikut HP</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="emerald">Emerald</option>
              <option value="rose-pine">Rosé Pine</option>
              <option value="amoled">AMOLED</option>
            </select>
            <small>Tema mengubah warna keseluruhan aplikasi</small>
          </div>
          
          <div class="setting-item">
            <label>Font</label>
            <select value={font} onChange={(e) => handleFontChange((e.target as HTMLSelectElement).value as Font)}>
              <option value="inter">Inter (default)</option>
              <option value="plus-jakarta-sans">Plus Jakarta Sans</option>
              <option value="montserrat">Montserrat</option>
            </select>
            <small>Pilihan font berlaku di seluruh aplikasi</small>
          </div>
        </div>
        
        <div class="setting-group">
          <h2>Keamanan</h2>
          
          <div class="setting-item">
            <label>Kunci PIN</label>
            <button 
              class="btn-secondary"
              onClick={() => route(hasPIN ? '/pin-manage' : '/pin-setup')}
            >
              {hasPIN ? 'Kelola PIN' : 'Aktifkan PIN'}
            </button>
          </div>
          
          {hasPIN && (
            <div class="setting-warning">
              <small>
                ⚠️ <strong>Catatan:</strong> PIN hanya mengunci layar app. 
                Data di HP tidak dienkripsi.
              </small>
            </div>
          )}
        </div>
        
        <div class="setting-group">
          <h2>AI</h2>
          
          <div class="setting-item">
            <label>Konfigurasi AI (Gemini / Custom)</label>
            <button 
              class="btn-secondary"
              onClick={() => route('/ai-settings')}
            >
              Atur AI
            </button>
            <small>Aktifkan AI untuk ringkasan dan insight otomatis</small>
          </div>
        </div>
        
        <div class="setting-group">
          <h2>Keuangan</h2>
          
          <div class="setting-item">
            <label>Mata Uang</label>
            <select value={currency} onChange={(e) => handleCurrencyChange((e.target as HTMLSelectElement).value as Currency)}>
              <option value="IDR">IDR (Rp)</option>
              <option value="USD">USD ($)</option>
            </select>
          </div>
          
          <div class="setting-item">
            <label>Tanggal Mulai Periode</label>
            <input 
              type="number" 
              min="1" 
              max="31" 
              value={periodStartDay}
              onChange={(e) => handlePeriodChange(parseInt((e.target as HTMLInputElement).value))}
            />
            <small>Periode bulanan dimulai tanggal ini setiap bulan</small>
          </div>
        </div>
        
        <div class="setting-group">
          <h2>Penyimpanan</h2>
          
          <div class="setting-item">
            <label>Status Perlindungan Data</label>
            <div class="storage-status">
              {storagePersisted === null ? (
                <span class="status-unknown">Memeriksa...</span>
              ) : storagePersisted ? (
                <span class="status-protected">✓ Dilindungi</span>
              ) : (
                <span class="status-not-protected">Belum dilindungi</span>
              )}
            </div>
            <small>
              {storagePersisted === false && 
                'Data mungkin dihapus browser saat penyimpanan penuh. Lakukan backup berkala.'}
              {storagePersisted === true && 
                'Data dilindungi dari penghapusan otomatis browser.'}
            </small>
          </div>
          
          {storageInfo && (
            <div class="setting-item">
              <label>Penggunaan Penyimpanan</label>
              <div class="storage-usage">
                <div class="storage-bar">
                  <div 
                    class={`storage-fill ${storageInfo.percentage > 80 ? 'warning' : ''}`}
                    style={{ width: `${Math.min(storageInfo.percentage, 100)}%` }}
                  ></div>
                </div>
                <small>
                  {formatBytes(storageInfo.usage)} dari {formatBytes(storageInfo.quota)} 
                  ({storageInfo.percentage.toFixed(1)}%)
                </small>
              </div>
              {storageInfo.percentage > 80 && (
                <div class="storage-warning">
                  <small>⚠️ Penyimpanan hampir penuh. Pertimbangkan menghapus foto lama atau backup dan reset data.</small>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

