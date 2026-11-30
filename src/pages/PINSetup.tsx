import { useState } from 'preact/hooks';
import { route } from 'preact-router';
import { db } from '../db/schema';
import { generateSalt, hashPIN, saltToHex, isValidPIN } from '../utils/pin';

interface RouteProps {
  path?: string;
}

export function PINSetup(_props: RouteProps) {
  const [step, setStep] = useState<'input' | 'confirm'>('input');
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  
  const handleNumberClick = (num: string) => {
    if (pin.length >= 6) return;
    const newPin = pin + num;
    setPin(newPin);
    setError('');
    
    // Auto-submit saat 6 digit
    if (newPin.length === 6) {
      if (step === 'input') {
        // Pindah ke konfirmasi
        setTimeout(() => {
          setFirstPin(newPin);
          setPin('');
          setStep('confirm');
        }, 100);
      } else {
        // Verifikasi dan simpan
        setTimeout(() => {
          handleConfirm(newPin);
        }, 100);
      }
    }
  };
  
  const handleBackspace = () => {
    setPin(pin.slice(0, -1));
    setError('');
  };
  
  const handleConfirm = async (confirmPin: string) => {
    if (confirmPin !== firstPin) {
      setError('PIN tidak cocok. Coba lagi.');
      setPin('');
      setStep('input');
      setFirstPin('');
      return;
    }
    
    if (!isValidPIN(confirmPin)) {
      setError('PIN harus 6 digit angka');
      setPin('');
      return;
    }
    
    setIsProcessing(true);
    
    try {
      // Generate salt dan hash PIN
      const salt = generateSalt();
      const hash = await hashPIN(confirmPin, salt);
      const saltHex = saltToHex(salt);
      
      // Simpan ke database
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
      setError('Gagal menyimpan PIN. Coba lagi.');
      setPin('');
      setStep('input');
      setFirstPin('');
    } finally {
      setIsProcessing(false);
    }
  };
  
  const handleCancel = () => {
    route('/app-settings');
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
  
  return (
    <div class="page">
      <div class="page-header">
        <button class="btn-back" onClick={handleCancel}>‹</button>
        <h1>Buat PIN</h1>
      </div>
      
      <div class="page-content pin-setup">
        <div class="pin-setup-content">
          <p class="pin-setup-instruction">
            {step === 'input' 
              ? 'Buat PIN 6 digit' 
              : 'Konfirmasi PIN kamu'}
          </p>
          
          {renderPinDots()}
          
          {error && <div class="pin-setup-error">{error}</div>}
          
          {isProcessing && <div class="pin-setup-loading">Menyimpan...</div>}
          
          {renderKeypad()}
          
          <div class="pin-setup-info">
            <small>
              ⚠️ PIN hanya mengunci layar app. Data di HP tidak dienkripsi.
            </small>
          </div>
        </div>
      </div>
    </div>
  );
}
