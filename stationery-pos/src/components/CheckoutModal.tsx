import React, { useState } from 'react';
import { X, DollarSign, CreditCard, Loader2 } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { getTaxRate } from '../utils/tax';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (paymentType: 'cash' | 'card' | 'split', cashAmount?: number, cardAmount?: number) => void;
  loading?: boolean;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({ isOpen, onClose, onConfirm, loading }) => {
  const { items, subtotal, tax, discountPercent, discountAmount, total, setDiscountPercent } = useCart();
  const [paymentType, setPaymentType] = useState<'cash' | 'card' | 'split'>('cash');
  const [cashAmount, setCashAmount] = useState(total);
  const [cardAmount, setCardAmount] = useState(0);

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (paymentType === 'split') {
      const sum = parseFloat(cashAmount.toString()) + parseFloat(cardAmount.toString());
      if (Math.abs(sum - total) > 0.01) {
        alert('Cash + Card must equal total amount!');
        return;
      }
      onConfirm('split', parseFloat(cashAmount.toString()), parseFloat(cardAmount.toString()));
    } else if (paymentType === 'cash') {
      onConfirm('cash', parseFloat(cashAmount.toString()), 0);
    } else {
      onConfirm('card', 0, parseFloat(cardAmount.toString()));
    }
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
        zIndex: 1000,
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
          maxWidth: '500px',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '1.25rem', fontWeight: 700 }}>Checkout</h2>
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

        {/* Receipt Preview */}
        <div
          style={{
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '8px',
            padding: '1rem',
            marginBottom: '1.5rem',
            fontSize: '0.85rem',
          }}
        >
          <h3 style={{ color: 'var(--color-text-heading)', marginTop: 0, marginBottom: '0.75rem', fontWeight: 600 }}>Receipt Preview</h3>
          {items.map((item) => (
            <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <span>{item.name} x{item.quantity}</span>
              <span>Rs. {item.total.toFixed(2)}</span>
            </div>
          ))}
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '0.75rem', marginTop: '0.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
              <span>Subtotal:</span>
              <span>Rs. {subtotal.toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <span>Tax ({getTaxRate()}%):</span>
              <span>Rs. {tax.toFixed(2)}</span>
            </div>
            {discountPercent > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem', color: '#f87171' }}>
                <span>Discount ({discountPercent}%):</span>
                <span>- Rs. {discountAmount.toFixed(2)}</span>
              </div>
            )}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontWeight: 700,
                color: 'var(--accent, #14b8a6)',
                fontSize: '1rem',
              }}
            >
              <span>Total:</span>
              <span>Rs. {total.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Discount Input */}
        <div style={{ marginBottom: '1.5rem' }}>
          <p style={{ color: '#c4b5fd', fontSize: '0.9rem', fontWeight: 500, marginBottom: '0.75rem' }}>
            Discount
          </p>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <input
              type="number"
              min={0}
              max={100}
              step={0.5}
              value={discountPercent}
              onChange={(e) => setDiscountPercent(Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)))}
              placeholder="0"
              style={{
                width: '100px', padding: '0.55rem 0.75rem', borderRadius: '8px',
                background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(248,113,113,0.3)',
                color: '#f87171', fontSize: '0.85rem', outline: 'none',
              }}
            />
            <span style={{ color: '#f87171', fontWeight: 600, fontSize: '0.9rem' }}>%</span>
            {discountPercent > 0 && (
              <span style={{ color: 'var(--color-text-muted)', fontSize: '0.82rem' }}>
                (- Rs. {discountAmount.toFixed(2)})
              </span>
            )}
          </div>
        </div>

        {/* Payment Method Selection */}
        <div style={{ marginBottom: '1.5rem' }}>
          <p style={{ color: '#c4b5fd', fontSize: '0.9rem', fontWeight: 500, marginBottom: '0.75rem' }}>
            Payment Method
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            {(['cash', 'card', 'split'] as const).map((method) => (
              <button
                key={method}
                onClick={() => {
                  setPaymentType(method);
                  if (method === 'card') {
                    setCashAmount(0);
                    setCardAmount(total);
                  } else if (method === 'cash') {
                    setCashAmount(total);
                    setCardAmount(0);
                  }
                }}
                style={{
                  padding: '0.5rem 1rem',
                  borderRadius: '8px',
                  border:
                    paymentType === method
                      ? '2px solid var(--accent, #14b8a6)'
                      : '1px solid rgba(255,255,255,0.1)',
                  background: paymentType === method ? 'rgba(20,184,166,0.15)' : 'rgba(255,255,255,0.05)',
                  color: paymentType === method ? 'var(--accent, #14b8a6)' : '#aaa',
                  cursor: 'pointer',
                  fontWeight: 500,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  transition: 'all 0.2s',
                }}
              >
                {method === 'cash' && <DollarSign size={16} />}
                {method === 'card' && <CreditCard size={16} />}
                {method.charAt(0).toUpperCase() + method.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Payment Details */}
        {paymentType === 'cash' && (
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', color: '#c4b5fd', marginBottom: '0.5rem', fontSize: '0.9rem', fontWeight: 500 }}>
              Cash Amount
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={cashAmount}
              onChange={(e) => setCashAmount(parseFloat(e.target.value) || 0)}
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
            />
            {cashAmount > 0 && (
              <p style={{ marginTop: '0.5rem', color: 'var(--accent, #14b8a6)', fontSize: '0.85rem' }}>
                Change: Rs. {(cashAmount - total).toFixed(2)}
              </p>
            )}
          </div>
        )}

        {paymentType === 'card' && (
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', color: '#c4b5fd', marginBottom: '0.5rem', fontSize: '0.9rem', fontWeight: 500 }}>
              Card Amount
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={cardAmount}
              onChange={(e) => setCardAmount(parseFloat(e.target.value) || 0)}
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
            />
          </div>
        )}

        {paymentType === 'split' && (
          <div style={{ marginBottom: '1.5rem' }}>
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', color: '#c4b5fd', marginBottom: '0.5rem', fontSize: '0.9rem', fontWeight: 500 }}>
                Cash Amount
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max={total}
                value={cashAmount}
                onChange={(e) => setCashAmount(parseFloat(e.target.value) || 0)}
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
              />
            </div>
            <div>
              <label style={{ display: 'block', color: '#c4b5fd', marginBottom: '0.5rem', fontSize: '0.9rem', fontWeight: 500 }}>
                Card Amount
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max={total}
                value={cardAmount}
                onChange={(e) => setCardAmount(parseFloat(e.target.value) || 0)}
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
              />
            </div>
            {Math.abs(parseFloat(cashAmount.toString()) + parseFloat(cardAmount.toString()) - total) > 0.01 && (
              <p style={{ marginTop: '0.5rem', color: '#ef4444', fontSize: '0.85rem' }}>
                ⚠ Total must equal Rs. {total.toFixed(2)}
              </p>
            )}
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
            disabled={loading}
            style={{
              flex: 1,
              padding: '0.75rem',
              background: loading ? 'rgba(255,255,255,0.08)' : 'rgba(20,184,166,0.2)',
              border: loading ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(20,184,166,0.4)',
              borderRadius: '8px',
              color: loading ? 'var(--color-text-secondary)' : 'var(--accent, #14b8a6)',
              cursor: loading ? 'not-allowed' : 'pointer',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
            }}
          >
            {loading && <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />}
            {loading ? 'Processing...' : 'Complete Payment'}
          </button>
        </div>
      </div>
    </div>
  );
};
