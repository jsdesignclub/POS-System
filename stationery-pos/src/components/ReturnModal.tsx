import React, { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { X, RotateCcw, Minus, Plus } from 'lucide-react';
import { useSession } from '../context/SessionContext';

const api = (window as any).api;

interface ReturnItem {
  invoice_item_id: number;
  product_id: number | null;
  service_id: number | null;
  quantity: number;
  unit_price: number;
  total_price: number;
  product_name: string | null;
  service_name: string | null;
  batch_id: number | null;
}

interface ReturnModalProps {
  invoiceId: number;
  onClose: () => void;
}

export const ReturnModal: React.FC<ReturnModalProps> = ({ invoiceId, onClose }) => {
  const queryClient = useQueryClient();
  const { session } = useSession();
  const [returnQuantities, setReturnQuantities] = useState<Record<number, number>>({});
  const [refundMethod, setRefundMethod] = useState<'cash' | 'card' | 'split'>('cash');
  const [cardAmount, setCardAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ returnNumber: string; refundAmount: number } | null>(null);
  const [error, setError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['invoice-return', invoiceId],
    queryFn: async () => {
      const res = await api.getInvoice(invoiceId);
      return res as { success: boolean; invoice: any; items: ReturnItem[] };
    },
  });

  const items = data?.items || [];
  const invoice = data?.invoice;

  // Calculate tax rate from original invoice to include in refund
  const taxRate = useMemo(() => {
    if (!invoice || !invoice.subtotal || invoice.subtotal === 0) return 0;
    return (invoice.total_amount - invoice.subtotal) / invoice.subtotal;
  }, [invoice]);

  const totalRefund = useMemo(() => {
    let itemsTotal = 0;
    for (const item of items) {
      const qty = returnQuantities[item.invoice_item_id] || 0;
      if (qty > 0) {
        itemsTotal += qty * item.unit_price;
      }
    }
    // Include proportional tax in the refund
    return itemsTotal * (1 + taxRate);
  }, [items, returnQuantities, taxRate]);

  const hasReturns = totalRefund > 0;

  const setQty = (itemId: number, qty: number, maxQty: number) => {
    const clamped = Math.max(0, Math.min(qty, maxQty));
    setReturnQuantities(prev => ({ ...prev, [itemId]: clamped }));
  };

  const handleSubmit = async () => {
    if (!hasReturns) return;
    setLoading(true);
    setError('');

    const returnItems = items
      .filter(i => (returnQuantities[i.invoice_item_id] || 0) > 0)
      .map(i => ({
        invoiceItemId: i.invoice_item_id,
        productId: i.product_id,
        serviceId: i.service_id,
        quantity: returnQuantities[i.invoice_item_id],
        unitPrice: i.unit_price,
        total: returnQuantities[i.invoice_item_id] * i.unit_price,
        batchId: i.batch_id,
      }));

    let refundCash = 0;
    let refundCard = 0;
    if (refundMethod === 'cash') {
      refundCash = totalRefund;
    } else if (refundMethod === 'card') {
      refundCard = totalRefund;
    } else if (refundMethod === 'split') {
      refundCash = totalRefund - Number(cardAmount || 0);
      refundCard = Number(cardAmount || 0);
    }

    // Calculate item-only subtotal (without tax)
    const itemsSubtotal = returnItems.reduce((s, i) => s + i.total, 0);

    try {
      const res = await api.createReturn({
        originalInvoiceId: invoiceId,
        items: returnItems,
        refundAmount: totalRefund,
        refundSubtotal: itemsSubtotal,
        refundCash,
        refundCard,
        session_id: session?.session_id || null,
      });

      if (res.success) {
        setResult({ returnNumber: res.returnNumber, refundAmount: totalRefund });
        queryClient.invalidateQueries({ queryKey: ['invoices'] });
        queryClient.invalidateQueries({ queryKey: ['products'] });
      } else {
        setError(res.error || 'Return failed');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const fmt = (n: number) => `Rs ${Number(n).toFixed(2)}`;

  if (result) {
    return (
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(4px)' }} onClick={onClose}>
        <div style={{ background: '#1e1b2e', border: '1px solid rgba(251,191,36,0.3)', borderRadius: '14px', padding: '2rem', width: '400px', maxWidth: '95vw', textAlign: 'center', boxShadow: '0 25px 60px rgba(0,0,0,0.5)' }} onClick={(e) => e.stopPropagation()}>
          <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'rgba(251,191,36,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
            <RotateCcw size={24} color="#fbbf24" />
          </div>
          <h2 style={{ color: '#fbbf24', margin: '0 0 0.5rem', fontSize: '1.2rem' }}>Return Complete</h2>
          <p style={{ color: 'var(--color-text-heading)', fontSize: '0.9rem', margin: '0 0 0.25rem' }}>{result.returnNumber}</p>
          <p style={{ color: '#fbbf24', fontSize: '1.4rem', fontWeight: 700, margin: '0.5rem 0' }}>{fmt(result.refundAmount)}</p>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.82rem' }}>Refund issued</p>
          <button onClick={onClose} style={{ marginTop: '1.25rem', padding: '0.6rem 2rem', borderRadius: '8px', cursor: 'pointer', background: 'rgba(251,191,36,0.2)', border: '1px solid rgba(251,191,36,0.4)', color: '#fbbf24', fontWeight: 600, fontSize: '0.9rem' }}>
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(4px)' }} onClick={onClose}>
      <div style={{ background: '#1e1b2e', border: '1px solid rgba(251,191,36,0.3)', borderRadius: '14px', padding: '1.5rem', width: '560px', maxWidth: '95vw', maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 25px 60px rgba(0,0,0,0.5)' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <RotateCcw size={22} color="#fbbf24" />
            <h2 style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>
              Process Return
            </h2>
          </div>
          <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '6px', color: 'var(--color-text-heading)', cursor: 'pointer', padding: '0.4rem', display: 'flex' }}>
            <X size={18} />
          </button>
        </div>

        {isLoading ? (
          <p style={{ color: 'var(--color-text-muted)', textAlign: 'center', padding: '2rem' }}>Loading invoice...</p>
        ) : invoice ? (
          <div style={{ flex: 1, overflowY: 'auto' }}>
            <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: '8px', padding: '0.75rem', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                <span style={{ color: '#c4b5fd', fontWeight: 600 }}>{invoice.invoice_number}</span>
                <span style={{ color: 'var(--color-text-muted)' }}>{new Date(invoice.created_at).toLocaleString()}</span>
              </div>
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem', margin: '0.25rem 0 0' }}>
                Original Total: <strong style={{ color: '#14b8a6' }}>{fmt(invoice.total_amount)}</strong>
              </p>
            </div>

            <p style={{ color: '#fbbf24', fontSize: '0.82rem', fontWeight: 600, margin: '0 0 0.5rem' }}>
              Select items to return:
            </p>

            {items.map((item) => {
              const maxQty = item.quantity;
              const qty = returnQuantities[item.invoice_item_id] || 0;
              return (
                <div key={item.invoice_item_id} style={{
                  display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 0.75rem',
                  background: qty > 0 ? 'rgba(251,191,36,0.06)' : 'transparent',
                  borderRadius: '8px', marginBottom: '0.35rem',
                  border: qty > 0 ? '1px solid rgba(251,191,36,0.2)' : '1px solid transparent',
                }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '0.85rem', fontWeight: 500 }}>
                      {item.product_name || item.service_name || `Item #${item.invoice_item_id}`}
                    </p>
                    <p style={{ color: 'var(--color-text-muted)', margin: 0, fontSize: '0.75rem' }}>
                      {fmt(item.unit_price)} × {item.quantity}
                    </p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <button
                      onClick={() => setQty(item.invoice_item_id, qty - 1, maxQty)}
                      disabled={qty === 0}
                      style={{ background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: '4px', color: qty === 0 ? '#444' : 'var(--color-text-heading)', cursor: qty === 0 ? 'not-allowed' : 'pointer', padding: '4px', display: 'flex' }}
                    >
                      <Minus size={14} />
                    </button>
                    <input
                      type="number" min="0" max={maxQty}
                      value={qty}
                      onChange={(e) => setQty(item.invoice_item_id, parseInt(e.target.value) || 0, maxQty)}
                      style={{ width: '48px', textAlign: 'center', padding: '0.3rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '5px', color: 'var(--color-text-heading)', fontSize: '0.85rem', outline: 'none' }}
                    />
                    <button
                      onClick={() => setQty(item.invoice_item_id, qty + 1, maxQty)}
                      disabled={qty >= maxQty}
                      style={{ background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: '4px', color: qty >= maxQty ? '#444' : 'var(--color-text-heading)', cursor: qty >= maxQty ? 'not-allowed' : 'pointer', padding: '4px', display: 'flex' }}
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              );
            })}

            {hasReturns && (
              <>
                <div style={{ marginTop: '1rem', background: 'rgba(251,191,36,0.06)', borderRadius: '8px', padding: '0.75rem', border: '1px solid rgba(251,191,36,0.2)' }}>
                  <p style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem', margin: '0 0 0.5rem', fontWeight: 500 }}>Refund Method</p>
                  <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    {(['cash', 'card', 'split'] as const).map(m => (
                      <button key={m} onClick={() => setRefundMethod(m)} style={{
                        flex: 1, padding: '0.4rem', borderRadius: '6px', cursor: 'pointer', fontWeight: 600, fontSize: '0.78rem',
                        background: refundMethod === m ? 'rgba(251,191,36,0.2)' : 'rgba(255,255,255,0.05)',
                        border: `1px solid ${refundMethod === m ? 'rgba(251,191,36,0.4)' : 'rgba(255,255,255,0.1)'}`,
                        color: refundMethod === m ? '#fbbf24' : 'var(--color-text-muted)',
                      }}>
                        {m.charAt(0).toUpperCase() + m.slice(1)}
                      </button>
                    ))}
                  </div>
                  {refundMethod === 'split' && (
                    <div>
                      <label style={{ color: 'var(--color-text-muted)', fontSize: '0.75rem', display: 'block', marginBottom: '4px' }}>Card Amount (Rs)</label>
                      <input type="number" step="0.01" min="0" max={totalRefund} value={cardAmount} onChange={(e) => setCardAmount(e.target.value)}
                        style={{ width: '100%', boxSizing: 'border-box', padding: '0.4rem 0.6rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '6px', color: 'var(--color-text-heading)', fontSize: '0.85rem', outline: 'none' }}
                        placeholder={`0.00 — max ${fmt(totalRefund)}`} />
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', padding: '0.75rem', background: 'rgba(251,191,36,0.08)', borderRadius: '8px' }}>
                  <span style={{ color: 'var(--color-text-heading)', fontWeight: 600, fontSize: '0.95rem' }}>Total Refund</span>
                  <span style={{ color: '#fbbf24', fontWeight: 700, fontSize: '1.25rem' }}>{fmt(totalRefund)}</span>
                </div>
              </>
            )}

            {error && (
              <p style={{ color: '#f87171', fontSize: '0.82rem', textAlign: 'center', marginTop: '0.75rem' }}>{error}</p>
            )}
          </div>
        ) : (
          <p style={{ color: '#f87171', textAlign: 'center' }}>Invoice not found.</p>
        )}

        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '1rem' }}>
          <button onClick={onClose} style={{
            flex: 1, padding: '0.6rem', borderRadius: '8px', cursor: 'pointer',
            background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', color: '#aaa', fontWeight: 600,
          }}>
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!hasReturns || loading}
            style={{
              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
              padding: '0.6rem', borderRadius: '8px', cursor: (!hasReturns || loading) ? 'not-allowed' : 'pointer', fontWeight: 600,
              background: (!hasReturns || loading) ? 'rgba(251,191,36,0.1)' : 'rgba(251,191,36,0.25)',
              border: `1px solid ${(!hasReturns || loading) ? 'rgba(251,191,36,0.15)' : 'rgba(251,191,36,0.4)'}`,
              color: (!hasReturns || loading) ? '#555' : '#fbbf24',
              fontSize: '0.9rem',
            }}
          >
            <RotateCcw size={16} />
            {loading ? 'Processing...' : `Refund ${fmt(totalRefund)}`}
          </button>
        </div>
      </div>
    </div>
  );
};
