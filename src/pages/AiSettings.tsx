import { useState, useEffect } from 'preact/hooks';
import { route } from 'preact-router';
import { 
  loadAiConfig, 
  saveAiConfig, 
  deleteAiKeys,
  testAiConnection,
  fetchGeminiModels,
  selectDefaultGeminiModel,
  type AiConfig,
  type AiProvider,
  type GeminiModel
} from '../services/ai';

interface RouteProps {
  path?: string;
}

export function AiSettings(_props: RouteProps) {
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<AiConfig>({
    provider: 'gemini'
  });
  
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [geminiModel, setGeminiModel] = useState('gemini-1.5-flash');
  const [geminiModels, setGeminiModels] = useState<GeminiModel[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  
  const [customBaseUrl, setCustomBaseUrl] = useState('');
  const [customApiKey, setCustomApiKey] = useState('');
  const [customModel, setCustomModel] = useState('');
  
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [showCustomKey, setShowCustomKey] = useState(false);
  
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  
  useEffect(() => {
    loadConfig();
  }, []);
  
  async function loadConfig() {
    setLoading(true);
    const savedConfig = await loadAiConfig();
    
    if (savedConfig) {
      setConfig(savedConfig);
      setGeminiApiKey(savedConfig.geminiApiKey || '');
      setGeminiModel(savedConfig.geminiModel || 'gemini-1.5-flash');
      setCustomBaseUrl(savedConfig.customBaseUrl || '');
      setCustomApiKey(savedConfig.customApiKey || '');
      setCustomModel(savedConfig.customModel || '');
      
      // Auto-load models jika ada API key
      if (savedConfig.geminiApiKey && savedConfig.provider === 'gemini') {
        loadGeminiModels(savedConfig.geminiApiKey);
      }
    }
    
    setLoading(false);
  }
  
  async function loadGeminiModels(apiKey: string) {
    if (!apiKey) return;
    
    setLoadingModels(true);
    try {
      const models = await fetchGeminiModels(apiKey);
      setGeminiModels(models);
      
      // Set default model jika belum ada yang dipilih, atau model tersimpan
      // tidak ada di daftar (mis. model suara/TTS yang sekarang disaring)
      const savedStillValid = models.some(m => m.name === geminiModel);
      if (!geminiModel || geminiModel === 'gemini-1.5-flash' || !savedStillValid) {
        const defaultModel = selectDefaultGeminiModel(models);
        if (defaultModel) {
          setGeminiModel(defaultModel);
        }
      }
    } catch (error) {
      console.error('Failed to load Gemini models:', error);
    } finally {
      setLoadingModels(false);
    }
  }
  
  async function handleSave() {
    const newConfig: AiConfig = {
      provider: config.provider,
      geminiApiKey: config.provider === 'gemini' ? geminiApiKey : undefined,
      geminiModel: config.provider === 'gemini' ? geminiModel : undefined,
      customBaseUrl: config.provider === 'custom' ? customBaseUrl : undefined,
      customApiKey: config.provider === 'custom' ? customApiKey : undefined,
      customModel: config.provider === 'custom' ? customModel : undefined
    };
    
    await saveAiConfig(newConfig);
    setTestResult({ success: true, message: 'Konfigurasi berhasil disimpan' });
    
    // Clear message after 3 seconds
    setTimeout(() => setTestResult(null), 3000);
  }
  
  async function handleTest() {
    setTesting(true);
    setTestResult(null);
    
    const testConfig: AiConfig = {
      provider: config.provider,
      geminiApiKey: config.provider === 'gemini' ? geminiApiKey : undefined,
      geminiModel: config.provider === 'gemini' ? geminiModel : undefined,
      customBaseUrl: config.provider === 'custom' ? customBaseUrl : undefined,
      customApiKey: config.provider === 'custom' ? customApiKey : undefined,
      customModel: config.provider === 'custom' ? customModel : undefined
    };
    
    const result = await testAiConnection(testConfig);
    
    setTesting(false);
    
    if (result.success) {
      setTestResult({ success: true, message: '✓ Koneksi berhasil!' });
    } else {
      let message = result.error || 'Gagal menghubungi AI';
      
      if (result.errorType === 'auth') {
        message = '✗ Kunci API tidak valid';
      } else if (result.errorType === 'quota') {
        message = '✗ Kuota API habis';
      } else if (result.errorType === 'network') {
        message = '✗ Tidak ada koneksi internet atau URL salah';
      } else if (result.errorType === 'timeout') {
        message = '✗ Permintaan timeout';
      }
      
      setTestResult({ success: false, message });
    }
    
    // Clear message after 5 seconds
    setTimeout(() => setTestResult(null), 5000);
  }
  
  async function handleDeleteKeys() {
    if (!confirm('Hapus semua kunci API? Fitur AI tidak akan berfungsi sampai kunci diisi kembali.')) {
      return;
    }
    
    await deleteAiKeys();
    setGeminiApiKey('');
    setCustomApiKey('');
    setTestResult({ success: true, message: 'Kunci API berhasil dihapus' });
    
    setTimeout(() => setTestResult(null), 3000);
  }
  
  function handleProviderChange(provider: AiProvider) {
    setConfig({ ...config, provider });
    setTestResult(null);
  }
  
  if (loading) {
    return (
      <div class="page">
        <div class="page-header">
          <button class="btn-back" onClick={() => route('/app-settings')}>‹</button>
          <h1>AI</h1>
        </div>
        <div class="loading">Memuat...</div>
      </div>
    );
  }
  
  return (
    <div class="page">
      <div class="page-header">
        <button class="btn-back" onClick={() => route('/app-settings')}>‹</button>
        <h1>AI</h1>
      </div>
      
      <div class="page-content settings">
        {/* Provider Selection */}
        <div class="setting-group">
          <h2>Penyedia AI</h2>
          
          <div class="setting-item">
            <label>
              <input 
                type="radio" 
                name="provider" 
                value="gemini"
                checked={config.provider === 'gemini'}
                onChange={() => handleProviderChange('gemini')}
              />
              <span>Gemini (Google)</span>
            </label>
          </div>
          
          <div class="setting-item">
            <label>
              <input 
                type="radio" 
                name="provider" 
                value="custom"
                checked={config.provider === 'custom'}
                onChange={() => handleProviderChange('custom')}
              />
              <span>Custom (OpenAI-compatible)</span>
            </label>
          </div>
        </div>
        
        {/* Gemini Configuration */}
        {config.provider === 'gemini' && (
          <div class="setting-group">
            <h2>Konfigurasi Gemini</h2>
            
            <div class="setting-item">
              <label>Kunci API</label>
              <div class="input-with-toggle">
                <input 
                  type={showGeminiKey ? 'text' : 'password'}
                  value={geminiApiKey}
                  onChange={(e) => setGeminiApiKey((e.target as HTMLInputElement).value)}
                  onBlur={() => {
                    if (geminiApiKey && geminiApiKey !== config.geminiApiKey) {
                      loadGeminiModels(geminiApiKey);
                    }
                  }}
                  placeholder="Masukkan kunci API Gemini"
                />
                <button 
                  class="btn-toggle-password"
                  onClick={() => setShowGeminiKey(!showGeminiKey)}
                >
                  {showGeminiKey ? '👁️' : '👁️‍🗨️'}
                </button>
              </div>
              <small>
                <a 
                  href="https://aistudio.google.com/app/apikey" 
                  target="_blank" 
                  rel="noopener noreferrer"
                >
                  Dapatkan kunci API gratis dari AI Studio
                </a>
              </small>
            </div>
            
            <div class="setting-item">
              <label>Model</label>
              {loadingModels ? (
                <div class="loading-small">Memuat model...</div>
              ) : geminiModels.length > 0 ? (
                <select 
                  value={geminiModel}
                  onChange={(e) => setGeminiModel((e.target as HTMLSelectElement).value)}
                >
                  {geminiModels.map(model => (
                    <option key={model.name} value={model.name}>
                      {model.displayName}
                    </option>
                  ))}
                </select>
              ) : (
                <input 
                  type="text"
                  value={geminiModel}
                  onChange={(e) => setGeminiModel((e.target as HTMLInputElement).value)}
                  placeholder="gemini-1.5-flash"
                />
              )}
              <small>Model yang digunakan untuk generate ringkasan</small>
            </div>
          </div>
        )}
        
        {/* Custom Configuration */}
        {config.provider === 'custom' && (
          <div class="setting-group">
            <h2>Konfigurasi Custom</h2>
            
            <div class="setting-item">
              <label>Base URL</label>
              <input 
                type="url"
                value={customBaseUrl}
                onChange={(e) => setCustomBaseUrl((e.target as HTMLInputElement).value)}
                placeholder="https://openrouter.ai/api/v1"
              />
              <small>Harus menggunakan HTTPS</small>
            </div>
            
            <div class="setting-item">
              <label>Kunci API</label>
              <div class="input-with-toggle">
                <input 
                  type={showCustomKey ? 'text' : 'password'}
                  value={customApiKey}
                  onChange={(e) => setCustomApiKey((e.target as HTMLInputElement).value)}
                  placeholder="Masukkan kunci API"
                />
                <button 
                  class="btn-toggle-password"
                  onClick={() => setShowCustomKey(!showCustomKey)}
                >
                  {showCustomKey ? '👁️' : '👁️‍🗨️'}
                </button>
              </div>
            </div>
            
            <div class="setting-item">
              <label>Nama Model</label>
              <input 
                type="text"
                value={customModel}
                onChange={(e) => setCustomModel((e.target as HTMLInputElement).value)}
                placeholder="gpt-3.5-turbo"
              />
              <small>Sesuai dengan provider yang digunakan</small>
            </div>
          </div>
        )}
        
        {/* Test & Actions */}
        <div class="setting-group">
          <div class="setting-actions">
            <button 
              class="btn-primary"
              onClick={handleTest}
              disabled={testing || (config.provider === 'gemini' && !geminiApiKey) || (config.provider === 'custom' && (!customBaseUrl || !customApiKey || !customModel))}
            >
              {testing ? 'Mengetes...' : 'Tes Koneksi'}
            </button>
            
            <button 
              class="btn-secondary"
              onClick={handleSave}
              disabled={testing}
            >
              Simpan
            </button>
            
            <button 
              class="btn-danger"
              onClick={handleDeleteKeys}
              disabled={testing}
            >
              Hapus Kunci
            </button>
          </div>
          
          {testResult && (
            <div class={`test-result ${testResult.success ? 'success' : 'error'}`}>
              {testResult.message}
            </div>
          )}
        </div>
        
        {/* Privacy Notice */}
        <div class="setting-group">
          <div class="privacy-notice">
            <h3>⚠️ Catatan Privasi</h3>
            <ul>
              <li>Kunci API disimpan di HP Anda tanpa enkripsi</li>
              <li>Hanya data ringkasan (angka total, nama kategori, saldo pocket) yang dikirim ke AI</li>
              <li>Catatan transaksi dan foto TIDAK dikirim</li>
              <li>Paket gratis Gemini: data boleh digunakan Google untuk melatih model</li>
              <li>Saran: batasi kunci API hanya untuk domain farrelale.github.io</li>
              <li>Kunci API TIDAK akan ikut backup JSON</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
