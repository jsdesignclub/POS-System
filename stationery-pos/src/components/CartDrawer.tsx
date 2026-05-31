import React, { useState } from 'react';
import { Trash2, Minus, Plus, ShoppingCart, Calculator } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { getTaxRate } from '../utils/tax';
import { CalculatorModal } from './CalculatorModal';

interface CartDrawerProps {
  onCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({ onCheckout }) => {
  const { items, updateQuantity, removeItem, subtotal, tax, discountPercent, discountAmount, total } = useCart();
  const [showCalculator, setShowCalculator] = useState(false);

  return (
    <>
    <div
      style={{
        width: '400px',
        background: 'rgba(255,255,255,0.04)',
        borderLeft: '1px solid rgba(255,255,255,0.08)',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
      }}
    >
      {/* Header */}
      <div style={{ padding: '1.5rem', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <ShoppingCart size={24} color="var(--accent, #14b8a6)" />
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--color-text-heading)', margin: 0 }}>
            Cart
          </h2>
        </div>
      </div>

      {/* Items */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '1rem' }}>
        {items.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--color-text-secondary)', paddingTop: '2rem' }}>
            <p style={{ fontSize: '0.9rem' }}>Cart is empty</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {items.map((item) => (
              <div
                key={item.id}
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '8px',
                  padding: '1rem',
                }}
              >
                {/* Item header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                  <div>
                    <p style={{ fontWeight: 600, color: 'var(--color-text-heading)', margin: '0 0 0.25rem 0', fontSize: '0.95rem' }}>
                      {item.name}
                    </p>
                    <p style={{ color: 'var(--accent, #14b8a6)', fontWeight: 700, margin: 0 }}>
                      Rs. {item.unitPrice.toFixed(2)}
                    </p>
                  </div>
                  <button
                    onClick={() => removeItem(item.id)}
                    style={{
                      background: 'rgba(239,68,68,0.15)',
                      border: 'none',
                      borderRadius: '6px',
                      color: '#ef4444',
                      cursor: 'pointer',
                      padding: '0.25rem 0.5rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                {/* Quantity controls */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    onClick={() => updateQuantity(item.id, item.quantity - 1)}
                    style={{
                      background: 'rgba(255,255,255,0.08)',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '6px',
                      color: 'var(--color-text-heading)',
                      cursor: 'pointer',
                      padding: '0.25rem 0.5rem',
                    }}
                  >
                    <Minus size={14} />
                  </button>
                  <input
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={(e) => updateQuantity(item.id, parseInt(e.target.value))}
                    style={{
                      width: '50px',
                      textAlign: 'center',
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '6px',
                      color: 'var(--color-text-heading)',
                      padding: '0.4rem',
                    }}
                  />
                  <button
                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                    style={{
                      background: 'rgba(255,255,255,0.08)',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '6px',
                      color: 'var(--color-text-heading)',
                      cursor: 'pointer',
                      padding: '0.25rem 0.5rem',
                    }}
                  >
                    <Plus size={14} />
                  </button>
                  <div style={{ marginLeft: 'auto', fontWeight: 700, color: 'var(--color-text-heading)' }}>
                    Rs. {item.total.toFixed(2)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Summary */}
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', padding: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem', fontSize: '0.9rem' }}>
          <span>Subtotal:</span>
          <span>Rs. {subtotal.toFixed(2)}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem', fontSize: '0.9rem' }}>
          <span>Tax ({getTaxRate()}%):</span>
          <span>Rs. {tax.toFixed(2)}</span>
        </div>
        {discountPercent > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem', fontSize: '0.9rem', color: '#f87171' }}>
            <span>Discount ({discountPercent}%):</span>
            <span>- Rs. {discountAmount.toFixed(2)}</span>
          </div>
        )}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1rem',
            fontSize: '1.1rem',
            fontWeight: 700,
            color: 'var(--accent, #14b8a6)',
          }}
        >
          <span>Total:</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            Rs. {total.toFixed(2)}
            <button
              onClick={() => setShowCalculator(true)}
              title="Calculator"
              style={{
                background: 'rgba(20,184,166,0.12)',
                border: '1px solid rgba(20,184,166,0.25)',
                borderRadius: '6px',
                color: '#14b8a6',
                cursor: 'pointer',
                padding: '0.3rem 0.4rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(20,184,166,0.25)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(20,184,166,0.12)'; }}
            >
              <Calculator size={16} />
            </button>
          </span>
        </div>

        <button
          onClick={onCheckout}
          disabled={items.length === 0}
          style={{
            width: '100%',
            padding: '0.75rem',
            background: items.length === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(20,184,166,0.2)',
            border: items.length === 0 ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(20,184,166,0.4)',
            borderRadius: '8px',
            color: items.length === 0 ? 'var(--color-text-secondary)' : 'var(--accent, #14b8a6)',
            cursor: items.length === 0 ? 'not-allowed' : 'pointer',
            fontWeight: 600,
            transition: 'all 0.2s',
          }}
        >
          Checkout
        </button>
      </div>
    </div>

      {/* Calculator Overlay */}
      {showCalculator && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            zIndex: 1099,
            backdropFilter: 'blur(3px)',
          }}
          onClick={() => setShowCalculator(false)}
        >
          <CalculatorModal
            isOpen={showCalculator}
            onClose={() => setShowCalculator(false)}
          />
        </div>
      )}
    </>
  );
};
