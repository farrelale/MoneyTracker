import { useState, useEffect } from 'preact/hooks';
import { route } from 'preact-router';
import { db } from '../db/schema';

interface RouteProps {
  path?: string;
}

type Step = 1 | 2 | 3 | 4;

export function Onboarding(_props: RouteProps) {
  const [step, setStep] = useState<Step>(1);
  const [currency, setCurrency] = useState('IDR');
  const [periodStartDay, setPeriodStartDay] = useState(25);
  const [pocketName, setPocketName] = useState('');
  const [pocketPurpose, setPocketPurpose] = useState('daily');
  const [pocketCustomPurpose, setPocketCustomPurpose] = useState('');
  const [initialBalance, setInitialBalance] = useState('');
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinError, setPinError] = useState('');
  
  useEffect(() => {
    // Check if should skip onboarding
    checkShouldSkip();
  }, []);
  
  const checkShouldSkip = async () => {
    // Check onboarding done
    const onboardingSetting = await db.settings.get('onboardingDone');
    if (onboardingSetting && onboardingSetting.value === 'true') {
      // Check if user has data (pockets or transactions)
      const pockets = await db.pockets.toArray();
      const hasUserPockets = pockets.some(p => p.name !== 'Cash' || p.purpose !== 'daily');
      
      const transactions = await db.transactions.count();
      
      if (hasUserPockets || transactions > 0) {
        // User already has data, skip to home
        route('/', true);
        return;
      }
    }
  };
  
  const handleNext = () => {
    if (step === 1) {
      // Validate step 1
      if (periodStartDay < 1 || periodStartDay > 31) {
        return;
      }
      setStep(2);
    } else if (step === 2) {
      // Validate step 2
      if (!pocketName.trim()) {
        return;
      }
      setStep(3);
    } else if (step === 3) {
      // Validate PIN if provided
      if (pin && pin.length === 6) {
        if (pin !== pinConfirm) {
          setPinError('PIN tidak cocok');
          return;
        }
      }
      setStep(4);
    }
  };
  
  const handleSkipPin = () => {
    setPin('');
    setPinConfirm('');
    setPinError('');
    setStep(4);
  };
  
  const handleFinish = async () => {
    try {
      // Save currency
      await db.settings.put({
        key: 'currency',
        value: currency,
        updatedAt: Date.now()
      });
      
      // Save period start day
      await db.settings.put({
        key: 'periodStartDay',
        value: periodStartDay.toString(),
        updatedAt: Date.now()
      });
      
      // Save or update pocket
      const existingPockets = await db.pockets.toArray();
      const cashPocket = existingPockets.find(p => p.name === 'Cash' && !p.archivedAt);
      
      // Check if Cash pocket has transactions
      let hasTransactions = false;
      if (cashPocket) {
        const txCount = await db.transactions
          .filter(tx => 
            (tx.pocketId === cashPocket.id || 
             tx.fromPocketId === cashPocket.id || 
             tx.toPocketId === cashPocket.id) &&
            !tx.deletedAt
          )
          .count();
        hasTransactions = txCount > 0;
      }
      
      const balanceAmount = initialBalance ? Math.round(parseFloat(initialBalance) * 100) : 0;
      
      if (cashPocket && !hasTransactions) {
        // Update existing Cash pocket
        await db.pockets.update(cashPocket.id!, {
          name: pocketName,
          purpose: pocketPurpose as any,
          customPurpose: pocketPurpose === 'custom' ? pocketCustomPurpose : undefined,
          description: 'Pocket pertama',
          emoji: '💰',
          initialBalance: balanceAmount
        });
      } else {
        // Create new pocket
        await db.pockets.add({
          name: pocketName,
          purpose: pocketPurpose as any,
          customPurpose: pocketPurpose === 'custom' ? pocketCustomPurpose : undefined,
          description: 'Pocket pertama',
          emoji: '💰',
          initialBalance: balanceAmount,
          createdAt: Date.now()
        });
      }
      
      // Save PIN if provided
      if (pin && pin.length === 6) {
        await db.settings.put({
          key: 'pin',
          value: pin,
          updatedAt: Date.now()
        });
      }
      
      // Mark onboarding as done
      await db.settings.put({
        key: 'onboardingDone',
        value: 'true',
        updatedAt: Date.now()
      });
      
      // Go to home
      route('/', true);
    } catch (err) {
      console.error('Error finishing onboarding:', err);
    }
  };
  
  const handlePinChange = (value: string) => {
    // Only allow digits
    const digits = value.replace(/\D/g, '').slice(0, 6);
    setPin(digits);
    setPinError('');
  };
  
  const handlePinConfirmChange = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 6);
    setPinConfirm(digits);
    setPinError('');
  };
  
  return (
    <div class="page page-fullscreen">
      <div class="onboarding-container">
        {/* Progress indicator */}
        <div class="onboarding-progress">
          <div class="progress-dots">
            {[1, 2, 3, 4].map(s => (
              <div key={s} class={`progress-dot ${step >= s ? 'active' : ''}`} />
            ))}
          </div>
          <p class="progress-text">{step}/4</p>
        </div>
        
        {/* Step 1: Currency and Period */}
        {step === 1 && (
          <div class="onboarding-step">
            <h1>Selamat Datang di MoniKu</h1>
            <p class="subtitle">Atur preferensi awal Anda</p>
            
            <div class="form-group">
              <label>Mata Uang</label>
              <div class="radio-group">
                <label class="radio-option">
                  <input 
                    type="radio" 
                    name="currency" 
                    value="IDR" 
                    checked={currency === 'IDR'}
                    onChange={(e) => setCurrency((e.target as HTMLInputElement).value)}
                  />
                  <span>IDR (Rupiah)</span>
                </label>
                <label class="radio-option">
                  <input 
                    type="radio" 
                    name="currency" 
                    value="USD" 
                    checked={currency === 'USD'}
                    onChange={(e) => setCurrency((e.target as HTMLInputElement).value)}
                  />
                  <span>USD (Dolar)</span>
                </label>
              </div>
            </div>
            
            <div class="form-group">
              <label>Tanggal Mulai Periode Bulanan</label>
              <input 
                type="number" 
                min="1" 
                max="31" 
                value={periodStartDay}
                onChange={(e) => setPeriodStartDay(parseInt((e.target as HTMLInputElement).value) || 1)}
                class="form-input"
              />
              <small class="form-hint">Periode bulanan dimulai tanggal ini setiap bulan</small>
            </div>
            
            <button class="btn-primary btn-block" onClick={handleNext} type="button">
              Lanjut
            </button>
          </div>
        )}
        
        {/* Step 2: First Pocket */}
        {step === 2 && (
          <div class="onboarding-step">
            <h1>Buat Pocket Pertama</h1>
            <p class="subtitle">Pocket adalah tempat Anda menyimpan uang</p>
            
            <div class="form-group">
              <label>Nama Pocket</label>
              <input 
                type="text" 
                value={pocketName}
                onChange={(e) => setPocketName((e.target as HTMLInputElement).value)}
                class="form-input"
                placeholder="Contoh: Dompet, Tabungan"
              />
            </div>
            
            <div class="form-group">
              <label>Tujuan</label>
              <select 
                value={pocketPurpose}
                onChange={(e) => setPocketPurpose((e.target as HTMLSelectElement).value)}
                class="form-select"
              >
                <option value="daily">Harian</option>
                <option value="investment">Investasi</option>
                <option value="debt">Hutang</option>
                <option value="custom">Custom</option>
              </select>
              
              {pocketPurpose === 'custom' && (
                <input 
                  type="text" 
                  value={pocketCustomPurpose}
                  onChange={(e) => setPocketCustomPurpose((e.target as HTMLInputElement).value)}
                  class="form-input"
                  placeholder="Tujuan custom"
                  style="margin-top: 0.5rem;"
                />
              )}
            </div>
            
            <div class="form-group">
              <label>Saldo Awal (Opsional)</label>
              <input 
                type="number" 
                value={initialBalance}
                onChange={(e) => setInitialBalance((e.target as HTMLInputElement).value)}
                class="form-input"
                placeholder="0"
              />
              <small class="form-hint">Kosongkan jika mulai dari nol</small>
            </div>
            
            <button 
              class="btn-primary btn-block" 
              onClick={handleNext} 
              type="button"
              disabled={!pocketName.trim()}
            >
              Lanjut
            </button>
          </div>
        )}
        
        {/* Step 3: PIN */}
        {step === 3 && (
          <div class="onboarding-step">
            <h1>Buat PIN</h1>
            <p class="subtitle">PIN 6 digit untuk keamanan (opsional)</p>
            
            <div class="form-group">
              <label>PIN</label>
              <input 
                type="password" 
                inputMode="numeric"
                value={pin}
                onChange={(e) => handlePinChange((e.target as HTMLInputElement).value)}
                class="form-input pin-input"
                placeholder="••••••"
                maxLength={6}
              />
            </div>
            
            {pin.length === 6 && (
              <div class="form-group">
                <label>Konfirmasi PIN</label>
                <input 
                  type="password" 
                  inputMode="numeric"
                  value={pinConfirm}
                  onChange={(e) => handlePinConfirmChange((e.target as HTMLInputElement).value)}
                  class="form-input pin-input"
                  placeholder="••••••"
                  maxLength={6}
                />
                {pinError && <p class="error-text">{pinError}</p>}
              </div>
            )}
            
            <button 
              class="btn-primary btn-block" 
              onClick={handleNext} 
              type="button"
              disabled={pin.length > 0 && (pin.length < 6 || pinConfirm !== pin)}
            >
              {pin.length === 0 ? 'Lewati' : 'Lanjut'}
            </button>
            
            {pin.length > 0 && (
              <button 
                class="btn-secondary btn-block" 
                onClick={handleSkipPin} 
                type="button"
                style="margin-top: 0.5rem;"
              >
                Lewati PIN
              </button>
            )}
          </div>
        )}
        
        {/* Step 4: Done */}
        {step === 4 && (
          <div class="onboarding-step">
            <div class="onboarding-done">
              <div class="done-icon">✅</div>
              <h1>Semua Siap!</h1>
              <p class="subtitle">MoniKu siap membantu Anda mengelola keuangan</p>
              
              <div class="summary-box">
                <div class="summary-item">
                  <span class="summary-label">Mata Uang:</span>
                  <span class="summary-value">{currency}</span>
                </div>
                <div class="summary-item">
                  <span class="summary-label">Periode Mulai:</span>
                  <span class="summary-value">Tanggal {periodStartDay}</span>
                </div>
                <div class="summary-item">
                  <span class="summary-label">Pocket:</span>
                  <span class="summary-value">{pocketName}</span>
                </div>
                <div class="summary-item">
                  <span class="summary-label">PIN:</span>
                  <span class="summary-value">{pin ? 'Sudah diatur' : 'Tidak diatur'}</span>
                </div>
              </div>
            </div>
            
            <button class="btn-primary btn-block" onClick={handleFinish} type="button">
              Mulai
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
