import { useState, useEffect } from 'preact/hooks';
import { evaluateExpression, formatNumber } from '../utils/calculator';

interface CalculatorModalProps {
  onClose: () => void;
  onUse: (amount: number) => void;
  initialValue?: number;
}

export function CalculatorModal({ onClose, onUse, initialValue = 0 }: CalculatorModalProps) {
  const [expression, setExpression] = useState(initialValue > 0 ? initialValue.toString() : '');
  const [result, setResult] = useState(initialValue);

  useEffect(() => {
    try {
      const calculated = evaluateExpression(expression || '0');
      setResult(calculated);
    } catch (e) {
      setResult(0);
    }
  }, [expression]);

  const handleKeypad = (value: string) => {
    if (value === '⌫') {
      setExpression(prev => prev.slice(0, -1));
    } else if (value === '000') {
      setExpression(prev => prev + '000');
    } else {
      setExpression(prev => prev + value);
    }
  };

  const handleUse = () => {
    if (result > 0) {
      onUse(result);
    }
  };

  return (
    <div class="modal-overlay" onClick={onClose}>
      <div class="calculator-modal" onClick={(e) => e.stopPropagation()}>
        <div class="calculator-header">
          <h3>Kalkulator</h3>
          <button class="btn-close" onClick={onClose}>✕</button>
        </div>

        <div class="calculator-display">
          <div class="calc-expression">{expression || '0'}</div>
          <div class="calc-result">= Rp {formatNumber(result)}</div>
        </div>

        <div class="calculator-keypad">
          <div class="keypad-row">
            <button onClick={() => handleKeypad('7')}>7</button>
            <button onClick={() => handleKeypad('8')}>8</button>
            <button onClick={() => handleKeypad('9')}>9</button>
            <button onClick={() => handleKeypad('/')} class="operator">÷</button>
          </div>
          <div class="keypad-row">
            <button onClick={() => handleKeypad('4')}>4</button>
            <button onClick={() => handleKeypad('5')}>5</button>
            <button onClick={() => handleKeypad('6')}>6</button>
            <button onClick={() => handleKeypad('*')} class="operator">×</button>
          </div>
          <div class="keypad-row">
            <button onClick={() => handleKeypad('1')}>1</button>
            <button onClick={() => handleKeypad('2')}>2</button>
            <button onClick={() => handleKeypad('3')}>3</button>
            <button onClick={() => handleKeypad('-')} class="operator">−</button>
          </div>
          <div class="keypad-row">
            <button onClick={() => handleKeypad('000')}>000</button>
            <button onClick={() => handleKeypad('0')}>0</button>
            <button onClick={() => handleKeypad('⌫')} class="operator">⌫</button>
            <button onClick={() => handleKeypad('+')} class="operator">+</button>
          </div>
        </div>

        <div class="calculator-actions">
          <button class="btn-secondary" onClick={onClose}>Batal</button>
          <button 
            class="btn-primary" 
            onClick={handleUse}
            disabled={result === 0}
          >
            Pakai (Rp {formatNumber(result)})
          </button>
        </div>
      </div>
    </div>
  );
}
