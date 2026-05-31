import React, { useState } from 'react';
import { X } from 'lucide-react';

interface VariablePriceModalProps {
  isOpen: boolean;
  serviceName: string;
  basePrice: number;
  onConfirm: (price: number) => void;
  onClose: () => void;
}

export const VariablePriceModal: React.FC<VariablePriceModalProps> = ({
  isOpen,
  serviceName,
  basePrice,
  onConfirm,
  onClose,
}) => {
  const [customPrice, setCustomPrice] = useState(basePrice);

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (customPrice <= 0) {
      alert('Price must be greater than 0!');
      return;
    }
    onConfirm(customPrice);
    onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 999,
        backdropFilter: 'blur(4px)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'rgba(30,29,46,0.95)',
          border: '1px solid rgba(20,184,166,0.3)',
          borderRadius: '14px',
          padding: '2rem',
          width: '90%',
          maxWidth: '400px',
          boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>Set Price for {serviceName}</h2>
          <button
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.1)',
              border: 'none',
              borderRadius: '6px',
              color: 'var(--color-text-heading)',
              cursor: 'pointer',
              padding: '0.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Info */}
        <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
          Base price: Rs. {basePrice.toFixed(2)}
        </p>

        {/* Input */}
        <div style={{ marginBottom: '1.5rem' }}>
          <label style={{ display: 'block', color: '#c4b5fd', marginBottom: '0.5rem', fontSize: '0.9rem', fontWeight: 500 }}>
            Custom Price (Rs.)
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={customPrice}
            onChange={(e) => setCustomPrice(parseFloat(e.target.value) || 0)}
            style={{
              width: '100%',
              padding: '0.75rem',
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(20,184,166,0.3)',
              borderRadius: '8px',
              color: 'var(--color-text-heading)',
              fontSize: '1rem',
              boxSizing: 'border-box',
            }}
            autoFocus
          />
        </div>

        {/* Comparison */}
        {customPrice !== basePrice && (
          <div
            style={{
              background: 'rgba(20,184,166,0.1)',
              border: '1px solid rgba(20,184,166,0.2)',
              borderRadius: '6px',
              padding: '0.75rem',
              marginBottom: '1.5rem',
              fontSize: '0.85rem',
              color: 'var(--accent, #14b8a6)',
            }}
          >
            {customPrice > basePrice
              ? `+Rs. ${(customPrice - basePrice).toFixed(2)} above base price`
              : `-Rs. ${(basePrice - customPrice).toFixed(2)} below base price`}
          </div>
        )}

        {/* Buttons */}
        <div style={{ display: 'flex', gap: '1rem' }}>
          <button
            onClick={onClose}
            style={{
              flex: 1,
              padding: '0.75rem',
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: '8px',
              color: '#aaa',
              cursor: 'pointer',
              fontWeight: 600,
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            style={{
              flex: 1,
              padding: '0.75rem',
              background: 'rgba(20,184,166,0.2)',
              border: '1px solid rgba(20,184,166,0.4)',
              borderRadius: '8px',
              color: 'var(--accent, #14b8a6)',
              cursor: 'pointer',
              fontWeight: 600,
            }}
          >
            Add to Cart
          </button>
        </div>
      </div>
    </div>
  );
};
