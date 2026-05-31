import React, { useState, useEffect } from 'react';
import { Trash2, Minus, Plus, ShoppingCart, Calculator, Clock, RotateCcw, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { getTaxRate } from '../utils/tax';
import { CalculatorModal } from './CalculatorModal';
import type { CartItem } from '../context/CartContext';

interface CartDrawerProps {
  onCheckout: () => void;
}

interface HeldInvoice {
  id: string;
  createdAt: string;
  items: CartItem[];
  discountPercent: number;
  itemCount: number;
  total: number;
}

const HELD_KEY = 'heldInvoices';

function loadHeld(): HeldInvoice[] {
  try { return JSON.parse(localStorage.getItem(HELD_KEY) || '[]'); }
  catch { return []; }
}

function saveHeld(data: { items: CartItem[]; discountPercent: number }): void {
  const held = loadHeld();
  held.push({
    id: Date.now().toString(),
    createdAt: new Date().toLocaleString(),
    items: data.items,
    discountPercent: data.discountPercent,
    itemCount: data.items.length,
    total: data.items.reduce((s, i) => s + i.total, 0),
  });
  localStorage.setItem(HELD_KEY, JSON.stringify(held));
}

function removeHeld(id: string): void {
  localStorage.setItem(HELD_KEY, JSON.stringify(loadHeld().filter(h => h.id !== id)));
}

export const CartDrawer: React.FC<CartDrawerProps> = ({ onCheckout }) => {
  const { items, addItem, clearCart, updateQuantity, removeItem, subtotal, tax, discountPercent, discountAmount, total, setDiscountPercent } = useCart();
  const [showCalculator, setShowCalculator] = useState(false);
  const [heldInvoices, setHeldInvoices] = useState<HeldInvoice[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => { setNotice(msg); setTimeout(() => setNotice(null), 2500); };

  useEffect(() => { setHeldInvoices(loadHeld()); }, [items]);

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
      {/* Notice */}
      {notice && (
        <div style={{
          padding: '0.5rem 1rem', background: 'rgba(20,184,166,0.15)', borderBottom: '1px solid rgba(20,184,166,0.25)',
          color: '#14b8a6', fontSize: '0.8rem', fontWeight: 500, textAlign: 'center',
        }}>
          {notice}
        </div>
      )}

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
          <div>
            <div style={{ textAlign: 'center', color: 'var(--color-text-secondary)', paddingTop: '2rem' }}>
              <p style={{ fontSize: '0.9rem' }}>Cart is empty</p>
            </div>
            {heldInvoices.length > 0 && (
              <div style={{ marginTop: '1.5rem' }}>
                <p style={{ color: '#c4b5fd', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.6rem', padding: '0 0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Clock size={14} /> Held Invoices ({heldInvoices.length})
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  {heldInvoices.map(h => (
                    <div key={h.id} style={{
                      background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
                      borderRadius: '8px', padding: '0.6rem 0.75rem',
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.3rem' }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ color: 'var(--color-text-muted)', fontSize: '0.7rem' }}>{h.createdAt}</div>
                          <div style={{ color: 'var(--color-text-heading)', fontSize: '0.8rem', fontWeight: 600, marginTop: '2px' }}>{h.itemCount} item{h.itemCount !== 1 ? 's' : ''}</div>
                        </div>
                        <div style={{ color: '#14b8a6', fontWeight: 700, fontSize: '0.85rem', flexShrink: 0 }}>Rs {h.total.toFixed(2)}</div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.35rem' }}>
                        <button onClick={() => {
                          clearCart();
                          h.items.forEach(i => addItem(i));
                          setDiscountPercent(h.discountPercent);
                          removeHeld(h.id);
                          setHeldInvoices(loadHeld());
                          flashNotice('Invoice restored');
                        }} style={{
                          flex: 1, padding: '0.35rem 0', borderRadius: '6px', cursor: 'pointer', fontWeight: 600, fontSize: '0.75rem',
                          background: 'rgba(20,184,166,0.15)', border: '1px solid rgba(20,184,166,0.3)', color: '#14b8a6',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px',
                        }}>
                          <RotateCcw size={12} /> Restore
                        </button>
                        <button onClick={() => {
                          removeHeld(h.id);
                          setHeldInvoices(loadHeld());
                        }} style={{
                          padding: '0.35rem 0.6rem', borderRadius: '6px', cursor: 'pointer', fontWeight: 600, fontSize: '0.75rem',
                          background: 'rgba(248,113,113,0.12)', border: '1px solid rgba(248,113,113,0.3)', color: '#f87171',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                          <X size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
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

        {items.length > 0 && (
          <button
            onClick={() => {
              saveHeld({ items, discountPercent });
              clearCart();
              setHeldInvoices(loadHeld());
              flashNotice('Invoice held — you can restore it later');
            }}
            style={{
              width: '100%', marginTop: '0.5rem',
              padding: '0.6rem',
              background: 'rgba(251,191,36,0.1)',
              border: '1px solid rgba(251,191,36,0.3)',
              borderRadius: '8px',
              color: '#fbbf24',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '0.85rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              transition: 'all 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(251,191,36,0.2)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(251,191,36,0.1)'; }}
          >
            <Clock size={16} /> Hold Invoice
          </button>
        )}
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
