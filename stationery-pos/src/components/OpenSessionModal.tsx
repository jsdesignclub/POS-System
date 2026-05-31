import React, { useState } from 'react';
import { X, DollarSign } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onOpen: (balance: number) => Promise<string | null>;
}

export const OpenSessionModal: React.FC<Props> = ({ isOpen, onClose, onOpen }) => {
  const [balance, setBalance] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(balance);
    if (num <= 0) { setError('Opening balance must be positive'); return; }
    setLoading(true);
    setError('');
    try {
      const err = await onOpen(num);
      if (err) {
        setError(err);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unexpected error');
    } finally {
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
        borderRadius: '14px', padding: '2rem', width: '380px', maxWidth: '95vw',
        boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
      }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <DollarSign size={22} color="#4ade80" />
            <h2 style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>
              Open Cash Session
            </h2>
          </div>
          <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '6px', color: 'var(--color-text-heading)', cursor: 'pointer', padding: '0.5rem' }}>
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <label style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: '0.85rem', marginBottom: '0.5rem' }}>
            Opening Float (Rs)
          </label>
          <input
            type="number" min="0" step="0.01"
            value={balance} onChange={(e) => setBalance(e.target.value)}
            placeholder="e.g. 5000.00"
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
              background: 'rgba(74,222,128,0.2)', border: '1px solid rgba(74,222,128,0.4)',
              color: 'var(--color-success)', fontWeight: 600, opacity: loading ? 0.6 : 1,
            }}>
              {loading ? 'Opening...' : 'Open Session'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
