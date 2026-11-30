import { useState } from 'preact/hooks';
import { route } from 'preact-router';
import { db } from '../db/schema';
import { generateSalt, hashPIN, saltToHex, verifyPIN, isValidPIN } from '../utils/pin';

interface RouteProps {
  path?: string;
}

type Action = 'menu' | 'change' | 'disable';
type Step = 'verify-old' | 'input-new' | 'confirm-new';

export function PINManage(_props: RouteProps) {
  const [action, setAction] = useState<Action>('menu');
  const [step, setStep] = useState<Step>('verify-old');
  const [pin, setPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  
  const handleNumberClick = (num: string) => {
    if (pin.length >= 6) return;
    const newPinValue = pin + num;
    setPin(newPinValue);
    setError('');
    
    // Auto-process saat 6 digit
    if (newPinValue.length === 6) {
      setTimeout(() => {
        handlePinComplete(newPinValue);
      }, 100);
    }
  };
  
  const handleBackspace = () => {
    setPin(pin.slice(0, -1));
    setError('');
  };
  
  const handlePinComplete = async (completedPin: string) => {
    if (action === 'disable') {
      await handleDisablePIN(completedPin);
    } else if (action === 'change') {
      if (step === 'verify-old') {
        await handleVerifyOldPIN(completedPin);
      } else if (step === 'input-new') {
        setNewPin(completedPin);
        setPin('');
        setStep('confirm-new');
      } else if (step === 'confirm-new') {
        await handleChangePIN(completedPin);
      }
    }
  };
  
  const handleVerifyOldPIN = async (oldPin: string) => {
    try {
      const pinHashSetting = await db.settings.get('pinHash');
      const pinSaltSetting = await db.settings.get('pinSalt');
      
      if (!pinHashSetting || !pinSaltSetting) {
        setError('PIN tidak ditemukan');
        setPin('');
        return;
      }
      
      const isValid = await verifyPIN(oldPin, pinHashSetting.value, pinSaltSetting.value);
      
      if (isValid) {
        setPin('');
        setStep('input-new');
      } else {
        setError('PIN salah. Coba lagi.');
        setPin('');
      }
    } catch (err) {
      setError('Terjadi kesalahan. Coba lagi.');
      setPin('');
    }
  };
  
  const handleChangePIN = async (confirmPin: string) => {
    if (confirmPin !== newPin) {
      setError('PIN tidak cocok. Coba lagi.');
      setPin('');
      setNewPin('');
      setStep('verify-old');
      return;
    }
    
    if (!isValidPIN(confirmPin)) {
      setError('PIN harus 6 digit angka');
      setPin('');
      return;
    }
    
    setIsProcessing(true);
    
    try {
      // Generate salt dan hash PIN baru
      const salt = generateSalt();
      const hash = await hashPIN(confirmPin, salt);
      const saltHex = saltToHex(salt);
      
      // Update database
      await db.settings.put({
        key: 'pinHash',
        value: hash,
        updatedAt: Date.now()
      });
      
      await db.settings.put({
        key: 'pinSalt',
        value: saltHex,
        updatedAt: Date.now()
      });
      
      // Redirect ke settings
      route('/app-settings');
    } catch (err) {
      setError('Gagal mengubah PIN. Coba lagi.');
      setPin('');
      setNewPin('');
      setStep('verify-old');
    } finally {
      setIsProcessing(false);
    }
  };
  
  const handleDisablePIN = async (oldPin: string) => {
    try {
      const pinHashSetting = await db.settings.get('pinHash');
      const pinSaltSetting = await db.settings.get('pinSalt');
      
      if (!pinHashSetting || !pinSaltSetting) {
        setError('PIN tidak ditemukan');
        setPin('');
        return;
      }
      
      const isValid = await verifyPIN(oldPin, pinHashSetting.value, pinSaltSetting.value);
      
      if (isValid) {
        setIsProcessing(true);
        
        // Hapus PIN dari database
        await db.settings.delete('pinHash');
        await db.settings.delete('pinSalt');
        
        // Redirect ke settings
        route('/app-settings');
      } else {
        setError('PIN salah. Coba lagi.');
        setPin('');
      }
    } catch (err) {
      setError('Terjadi kesalahan. Coba lagi.');
      setPin('');
    } finally {
      setIsProcessing(false);
    }
  };
  
  const handleCancel = () => {
    if (action === 'menu') {
      route('/app-settings');
    } else {
      setAction('menu');
      setStep('verify-old');
      setPin('');
      setNewPin('');
      setError('');
    }
  };
  
  const renderPinDots = () => {
    return (
      <div class="pin-dots">
        {[...Array(6)].map((_, i) => (
          <div key={i} class={`pin-dot ${i < pin.length ? 'filled' : ''}`} />
        ))}
      </div>
    );
  };
  
  const renderKeypad = () => {
    const numbers = [
      ['1', '2', '3'],
      ['4', '5', '6'],
      ['7', '8', '9'],
      ['', '0', '⌫']
    ];
    
    return (
      <div class="pin-keypad">
        {numbers.map((row, rowIndex) => (
          <div key={rowIndex} class="pin-keypad-row">
            {row.map((num, colIndex) => {
              if (num === '') {
                return <div key={colIndex} class="pin-key empty" />;
              }
              if (num === '⌫') {
                return (
                  <button
                    key={colIndex}
                    class="pin-key backspace"
                    onClick={handleBackspace}
                    disabled={isProcessing}
                  >
                    {num}
                  </button>
                );
              }
              return (
                <button
                  key={colIndex}
                  class="pin-key"
                  onClick={() => handleNumberClick(num)}
                  disabled={isProcessing}
                >
                  {num}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    );
  };
  
  const getInstructionText = () => {
    if (action === 'menu') return '';
    if (action === 'disable') return 'Masukkan PIN lama untuk menonaktifkan';
    if (step === 'verify-old') return 'Masukkan PIN lama';
    if (step === 'input-new') return 'Buat PIN baru (6 digit)';
    if (step === 'confirm-new') return 'Konfirmasi PIN baru';
    return '';
  };
  
  if (action === 'menu') {
    return (
      <div class="page">
        <div class="page-header">
          <button class="btn-back" onClick={handleCancel}>‹</button>
          <h1>Kelola PIN</h1>
        </div>
        
        <div class="page-content">
          <div class="menu-list">
            <div class="menu-item" onClick={() => setAction('change')}>
              <div class="menu-item-left">
                <span class="menu-icon">🔄</span>
                <span class="menu-label">Ubah PIN</span>
              </div>
              <span class="menu-arrow">›</span>
            </div>
            
            <div class="menu-item danger" onClick={() => setAction('disable')}>
              <div class="menu-item-left">
                <span class="menu-icon">🔓</span>
                <span class="menu-label">Nonaktifkan PIN</span>
              </div>
              <span class="menu-arrow">›</span>
            </div>
          </div>
        </div>
      </div>
    );
  }
  
  return (
    <div class="page">
      <div class="page-header">
        <button class="btn-back" onClick={handleCancel}>‹</button>
        <h1>{action === 'change' ? 'Ubah PIN' : 'Nonaktifkan PIN'}</h1>
      </div>
      
      <div class="page-content pin-setup">
        <div class="pin-setup-content">
          <p class="pin-setup-instruction">{getInstructionText()}</p>
          
          {renderPinDots()}
          
          {error && <div class="pin-setup-error">{error}</div>}
          
          {isProcessing && <div class="pin-setup-loading">Memproses...</div>}
          
          {renderKeypad()}
        </div>
      </div>
    </div>
  );
}
