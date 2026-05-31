import React, { useState, useEffect } from 'react';
import { X, DollarSign } from 'lucide-react';

const api = (window as any).api;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  sessionId: number;
  onClosed: () => void;
}

export const CloseSessionModal: React.FC<Props> = ({ isOpen, onClose, sessionId, onClosed }) => {
  const [actual, setActual] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<{
    cash_sales: number;
    expenses: number;
    expected_closing_balance: number;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    (async () => {
      const res = await api.getSessionSummary(sessionId);
      if (res.success) setSummary(res);
    })();
  }, [isOpen, sessionId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(actual);
    if (num < 0) { setError('Balance cannot be negative'); return; }
    setLoading(true);
    setError('');
    const result = await api.closeSession({ session_id: sessionId, actual_closing_balance: num });
    if (result.success) {
      onClosed();
    } else {
      setError(result.error || 'Failed to close session');
      setLoading(false);
    }
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 9999, backdropFilter: 'blur(4px)',
    }} onClick={onClose}>
      <div style={{
        background: '#1e1b2e', border: '1px solid rgba(167,139,250,0.3)',
        borderRadius: '14px', padding: '2rem', width: '420px', maxWidth: '95vw',
        boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
      }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <DollarSign size={22} color="#fbbf24" />
            <h2 style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>
              Close Session #{sessionId}
            </h2>
          </div>
          <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '6px', color: 'var(--color-text-heading)', cursor: 'pointer', padding: '0.5rem' }}>
            <X size={20} />
          </button>
        </div>

        {summary && (
          <div style={{ marginBottom: '1.25rem', background: 'rgba(255,255,255,0.04)', borderRadius: '8px', padding: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.3rem 0', color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
              <span>Opening Balance</span>
              <span style={{ color: 'var(--color-text-heading)', fontWeight: 600 }}>Rs {summary.expected_closing_balance - summary.cash_sales + summary.expenses}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.3rem 0', color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
              <span>+ Cash Sales</span>
              <span style={{ color: 'var(--color-success)', fontWeight: 600 }}>+ Rs {summary.cash_sales.toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.3rem 0', color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
              <span>- Expenses</span>
              <span style={{ color: '#f87171', fontWeight: 600 }}>- Rs {summary.expenses.toFixed(2)}</span>
            </div>
            <hr style={{ border: 'none', borderTop: '1px solid rgba(255,255,255,0.1)', margin: '0.5rem 0' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.3rem 0', color: 'var(--color-text-heading)', fontSize: '0.9rem' }}>
              <span style={{ fontWeight: 700 }}>Expected Closing</span>
              <span style={{ color: '#c4b5fd', fontWeight: 700 }}>Rs {summary.expected_closing_balance.toFixed(2)}</span>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <label style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: '0.85rem', marginBottom: '0.5rem' }}>
            Actual Cash Count (Rs)
          </label>
          <input
            type="number" min="0" step="0.01"
            value={actual} onChange={(e) => setActual(e.target.value)}
            placeholder="e.g. 12500.00"
            required
            style={{
              width: '100%', padding: '0.6rem 0.75rem', boxSizing: 'border-box',
              background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)',
              borderRadius: '7px', color: 'var(--color-text-heading)', fontSize: '0.9rem', outline: 'none',
            }}
            autoFocus
          />
          {error && (
            <p style={{ color: '#f87171', fontSize: '0.8rem', marginTop: '0.5rem' }}>{error}</p>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
            <button type="button" onClick={onClose} style={{
              padding: '0.5rem 1.25rem', borderRadius: '8px', cursor: 'pointer',
              background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', color: '#aaa',
            }}>Cancel</button>
            <button type="submit" disabled={loading} style={{
              padding: '0.5rem 1.5rem', borderRadius: '8px', cursor: loading ? 'not-allowed' : 'pointer',
              background: 'rgba(251,191,36,0.2)', border: '1px solid rgba(251,191,36,0.4)',
              color: '#fbbf24', fontWeight: 600, opacity: loading ? 0.6 : 1,
            }}>
              {loading ? 'Closing...' : 'Close Session'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
