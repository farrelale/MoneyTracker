import { useState, useEffect } from 'preact/hooks';
import { db } from '../db/schema';
import { verifyPIN } from '../utils/pin';

interface LockScreenProps {
  onUnlock: () => void;
}

const LOCKOUT_DURATION = 30000; // 30 detik dalam milidetik
const MAX_ATTEMPTS = 3;

export function LockScreen({ onUnlock }: LockScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const [lockoutEndTime, setLockoutEndTime] = useState(0);
  const [countdown, setCountdown] = useState(0);
  
  // Load lockout state dari localStorage saat mount
  useEffect(() => {
    const savedLockoutEndTime = localStorage.getItem('pinLockoutEndTime');
    if (savedLockoutEndTime) {
      const endTime = parseInt(savedLockoutEndTime);
      const now = Date.now();
      
      if (endTime > now) {
        setIsLocked(true);
        setLockoutEndTime(endTime);
        setCountdown(Math.ceil((endTime - now) / 1000));
      } else {
        // Lockout sudah selesai, hapus dari localStorage
        localStorage.removeItem('pinLockoutEndTime');
      }
    }
  }, []);
  
  // Countdown timer
  useEffect(() => {
    if (!isLocked || countdown <= 0) return;
    
    const timer = setInterval(() => {
      const now = Date.now();
      const remaining = Math.ceil((lockoutEndTime - now) / 1000);
      
      if (remaining <= 0) {
        setIsLocked(false);
        setAttempts(0);
        setCountdown(0);
        setError('');
        localStorage.removeItem('pinLockoutEndTime');
      } else {
        setCountdown(remaining);
      }
    }, 1000);
    
    return () => clearInterval(timer);
  }, [isLocked, countdown, lockoutEndTime]);
  
  const handleNumberClick = (num: string) => {
    if (isLocked) return;
    if (pin.length >= 6) return;
    
    const newPin = pin + num;
    setPin(newPin);
    
    // Auto-verify saat 6 digit
    if (newPin.length === 6) {
      verifyPinInput(newPin);
    }
  };
  
  const handleBackspace = () => {
    if (isLocked) return;
    setPin(pin.slice(0, -1));
    setError('');
  };
  
  const verifyPinInput = async (inputPin: string) => {
    try {
      const pinHashSetting = await db.settings.get('pinHash');
      const pinSaltSetting = await db.settings.get('pinSalt');
      
      if (!pinHashSetting || !pinSaltSetting) {
        setError('PIN belum diatur');
        setPin('');
        return;
      }
      
      const storedHash = pinHashSetting.value;
      const storedSalt = pinSaltSetting.value;
      
      const isValid = await verifyPIN(inputPin, storedHash, storedSalt);
      
      if (isValid) {
        // PIN benar, buka kunci
        onUnlock();
      } else {
        // PIN salah
        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        setPin('');
        
        if (newAttempts >= MAX_ATTEMPTS) {
          // Kunci selama 30 detik
          const endTime = Date.now() + LOCKOUT_DURATION;
          setIsLocked(true);
          setLockoutEndTime(endTime);
          setCountdown(LOCKOUT_DURATION / 1000);
          setError(`Terlalu banyak percobaan salah. Tunggu 30 detik.`);
          
          // Simpan ke localStorage agar tetap locked meskipun reload
          localStorage.setItem('pinLockoutEndTime', endTime.toString());
        } else {
          setError(`PIN salah. Percobaan ke-${newAttempts} dari ${MAX_ATTEMPTS}.`);
        }
      }
    } catch (err) {
      setError('Terjadi kesalahan saat verifikasi PIN');
      setPin('');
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
                    disabled={isLocked}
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
                  disabled={isLocked}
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
    <div class="lock-screen">
      <div class="lock-screen-content">
        <div class="lock-screen-header">
          <h1 class="lock-screen-logo">MoniKu</h1>
          <p class="lock-screen-instruction">
            {isLocked
              ? `Tunggu ${countdown} detik`
              : 'Masukkan PIN'}
          </p>
        </div>
        
        {renderPinDots()}
        
        {error && <div class="lock-screen-error">{error}</div>}
        
        {renderKeypad()}
        
        <button class="lock-screen-forgot" disabled>
          Lupa PIN?
          <small>Fitur ini hadir di versi 2</small>
        </button>
      </div>
    </div>
  );
}
