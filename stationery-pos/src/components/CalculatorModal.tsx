import React, { useState } from 'react';
import { X, Calculator } from 'lucide-react';

interface CalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CalculatorModal: React.FC<CalculatorModalProps> = ({ isOpen, onClose }) => {
  const [display, setDisplay] = useState('0');
  const [previousValue, setPreviousValue] = useState<number | null>(null);
  const [operator, setOperator] = useState<string | null>(null);
  const [waitingForOperand, setWaitingForOperand] = useState(false);

  if (!isOpen) return null;

  const inputDigit = (digit: string) => {
    if (waitingForOperand) {
      setDisplay(digit);
      setWaitingForOperand(false);
    } else {
      setDisplay(display === '0' ? digit : display + digit);
    }
  };

  const inputDecimal = () => {
    if (waitingForOperand) {
      setDisplay('0.');
      setWaitingForOperand(false);
      return;
    }
    if (!display.includes('.')) {
      setDisplay(display + '.');
    }
  };

  const clearAll = () => {
    setDisplay('0');
    setPreviousValue(null);
    setOperator(null);
    setWaitingForOperand(false);
  };

  const performOperation = (nextOperator: string) => {
    const currentValue = parseFloat(display);

    if (previousValue !== null && operator && !waitingForOperand) {
      const result = calculate(previousValue, currentValue, operator);
      setDisplay(String(result));
      setPreviousValue(result);
    } else {
      setPreviousValue(currentValue);
    }

    setWaitingForOperand(true);
    setOperator(nextOperator);
  };

  const calculate = (a: number, b: number, op: string): number => {
    switch (op) {
      case '+': return a + b;
      case '-': return a - b;
      case '×': return a * b;
      case '÷': return b !== 0 ? a / b : 0;
      default: return b;
    }
  };

  const handleEquals = () => {
    const currentValue = parseFloat(display);

    if (previousValue !== null && operator) {
      const result = calculate(previousValue, currentValue, operator);
      setDisplay(String(result));
      setPreviousValue(null);
      setOperator(null);
      setWaitingForOperand(true);
    }
  };

  const handleBackspace = () => {
    if (waitingForOperand) return;
    setDisplay(display.length > 1 ? display.slice(0, -1) : '0');
  };

  const btnStyle = (bg: string = 'rgba(255,255,255,0.06)', color: string = 'var(--color-text-heading)'): React.CSSProperties => ({
    padding: '0.65rem 0',
    background: bg,
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '8px',
    color,
    cursor: 'pointer',
    fontWeight: 600,
    fontSize: '0.95rem',
    fontFamily: 'inherit',
    transition: 'all 0.12s',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  });

  const buttonRow = {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '0.4rem',
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: 1100,
        width: '280px',
        background: 'rgba(30,29,46,0.97)',
        border: '1px solid rgba(20,184,166,0.3)',
        borderRadius: '14px',
        padding: '1.25rem',
        boxShadow: '0 25px 60px rgba(0,0,0,0.6)',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--accent, #14b8a6)' }}>
          <Calculator size={16} />
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Calculator</span>
        </div>
        <button
          onClick={onClose}
          style={{
            background: 'rgba(255,255,255,0.1)',
            border: 'none',
            borderRadius: '6px',
            color: 'var(--color-text-heading)',
            cursor: 'pointer',
            padding: '0.35rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <X size={16} />
        </button>
      </div>

      {/* Display */}
      <div
        style={{
          background: 'rgba(0,0,0,0.3)',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: '8px',
          padding: '0.75rem 1rem',
          marginBottom: '0.75rem',
          textAlign: 'right',
          fontSize: '1.5rem',
          fontWeight: 700,
          color: '#14b8a6',
          fontFamily: '"Courier New", monospace',
          overflow: 'hidden',
          minHeight: '1.8rem',
        }}
      >
        {display}
      </div>

      {/* Buttons */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
        {/* Row 1: C, ←, %, ÷ */}
        <div style={buttonRow}>
          <button onClick={clearAll} style={btnStyle('rgba(239,68,68,0.15)', '#ef4444')}>C</button>
          <button onClick={handleBackspace} style={btnStyle('rgba(255,255,255,0.06)')}>⌫</button>
          <button onClick={() => {}} style={btnStyle('rgba(255,255,255,0.04)', 'var(--color-text-muted)')} disabled>%</button>
          <button onClick={() => performOperation('÷')} style={btnStyle('rgba(20,184,166,0.15)', '#14b8a6')}>÷</button>
        </div>
        {/* Row 2: 7, 8, 9, × */}
        <div style={buttonRow}>
          <button onClick={() => inputDigit('7')} style={btnStyle()}>7</button>
          <button onClick={() => inputDigit('8')} style={btnStyle()}>8</button>
          <button onClick={() => inputDigit('9')} style={btnStyle()}>9</button>
          <button onClick={() => performOperation('×')} style={btnStyle('rgba(20,184,166,0.15)', '#14b8a6')}>×</button>
        </div>
        {/* Row 3: 4, 5, 6, - */}
        <div style={buttonRow}>
          <button onClick={() => inputDigit('4')} style={btnStyle()}>4</button>
          <button onClick={() => inputDigit('5')} style={btnStyle()}>5</button>
          <button onClick={() => inputDigit('6')} style={btnStyle()}>6</button>
          <button onClick={() => performOperation('-')} style={btnStyle('rgba(20,184,166,0.15)', '#14b8a6')}>−</button>
        </div>
        {/* Row 4: 1, 2, 3, + */}
        <div style={buttonRow}>
          <button onClick={() => inputDigit('1')} style={btnStyle()}>1</button>
          <button onClick={() => inputDigit('2')} style={btnStyle()}>2</button>
          <button onClick={() => inputDigit('3')} style={btnStyle()}>3</button>
          <button onClick={() => performOperation('+')} style={btnStyle('rgba(20,184,166,0.15)', '#14b8a6')}>+</button>
        </div>
        {/* Row 5: 0, ., = (span 2) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.4rem' }}>
          <button onClick={() => inputDigit('0')} style={btnStyle()}>0</button>
          <button onClick={inputDecimal} style={btnStyle()}>.</button>
          <button
            onClick={handleEquals}
            style={{
              ...btnStyle('rgba(20,184,166,0.25)', '#14b8a6'),
              fontWeight: 700,
              gridColumn: 'span 2',
            }}
          >=</button>
        </div>
      </div>
    </div>
  );
};
